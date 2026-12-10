/**
 * Ajan komut satırı (Hafta 11):
 *
 *   npm run agent -- "128x96 üç görüntüyü 2 kez bulanıklaştır, her birinin özetini 1000 tur al ve hepsini birleştir"
 *   npm run agent -- --dry-run --planner kural "image-pipeline örneğini güvenilir biçimde çalıştır"
 *
 * Seçenekler:
 *   --budget <USDC>      toplam bütçe (varsayılan AGENT_BUDGET_USDC ya da 0.5); defterdeki harcamalar düşülür
 *   --per-job <USDC>     iş başına en fazla üst sınır (varsayılan AGENT_PER_JOB_USDC ya da 0.2)
 *   --planner auto|claude|kural   (varsayılan auto: ANTHROPIC_API_KEY varsa Claude)
 *   --model <ad>         Claude modeli (varsayılan AGENT_MODEL ya da claude-sonnet-5-5)
 *   --verifier, --scheduler       planlayıcının seçimini geçersiz kılar
 *   --dry-run            planla ve teklif al, ödeme yapma
 *   --ledger <dosya>     defter (varsayılan agent/.defter.json)
 *   --json               raporu JSON olarak yaz
 *
 * MCP sunucusu alt süreç olarak başlatılır (stdio); koordinatör ayrıca çalışıyor olmalı:
 *   PAYMENTS=1 [PAYOUTS=1] npm run coordinator
 * Ödeme için payments/x402-proto/.env içinde BUYER_PRIVATE_KEY (Devnet). Koordinatörde ödeme
 * kapalıysa iş ödemesiz gönderilir (anahtar gerekmez).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { PaymentRequired } from "../../coordinator/src/mcp/scenario.ts";
import { runAgent, summarize, type PlannerChoice } from "./agent.ts";
import { Budget } from "./budget.ts";
import { anthropicMessages, DEFAULT_MODEL } from "./claude-planner.ts";
import type { Scheduler, Verifier } from "./plan.ts";

const args = process.argv.slice(2);
const VALUED = new Set(["--budget", "--per-job", "--planner", "--model", "--verifier", "--scheduler", "--ledger"]);
const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const has = (n: string) => args.includes(n);
const task = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && VALUED.has(args[i - 1]))).join(" ").trim();
if (!task) {
  console.error("Kullanım: npm run agent -- [--dry-run] [--budget 0.5] [--planner auto|claude|kural] \"<görev>\"");
  process.exit(1);
}

for (const f of ["../../payments/x402-proto/.env", "../.env"]) {
  try { process.loadEnvFile(fileURLToPath(new URL(f, import.meta.url))); } catch { /* yoksa ortam değişkenleri */ }
}
const usdc = (v: string | undefined, d: number) => Math.round(Number(v ?? d) * 1e6);
const budget = new Budget({
  totalAtomic: usdc(flag("--budget") ?? process.env.AGENT_BUDGET_USDC, 0.5),
  perJobAtomic: usdc(flag("--per-job") ?? process.env.AGENT_PER_JOB_USDC, 0.2),
  path: flag("--ledger") ?? fileURLToPath(new URL("../.defter.json", import.meta.url)),
});
const coordinatorUrl = process.env.COORDINATOR_URL ?? "http://127.0.0.1:8787";
const apiKey = process.env.ANTHROPIC_API_KEY;
const planner = (flag("--planner") ?? "auto") as PlannerChoice;
const json = has("--json");
const say = (l: string) => { if (!json) console.log(l); };

/** x402 ödeme yükü: Devnet anahtarı, istemci politikası yalnızca Devnet USDC ve ajanın izin verdiği tutar kadar imzalar. */
async function devnetPay(pr: PaymentRequired): Promise<unknown> {
  const { base58 } = await import("@scure/base");
  const { createKeyPairSignerFromBytes } = await import("@solana/kit");
  const { x402Client } = await import("@x402/core/client");
  const { ExactSvmScheme } = await import("@x402/svm/exact/client");
  const { devnetPolicyWithMax, requireEnv } = await import("../../payments/x402-proto/src/config.ts");
  const signer = await createKeyPairSignerFromBytes(base58.decode(requireEnv("BUYER_PRIVATE_KEY")));
  const max = BigInt(budget.signableAtomic());
  const client = new x402Client().register("solana:*", new ExactSvmScheme(signer)).registerPolicy(devnetPolicyWithMax(max));
  return client.createPaymentPayload(pr as never);
}

const stdio = fileURLToPath(new URL("../../coordinator/src/mcp/stdio.ts", import.meta.url));
const transport = new StdioClientTransport({
  command: process.execPath,
  args: ["--disable-warning=ExperimentalWarning", stdio],
  env: { ...process.env, COORDINATOR_URL: coordinatorUrl } as Record<string, string>,
  stderr: "ignore",
});
const client = new Client({ name: "gonullu-ajan", version: "0.11.0" }, { capabilities: {} });
await client.connect(transport);
say(`MCP sunucusuna bağlanıldı (stdio) → koordinatör ${coordinatorUrl}; planlayıcı: ${planner === "auto" ? (apiKey ? "Claude" : "kural tabanlı (ANTHROPIC_API_KEY yok)") : planner}`);

try {
  const report = await runAgent(task, {
    client, budget, pay: devnetPay, planner,
    messages: apiKey ? anthropicMessages(apiKey, process.env.ANTHROPIC_BASE_URL) : undefined,
    model: flag("--model") ?? process.env.AGENT_MODEL ?? DEFAULT_MODEL,
    dryRun: has("--dry-run"),
    verifier: flag("--verifier") as Verifier | undefined,
    scheduler: flag("--scheduler") as Scheduler | undefined,
    log: say, pollMs: 1000, payoutWaitMs: 60_000,
  });
  const dir = fileURLToPath(new URL("../runs/", import.meta.url));
  mkdirSync(dir, { recursive: true });
  const file = `${dir}${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify(report, null, 2));
  if (json) console.log(JSON.stringify(report, null, 2));
  else console.log(`\n${summarize(report)}\nRapor: ${file}`);
  if (report.status === "failed" || report.status === "refused") process.exitCode = 2;
} catch (e) {
  console.error(`Hata: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await client.close();
}
