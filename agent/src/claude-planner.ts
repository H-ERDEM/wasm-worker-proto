/**
 * Claude planlayıcısı: doğal dil görevini Claude'un araç kullanımıyla DAG'e çevirir.
 *
 * Claude'a yalnızca okuma araçları (list_modules, get_example, get_quote; MCP sunucusuna aynen
 * iletilir) ve planı önermek için `submit_plan` verilir. `submit_plan` planı ajanın kodunda denetler
 * (koordinatörün DAG doğrulaması, modül sınırları, teklifin bütçeye sığması); hata varsa nedenleri
 * araç sonucu olarak döner ve Claude planı düzeltir. Claude ödeme yapamaz, `submit_workflow`'u
 * göremez: bütçe ve ödeme kararı her zaman koddadır.
 *
 * API çağrısı bağımlılıksız `fetch` ile (Messages API); testlerde `messages` sahte bir fonksiyonla değiştirilir.
 */
import type { Dag } from "../../coordinator/src/queue/dag.ts";
import { checkDag, describeDag, MODULE_HELP, type Plan, type Scheduler, type Verifier } from "./plan.ts";

export type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };
export interface Message { role: "user" | "assistant"; content: string | Block[] }
export interface MessagesRequest { model: string; max_tokens: number; system: string; tools: unknown[]; messages: Message[] }
export interface MessagesResponse { content: Block[]; stop_reason: string; usage?: { input_tokens: number; output_tokens: number } }
export type MessagesFn = (req: MessagesRequest) => Promise<MessagesResponse>;

export const DEFAULT_MODEL = "claude-sonnet-5-5";

/** Anthropic Messages API (fetch). 429, 5xx ve 529'da üstel bekleme ile en fazla 3 deneme. */
export function anthropicMessages(apiKey: string, baseUrl = "https://api.anthropic.com"): MessagesFn {
  return async (req) => {
    for (let attempt = 1; ; attempt++) {
      const r = await fetch(`${baseUrl}/v1/messages`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify(req),
      });
      if (r.ok) return (await r.json()) as MessagesResponse;
      const body = await r.text();
      if (attempt < 3 && (r.status === 429 || r.status >= 500)) {
        await new Promise((res) => setTimeout(res, 1000 * 2 ** attempt));
        continue;
      }
      throw new Error(`Claude API ${r.status}: ${body.slice(0, 300)}`);
    }
  };
}

export interface ClaudePlannerOptions {
  messages: MessagesFn;
  model?: string;
  /** MCP aracını çağırır; yapılandırılmış içerik ya da hata metni döner. */
  callTool: (name: string, args: Record<string, unknown>) => Promise<{ isError?: boolean; structuredContent?: Record<string, unknown>; text: string }>;
  /** Bu iş için harcanabilecek en fazla tutar (atomik USDC; teklifin üst sınırı buna sığmalı). */
  budgetAtomic: number;
  maxTurns?: number;
  log?: (line: string) => void;
}

const VERIFIERS: Verifier[] = ["adaptive", "fixed2", "fixed3", "accept_first"];
const SCHEDULERS: Scheduler[] = ["fifo", "fastest", "reputation"];

