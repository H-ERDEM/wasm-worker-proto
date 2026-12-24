/**
 * Hafta 11 yapay zekâ ajanı: doğal dil görevi → plan (DAG) → teklif → bütçe kararı →
 * MCP üzerinden x402 ödemesiyle iş gönderme → sonuç → defter ve rapor.
 *
 * İş bölümü:
 *   - Planlayıcı (Claude ya da kural tabanlı) yalnızca DAG'i ve strateji tercihini önerir.
 *   - Bütçe kararı ve ödeme bu dosyada ve `budget.ts`'tedir; dil modelinin çıktısı ödeme tutarını
 *     belirleyemez. x402 istemci politikası da (cli.ts) aynı sınırla imza atar: üç katmanlı sınır.
 *   - Gönderme, ödeme ve bekleme Hafta 10'daki MCP akışıyla aynıdır (`coordinator/src/mcp/scenario.ts`).
 */
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Dag } from "../../coordinator/src/queue/dag.ts";
import { runScenario, type PayFn } from "../../coordinator/src/mcp/scenario.ts";
import { Budget, BudgetError, fmt } from "./budget.ts";
import { claudePlan, ClaudeRefusal, type MessagesFn } from "./claude-planner.ts";
import { checkDag, describeDag, type Plan, type Scheduler, type Verifier } from "./plan.ts";
import { PlanError, rulePlan } from "./rule-planner.ts";

export type PlannerChoice = "auto" | "claude" | "kural";

export interface AgentOptions {
  client: Client;
  budget: Budget;
  pay: PayFn;
  /** auto: Claude varsa Claude, yoksa (ya da API hatasında) kural tabanlı. */
  planner?: PlannerChoice;
  messages?: MessagesFn;
  model?: string;
  /** Planı ve teklifi çıkar, ödeme yapma. */
  dryRun?: boolean;
  /** Planlayıcının seçimini geçersiz kılar. */
  verifier?: Verifier;
  scheduler?: Scheduler;
  log?: (line: string) => void;
  pollMs?: number;
  payoutWaitMs?: number;
}

export type AgentStatus = "planned" | "refused" | "completed" | "failed";

export interface AgentReport {
  task: string;
  status: AgentStatus;
  reason?: string;
  plan?: Plan & { description: string; warnings: string[] };
  claudeUsage?: { input: number; output: number; turns: number };
  quote?: { capAtomic: number; tasks: number; verifier: string; limitAtomic: number };
  jobId?: string;
  payTx?: string | null;
  outputs?: Record<string, unknown>;
  verification?: Record<string, string>;
  elapsedMs?: number | null;
  payment?: Record<string, unknown> | null;
  budget: ReturnType<Budget["summary"]>;
  steps: { t: number; step: string; detail: string }[];
}

type ToolOut = { isError?: boolean; structuredContent?: Record<string, unknown>; text: string };

export async function callTool(client: Client, name: string, args: Record<string, unknown>): Promise<ToolOut> {
  const r = (await client.callTool({ name, arguments: args })) as { isError?: boolean; structuredContent?: Record<string, unknown>; content: { type: string; text?: string }[] };
  return { isError: r.isError, structuredContent: r.structuredContent, text: r.content.map((c) => c.text ?? "").join(" ") };
}