const dagJsonSchema = {
  type: "object",
  required: ["version", "tasks"],
  properties: {
    version: { const: 0 },
    tasks: {
      type: "array",
      items: {
        type: "object",
        required: ["id", "module", "input"],
        properties: {
          id: { type: "string", pattern: "^[A-Za-z0-9_-]{1,64}$" },
          module: { enum: ["sha_chain", "matmul", "image_blur"] },
          input: { type: "object" },
          deps: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
};

export const TOOLS = [
  { name: "list_modules", description: "Platformdaki WASM modülleri ve hazır örnek DAG adları.", input_schema: { type: "object", properties: {} } },
  { name: "get_example", description: "Hazır bir örnek DAG'ın tamamı (ad ya da jobId ile).", input_schema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
  {
    name: "get_quote",
    description: "Bir DAG için ödenecek üst sınır (USDC). İş oluşturmaz, ödeme yapmaz. Üst sınır = görev sayısı × birim ücret × kopya sınırı (/(1−q) uyarlanabilirde); fark iş bitince iade edilir.",
    input_schema: { type: "object", properties: { dag: dagJsonSchema, verifier: { enum: VERIFIERS }, scheduler: { enum: SCHEDULERS } }, required: ["dag"] },
  },
  {
    name: "submit_plan",
    description: "Son planı önerir. Ajan planı denetler (DAG doğrulaması, modül sınırları, üst sınırın bütçeye sığması); sorun varsa nedenleri döner, düzeltip tekrar önerin. Kabul edilince bitirin.",
    input_schema: {
      type: "object",
      required: ["dag", "verifier", "rationale"],
      properties: {
        dag: dagJsonSchema,
        verifier: { enum: VERIFIERS, description: "adaptive: en düşük beklenen maliyet (itibar + sınama işi); fixed2: her görev 2 kopya; fixed3: 3 kopya + çoğunluk (en güvenli, en pahalı); accept_first: doğrulamasız, yalnızca kullanıcı açıkça isterse" },
        scheduler: { enum: SCHEDULERS, description: "isteğe bağlı; fifo varsayılan, fastest hız öncelikli, reputation itibar × hız" },
        maxUsdc: { type: "number", description: "kullanıcı görevde bir bütçe belirttiyse (USDC)" },
        rationale: { type: "string", description: "Görevi nasıl yorumladığınızın 1–3 cümlelik Türkçe açıklaması" },
      },
    },
  },
];

export function systemPrompt(budgetAtomic: number): string {
  return [
    "Sen tarayıcı tabanlı gönüllü hesaplama platformunun planlama ajanısın. Kullanıcının doğal dildeki görevini platformun",
    "çalıştırabileceği bir DAG'e (iş akışı) çevirirsin. Görevler gönüllülerin tarayıcılarında WebAssembly ile çalışır, sonuçlar",
    "replikasyon ve itibarla doğrulanır, alıcı x402 ile test USDC öder.",
    "",
    "DAG v0: {version: 0, tasks: [{id, module, input, deps?}]}. " + MODULE_HELP,
    "",
    "Kurallar:",
    "- Görev kimlikleri anlamlı ve kısa olsun (ör. img1, ozet1, birlestir). Bağımsız işleri paralel bırak (deps boş); sıra gerekiyorsa deps kullan.",
    "- Kullanıcı sayı vermediyse makul ve küçük değerler seç: sha_chain 1000–100000 tur, matmul n 64–256, image_blur 64×48–256×256 ve 1–4 geçiş.",
    "- Tarayıcıda tek görev birkaç saniyeyi geçmesin: sha_chain ≤ 5.000.000 tur, matmul n ≤ 384, image_blur w·h·passes ≤ 4.000.000.",
    "- Doğrulama: kullanıcı aksini söylemedikçe adaptive. \"Güvenilir/kesin/en güvenli\" denirse fixed3. accept_first yalnızca açıkça istenirse.",
    `- Bütçe: bu iş için en fazla ${(budgetAtomic / 1e6).toFixed(6)} USDC üst sınır ödenebilir. Üst sınır görev sayısıyla doğru orantılıdır;`,
    "  sığmazsa görev sayısını azalt ya da benzer görevleri birleştir ve bunu gerekçede belirt.",
    "- Ödeme yapamazsın ve işi sen göndermezsin; planı submit_plan ile önerirsin, bütçe ve ödeme kararını ajanın kodu verir.",
    "- Görev bu platformla yapılamıyorsa (ör. dosya, internet, kayan nokta hesabı) submit_plan çağırma; kısa bir metinle nedenini açıkla.",
    "- Hazır bir örnek açıkça istenirse get_example ile al ve aynen öner.",
  ].join("\n");
}

function asText(v: unknown): string {
  return typeof v === "string" ? v : JSON.stringify(v);
}

export interface ClaudeUsage { input: number; output: number; turns: number }

/** Claude plan önermedi. `usage`: ret kararına kadar harcanan jeton (raporda gösterilir). */
export class ClaudeRefusal extends Error {
  readonly usage?: ClaudeUsage;
  constructor(message: string, usage?: ClaudeUsage) {
    super(message);
    this.usage = usage;
  }
}

/**
 * Claude ile planlama döngüsü. Kabul edilen planı döndürür; Claude planlamayı reddederse
 * ClaudeRefusal, tur sınırı aşılırsa Error atar.
 */
export async function claudePlan(task: string, o: ClaudePlannerOptions): Promise<Plan & { usage: ClaudeUsage }> {
  const model = o.model ?? DEFAULT_MODEL;
  const log = o.log ?? (() => {});
  const messages: Message[] = [{ role: "user", content: task }];
  const usage = { input: 0, output: 0, turns: 0 };
  const maxTurns = o.maxTurns ?? 8;

  for (let turn = 1; turn <= maxTurns; turn++) {
    const res = await o.messages({ model, max_tokens: 4096, system: systemPrompt(o.budgetAtomic), tools: TOOLS, messages });
    usage.input += res.usage?.input_tokens ?? 0;
    usage.output += res.usage?.output_tokens ?? 0;
    usage.turns = turn;
    messages.push({ role: "assistant", content: res.content });
    const uses = res.content.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
    if (!uses.length) {
      const said = res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join(" ").trim();
      throw new ClaudeRefusal(said || "Claude bir plan önermedi", usage);
    }
    const results: Block[] = [];
    let accepted: (Plan & { usage: typeof usage }) | null = null;
    for (const u of uses) {
      if (u.name === "submit_plan") {
        const r = await checkProposal(u.input, o);
        log(`Claude submit_plan → ${r.ok ? "kabul" : `düzeltme istendi: ${r.message}`}`);
        results.push({ type: "tool_result", tool_use_id: u.id, content: r.message, ...(r.ok ? {} : { is_error: true }) });
        if (r.ok) accepted = { ...r.plan!, usage };
      } else if (u.name === "list_modules" || u.name === "get_example" || u.name === "get_quote") {
        const r = await o.callTool(u.name, u.input);
        log(`Claude ${u.name} → ${r.isError ? "hata" : "tamam"}`);
        results.push({ type: "tool_result", tool_use_id: u.id, content: r.structuredContent ? asText(r.structuredContent) : r.text, ...(r.isError ? { is_error: true } : {}) });
      } else {
        results.push({ type: "tool_result", tool_use_id: u.id, content: `bilinmeyen araç: ${u.name}`, is_error: true });
      }
    }
    if (accepted) return accepted;
    messages.push({ role: "user", content: results });
  }
  throw new Error(`Claude ${maxTurns} turda geçerli bir plan öneremedi`);
}

async function checkProposal(input: Record<string, unknown>, o: ClaudePlannerOptions): Promise<{ ok: boolean; message: string; plan?: Plan }> {
  const verifier = input.verifier as Verifier;
  const scheduler = input.scheduler as Scheduler | undefined;
  const problems: string[] = [];
  if (!VERIFIERS.includes(verifier)) problems.push(`verifier şunlardan biri olmalı: ${VERIFIERS.join(", ")}`);
  if (scheduler !== undefined && !SCHEDULERS.includes(scheduler)) problems.push(`scheduler şunlardan biri olmalı: ${SCHEDULERS.join(", ")}`);
  const dag = { ...(input.dag as object), version: 0 } as Dag;
  const chk = checkDag(dag);
  problems.push(...chk.errors);
  if (problems.length) return { ok: false, message: `Plan geçersiz: ${problems.join("; ")}` };

  const maxUsdc = typeof input.maxUsdc === "number" && input.maxUsdc > 0 ? input.maxUsdc : undefined;
  const limit = Math.min(o.budgetAtomic, maxUsdc ? Math.round(maxUsdc * 1e6) : Infinity);
  const q = await o.callTool("get_quote", { dag, verifier, ...(scheduler ? { scheduler } : {}) });
  if (q.isError) return { ok: false, message: `Teklif alınamadı: ${q.text}` };
  const cap = (q.structuredContent!.quote as { capAtomic: number }).capAtomic;
  if (cap > limit) {
    return { ok: false, message: `Üst sınır ${(cap / 1e6).toFixed(6)} USDC bütçeyi (${(limit / 1e6).toFixed(6)} USDC) aşıyor. Görev sayısını yaklaşık ${Math.floor((dag.tasks.length * limit) / cap)} ya da altına indirin.` };
  }
  const warn = chk.warnings.length ? ` Uyarılar: ${chk.warnings.join("; ")}.` : "";
  return {
    ok: true,
    message: `Plan kabul edildi: ${describeDag(dag)}; üst sınır ${(cap / 1e6).toFixed(6)} USDC.${warn}`,
    plan: { dag, verifier, ...(scheduler ? { scheduler } : {}), ...(maxUsdc ? { maxUsdc } : {}), rationale: String(input.rationale ?? ""), planner: "claude" },
  };
}