export async function runAgent(task: string, o: AgentOptions): Promise<AgentReport> {
  const t0 = Date.now();
  const steps: AgentReport["steps"] = [];
  const log = o.log ?? (() => {});
  const step = (s: string, detail: string) => {
    steps.push({ t: Date.now() - t0, step: s, detail });
    log(`[${s}] ${detail}`);
  };
  const report = (status: AgentStatus, extra: Partial<AgentReport> = {}): AgentReport =>
    ({ task, status, budget: o.budget.summary(), steps, ...extra });

  step("görev", task);
  step("bütçe", `toplam ${fmt(o.budget.totalAtomic)} USDC, kalan ${fmt(o.budget.availableAtomic())} USDC, iş başına en fazla ${fmt(o.budget.perJobAtomic)} USDC`);

  // 1. Planlama
  const mods = await callTool(o.client, "list_modules", {});
  const examples = ((mods.structuredContent?.examples ?? []) as { name: string }[]).map((e) => e.name);
  const getExample = async (name: string) => {
    const r = await callTool(o.client, "get_example", { name });
    if (r.isError) throw new PlanError(r.text);
    return (r.structuredContent!.dag as Dag);
  };
  const choice = o.planner ?? "auto";
  let plan: Plan;
  let usage: AgentReport["claudeUsage"];
  try {
    if (choice === "claude" || (choice === "auto" && o.messages)) {
      if (!o.messages) throw new Error("Claude planlayıcısı için ANTHROPIC_API_KEY gerekli");
      try {
        const p = await claudePlan(task, {
          messages: o.messages, model: o.model, budgetAtomic: o.budget.limitFor(),
          callTool: (n, a) => callTool(o.client, n, a), log: (l) => step("claude", l),
        });
        usage = p.usage;
        plan = p;
      } catch (e) {
        if (e instanceof ClaudeRefusal) throw e;
        if (choice === "claude") throw e;
        step("planlayıcı", `Claude'a ulaşılamadı (${(e as Error).message.slice(0, 120)}); kural tabanlı planlayıcıya geçildi`);
        plan = await rulePlan(task, { examples, getExample });
      }
    } else {
      plan = await rulePlan(task, { examples, getExample });
    }
  } catch (e) {
    if (e instanceof PlanError || e instanceof ClaudeRefusal) {
      step("ret", `planlanamadı: ${e.message}`);
      return report("refused", { reason: e.message, claudeUsage: e instanceof ClaudeRefusal ? e.usage : usage });
    }
    throw e;
  }
  if (o.verifier) plan.verifier = o.verifier;
  if (o.scheduler) plan.scheduler = o.scheduler;
  const chk = checkDag(plan.dag);
  if (!chk.ok) {
    step("ret", `plan geçersiz: ${chk.errors.join("; ")}`);
    return report("refused", { reason: chk.errors.join("; "), claudeUsage: usage });
  }
  const planOut = { ...plan, description: describeDag(plan.dag), warnings: chk.warnings };
  step("plan", `${plan.planner}: ${planOut.description}; doğrulama ${plan.verifier}${plan.scheduler ? `, zamanlama ${plan.scheduler}` : ""}`);
  step("gerekçe", plan.rationale);
  for (const w of chk.warnings) step("uyarı", w);

  // 2. Teklif ve bütçe kararı (kodda)
  const strat = (v: Verifier) => ({ verifier: v, ...(plan.scheduler ? { scheduler: plan.scheduler } : {}) });
  const limit = o.budget.limitFor(plan.maxUsdc);
  let q = await callTool(o.client, "get_quote", { dag: plan.dag, ...strat(plan.verifier) });
  if (q.isError) return (step("ret", q.text), report("refused", { reason: q.text, plan: planOut, claudeUsage: usage }));
  let quote = q.structuredContent!.quote as { capAtomic: number; tasks: number; verifier: string };
  step("teklif", `${quote.tasks} görev, ${quote.verifier}: üst sınır ${fmt(quote.capAtomic)} USDC (izin verilen ${fmt(limit)} USDC)`);
  if (quote.capAtomic > limit && plan.verifier === "adaptive") {
    // Uyarlanabilir stratejinin üst sınırı sınama işleri için 1/(1−q) büyüktür; sabit 2'li sığıyorsa ona geç.
    const alt = await callTool(o.client, "get_quote", { dag: plan.dag, ...strat("fixed2") });
    const altQuote = alt.structuredContent?.quote as typeof quote | undefined;
    if (altQuote && altQuote.capAtomic <= limit) {
      step("karar", `adaptive üst sınırı bütçeye sığmıyor; fixed2 ile ${fmt(altQuote.capAtomic)} USDC`);
      plan.verifier = "fixed2";
      quote = altQuote;
    }
  }
  const quoteOut = { ...quote, limitAtomic: limit };
  if (quote.capAtomic > limit) {
    const reason = `üst sınır ${fmt(quote.capAtomic)} USDC izin verilen ${fmt(limit)} USDC'yi aşıyor; ödeme yapılmadı. ` +
      `Görev sayısını en fazla ${Math.floor((quote.tasks * limit) / quote.capAtomic)} olacak şekilde azaltın ya da bütçeyi artırın.`;
    step("ret", reason);
    return report("refused", { reason, plan: planOut, quote: quoteOut, claudeUsage: usage });
  }
  step("karar", `bütçeye uygun; ${o.dryRun ? "kuru koşu, ödeme yapılmayacak" : "ödeme yapılacak"}`);
  if (o.dryRun) return report("planned", { plan: planOut, quote: quoteOut, claudeUsage: usage });

  // 3. Ödeme, gönderme, bekleme
  let entry;
  try {
    entry = o.budget.reserve(task, quote.capAtomic, plan.maxUsdc);
  } catch (e) {
    if (e instanceof BudgetError) return (step("ret", e.message), report("refused", { reason: e.message, plan: planOut, quote: quoteOut, claudeUsage: usage }));
    throw e;
  }
  try {
    const out = await runScenario(o.client, {
      dag: plan.dag, ...strat(plan.verifier), maxAtomic: limit, pay: o.pay,
      log: (l) => step("iş", l.trim()), pollMs: o.pollMs ?? 1000, payoutWaitMs: o.payoutWaitMs ?? 60_000,
      onSubmitted: (jobId, tx) => o.budget.markPaid(entry, jobId, tx),
    });
    const pay = out.payment as { realizedAtomic: number; refundDueAtomic: number; payouts?: { kind: string; status: string }[] } | null;
    o.budget.settle(entry, pay);
    if (pay) step("defter", `ödenen ${fmt(entry.capAtomic)}, gerçekleşen ${fmt(pay.realizedAtomic)}, iade ${fmt(pay.refundDueAtomic)} USDC (iade durumu: ${entry.refundStatus})`);
    step("bütçe", `kalan ${fmt(o.budget.availableAtomic())} USDC` + (o.budget.pendingRefundAtomic() ? `; bekleyen iade ${fmt(o.budget.pendingRefundAtomic())} USDC` : ""));
    return report(out.status === "COMPLETED" ? "completed" : "failed", {
      plan: planOut, quote: quoteOut, claudeUsage: usage, jobId: out.jobId, payTx: out.settle?.transaction ?? null,
      outputs: out.outputs, verification: out.verification, elapsedMs: out.elapsedMs, payment: out.payment,
    });
  } catch (e) {
    // Ödeme kesinleşmeden düştüyse ayrılan tutar serbest kalır; kesinleştiyse defterde "paid" kalır.
    o.budget.release(entry, `hata: ${(e as Error).message}`);
    step("hata", (e as Error).message);
    return report("failed", { reason: (e as Error).message, plan: planOut, quote: quoteOut, claudeUsage: usage, jobId: entry.jobId, payTx: entry.payTx ?? null });
  }
}

/** Raporun insan okunur özeti (CLI ve demo). */
export function summarize(r: AgentReport): string {
  const lines: string[] = [];
  const st = { planned: "planlandı (kuru koşu)", refused: "reddedildi", completed: "tamamlandı", failed: "başarısız" }[r.status];
  lines.push(`Sonuç: ${st}` + (r.reason ? ` — ${r.reason}` : ""));
  if (r.plan) lines.push(`Plan (${r.plan.planner}): ${r.plan.description}; doğrulama ${r.plan.verifier}`);
  if (r.quote) lines.push(`Teklif: üst sınır ${fmt(r.quote.capAtomic)} USDC, izin verilen ${fmt(r.quote.limitAtomic)} USDC`);
  if (r.jobId) lines.push(`İş: ${r.jobId}` + (r.payTx ? ` · ödeme https://explorer.solana.com/tx/${r.payTx}?cluster=devnet` : " · ödemesiz"));
  if (r.elapsedMs) lines.push(`Süre: ${(r.elapsedMs / 1000).toFixed(1)} s`);
  if (r.outputs) {
    for (const [id, out] of Object.entries(r.outputs)) {
      const hash = (out && typeof out === "object" && "hash" in out) ? (out as { hash: string }).hash : JSON.stringify(out);
      lines.push(`  ${id}: ${String(hash).slice(0, 16)}…  (${r.verification?.[id] ?? ""})`);
    }
  }
  const p = r.payment as { capAtomic: number; realizedAtomic: number; refundDueAtomic: number; payouts?: { kind: string; payee: string; amountAtomic: number; status: string }[] } | null | undefined;
  if (p) {
    lines.push(`Defter: ödenen ${fmt(p.capAtomic)}, gerçekleşen ${fmt(p.realizedAtomic)}, iade ${fmt(p.refundDueAtomic)} USDC`);
    for (const x of p.payouts ?? []) lines.push(`  ${x.kind === "refund" ? "alıcıya iade" : `worker ${x.payee.slice(0, 8)}…`}: ${fmt(x.amountAtomic)} USDC · ${x.status}`);
  }
  if (r.claudeUsage) lines.push(`Claude: ${r.claudeUsage.turns} tur, ${r.claudeUsage.input} girdi + ${r.claudeUsage.output} çıktı jetonu`);
  lines.push(`Bütçe: harcanan ${fmt(r.budget.spentAtomic)} / ${fmt(r.budget.totalAtomic)} USDC, kalan ${fmt(r.budget.availableAtomic)} USDC`);
  return lines.join("\n");
}
