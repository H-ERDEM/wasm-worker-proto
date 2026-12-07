/**
 * Kural tabanlı planlayıcı: API anahtarı yokken, testlerde ve Claude'a ulaşılamadığında devreye girer.
 *
 * Türkçe ve İngilizce kalıp cümleleri anlar; görev metni virgül, "ve", "sonra", "ardından" gibi
 * bağlaçlarla adımlara bölünür, her adım bir işleme (görüntü bulanıklaştırma, matris çarpımı,
 * hash zinciri, birleştirme) çevrilir. Önceki adıma gönderme yapan adım ("sonucu", "her birinin",
 * "hepsini") ona bağlanır. Dil modeli kadar esnek değildir; anlamadığı görevi açıkça reddeder.
 */
import type { Dag, DagTask } from "../../coordinator/src/queue/dag.ts";
import type { Plan, Scheduler, Verifier } from "./plan.ts";

export class PlanError extends Error {}

export interface PlannerContext {
  /** Hazır örneği getirir (MCP get_example). */
  getExample?: (name: string) => Promise<Dag>;
  /** Bilinen örnek adları (MCP list_modules). */
  examples?: string[];
}

const WORDS: Record<string, number> = {
  bir: 1, iki: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};
const NUM = String.raw`(\d+(?:[.,]\d+)*(?:e\d+)?\s*(?:milyon|million|bin|thousand|[km])?\b|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|one|two|three|four|five|six|seven|eight|nine|ten)`;

/** "1.000.000", "1 milyon", "2 bin", "100k", "1e6", "üç" → sayı. */
export function parseNumber(raw: string): number | null {
  const s = raw.trim().toLocaleLowerCase("tr");
  if (s in WORDS) return WORDS[s];
  const m = s.match(/^(\d+(?:[.,]\d+)*(?:e\d+)?)\s*(milyon|million|bin|thousand|k|m)?$/);
  if (!m) return null;
  let digits = m[1];
  let mult = 1;
  if (m[2] === "milyon" || m[2] === "million" || m[2] === "m") mult = 1_000_000;
  else if (m[2] === "bin" || m[2] === "thousand" || m[2] === "k") mult = 1_000;
  let v: number;
  if (/e/.test(digits)) v = Number(digits);
  else if (mult > 1 && /^\d+[.,]\d{1,2}$/.test(digits)) v = Number(digits.replace(",", ".")); // "1,5 milyon"
  else v = Number(digits.replace(/[.,]/g, "")); // binlik ayırıcılar
  return Number.isFinite(v) ? Math.round(v * mult) : null;
}

type OpKind = "image" | "matmul" | "hash" | "join";
interface Op { kind: OpKind; count: number; clause: string; refsPrevious: boolean; params: Record<string, number | string> }

const RX = {
  image: /(görüntü|resim|imge|image|picture|foto|bulanık|blur)/,
  matmul: /(matris|matrix|matmul)/,
  hash: /(hash|özet|sha|karma)/,
  join: /(birleştir|tek bir|combine|join|merge|hepsini|tümünü|all of them)/,
  refPrev: /(sonuc|sonuç|çıktı|her bir|bunlar|onu |onları|hepsini|tümünü|result|output|each|them|it\b)/,
  each: /(her bir|her biri|ayrı ayrı|each)/,
};

function firstNumber(re: RegExp, text: string): number | null {
  const m = text.match(re);
  return m ? parseNumber(m[1]) : null;
}

function parseClause(clause: string): Op | null {
  const c = clause;
  const isJoin = RX.join.test(c) && (RX.hash.test(c) || /birleştir|combine|join|merge/.test(c));
  let kind: OpKind | null = null;
  if (isJoin) kind = "join";
  else if (RX.hash.test(c) && !/(bulanık|blur|çarp|multipl)/.test(c)) kind = "hash";
  else if (RX.matmul.test(c)) kind = "matmul";
  else if (RX.image.test(c)) kind = "image";
  else if (RX.hash.test(c)) kind = "hash";
  if (!kind) return null;

  const params: Record<string, number | string> = {};
  const size = c.match(/(\d+)\s*x\s*(\d+)/);
  const seed = firstNumber(/(?:tohum|seed)\s*(?:=|:)?\s*(\d+)/, c);
  if (seed !== null) params.seed = seed;
  let count = 1;

  if (kind === "image") {
    if (size) { params.w = Number(size[1]); params.h = Number(size[2]); }
    const passes = firstNumber(new RegExp(`${NUM}\\s*(?:kez|kere|defa|geçiş|geçişle|pass|passes|times)`), c);
    if (passes !== null) params.passes = passes;
    count = firstNumber(new RegExp(`(?:^|\\s)${NUM}\\s+(?:(?:tane|adet|farklı|bağımsız|ayrı|different|independent)\\s+)*(?:\\d+\\s*x\\s*\\d+\\s+)?(?:gri\\s+|grayscale\\s+)?(?:görüntü|resim|imge|image|picture|foto)`), c) ?? 1;
  } else if (kind === "matmul") {
    const n = size && size[1] === size[2] ? Number(size[1]) : firstNumber(/n\s*=\s*(\d+)/, c) ?? firstNumber(/(\d+)\s*(?:boyutlu|boyutunda|-dimensional|sized)/, c);
    if (n !== null) params.n = n;
    // "iki matrisi çarp" tek çarpımdır; çarpım sayısı "N matris çarpımı" / "N matrix multiplications" ile verilir.
    count = firstNumber(new RegExp(`(?:^|\\s)${NUM}\\s+(?:(?:tane|adet|farklı|bağımsız|ayrı|different|independent)\\s+)*(?:\\d+\\s*x\\s*\\d+\\s+)?(?:matris çarpım|matrix multiplication|matrix product|matmul)`), c) ?? 1;
  } else {
    const it = firstNumber(new RegExp(`${NUM}\\s*(?:kez|kere|defa|tur|turluk|iterasyon|adım|times|iterations|rounds)`), c);
    if (it !== null) params.iterations = it;
    const quoted = c.match(/["“']([^"”']{1,64})["”']/);
    const from = c.match(/(\S+?)\s+(?:kelimesinden|metninden|dizgisinden|sözcüğünden)/) ?? c.match(/(?:from|starting at)\s+(\w{1,64})/);
    if (quoted) params.text = quoted[1];
    else if (from) params.text = from[1];
    if (kind === "hash") count = firstNumber(new RegExp(`(?:^|\\s)${NUM}\\s+(?:(?:tane|adet|farklı|bağımsız|ayrı|different|independent)\\s+)*(?:hash|özet|zincir|chain)`), c) ?? 1;
  }
  return { kind, count: Math.max(1, count), clause: c, refsPrevious: RX.refPrev.test(c), params };
}

function strategyHints(t: string): { verifier?: Verifier; scheduler?: Scheduler; notes: string[] } {
  const notes: string[] = [];
  let verifier: Verifier | undefined;
  let scheduler: Scheduler | undefined;
  if (/(doğrulamasız|doğrulama olmadan|without verification|accept_first)/.test(t)) verifier = "accept_first";
  else if (/(en güvenli|güvenilir(?! worker)|kesin sonuç|üçlü|3'lü|3 kopya|çoğunluk|majority|fixed3|safest|triple)/.test(t)) verifier = "fixed3";
  else if (/(ikili|2'li|2 kopya|fixed2|çift kopya|double)/.test(t)) verifier = "fixed2";
  else if (/(uyarlanabilir|adaptive|itibar tabanlı doğrulama|ucuz|hesaplı|cheap|ekonomik)/.test(t)) verifier = "adaptive";
  if (verifier) notes.push(`doğrulama: ${verifier} (görevdeki ifadeden)`);
  if (/(en hızlı|hızlı bitsin|acele|fastest|as fast as)/.test(t)) scheduler = "fastest";
  else if (/(itibar ağırlıklı|güvenilir worker|reputation)/.test(t)) scheduler = "reputation";
  else if (/\bfifo\b/.test(t)) scheduler = "fifo";
  if (scheduler) notes.push(`zamanlama: ${scheduler}`);
  return { verifier, scheduler, notes };
}

function budgetHint(t: string): number | undefined {
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:test\s*)?usdc/);
  return m ? Number(m[1].replace(",", ".")) : undefined;
}

/** Görev metnini adımlara böler: noktalı virgül, cümle sonu, "sonra/ardından/then", virgül ve "ve/and". */
function splitClauses(t: string): string[] {
  return t
    .split(/;|\.\s+|\bsonra\b|\bardından\b|\bdaha sonra\b|\bthen\b|,(?!\d)|\sve\s|\sand\s/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function rulePlan(task: string, ctx: PlannerContext = {}): Promise<Plan> {
  const t = task.toLocaleLowerCase("tr").replace(/×/g, "x").replace(/\s+/g, " ").trim();
  const hints = strategyHints(t);
  const maxUsdc = budgetHint(t);

  // Hazır örnek: "image-pipeline örneğini çalıştır"
  const known = ctx.examples ?? ["image-pipeline", "three-task-dag", "matrix-chain", "single-task", "demo-40", "uzun-gorev"];
  const ex = known.find((n) => t.includes(n));
  if (ex && ctx.getExample) {
    const dag = await ctx.getExample(ex);
    return { dag, verifier: hints.verifier ?? "adaptive", ...(hints.scheduler ? { scheduler: hints.scheduler } : {}), ...(maxUsdc ? { maxUsdc } : {}),
      planner: "örnek", rationale: [`hazır örnek "${ex}" kullanıldı`, ...hints.notes].join("; ") };
  }

  const ops: Op[] = [];
  for (const clause of splitClauses(t)) {
    const op = parseClause(clause);
    if (op) ops.push(op);
  }
  if (!ops.length) {
    throw new PlanError(
      "görev anlaşılamadı. Kural tabanlı planlayıcı şu kalıpları anlar: \"128x96 üç görüntüyü 2 kez bulanıklaştır\", " +
      "\"256x256 matris çarp\", \"sonucu 1000 kez hashle\", \"hepsini tek bir hash'te birleştir\", \"image-pipeline örneğini çalıştır\". " +
      "Serbest metin için ANTHROPIC_API_KEY ile Claude planlayıcısını kullanın.",
    );
  }

  const tasks: DagTask[] = [];
  const notes: string[] = [];
  let prev: string[] = []; // önceki adımın görev kimlikleri
  const counters: Record<string, number> = {};
  const nextId = (p: string) => `${p}${(counters[p] = (counters[p] ?? 0) + 1)}`;
  const seedFor = (op: Op, i: number) => (typeof op.params.seed === "number" ? (op.params.seed as number) + i : i + 1);

  for (const [k, op] of ops.entries()) {
    const dependent = k > 0 && (op.refsPrevious || op.kind === "join" || (op.kind === "hash" && !op.params.text));
    const parents = dependent ? prev : [];
    const made: string[] = [];
    if (op.kind === "join") {
      if (!parents.length) throw new PlanError(`"${op.clause}": birleştirilecek önceki bir adım yok`);
      const id = nextId("birlestir");
      tasks.push({ id, module: "sha_chain", input: { seed: { $ref: `${parents[0]}.output.hash` }, iterations: (op.params.iterations as number) ?? 1 }, deps: [...parents] });
      made.push(id);
      notes.push(`${parents.length} sonucu tek hash'te birleştiren görev (${id})`);
    } else if (op.kind === "hash") {
      const it = (op.params.iterations as number) ?? 1000;
      if (parents.length) {
        // Önceki adımın her çıktısı için bir zincir; "hepsini" denmişse yukarıda join'e düştü.
        for (const p of parents) {
          const id = nextId("h");
          tasks.push({ id, module: "sha_chain", input: { seed: { $ref: `${p}.output.hash` }, iterations: it }, deps: [p] });
          made.push(id);
        }
        notes.push(`önceki ${parents.length} çıktının her biri ${it} tur SHA-256`);
      } else {
        for (let i = 0; i < op.count; i++) {
          const id = nextId("h");
          const text = (op.params.text as string) ?? "gonullu";
          tasks.push({ id, module: "sha_chain", input: { seed: op.count > 1 ? `${text}-${i + 1}` : text, iterations: it }, deps: [] });
          made.push(id);
        }
        notes.push(`${op.count} SHA-256 zinciri (${it} tur, başlangıç "${(op.params.text as string) ?? "gonullu"}")`);
      }
    } else {
      // image / matmul: girdiler sayıdır, önceki adıma yalnızca sıra (deps) ile bağlanır.
      const n = parents.length > 1 && RX.each.test(op.clause) ? parents.length : op.count;
      for (let i = 0; i < n; i++) {
        const id = nextId(op.kind === "image" ? "img" : "mm");
        const deps = parents.length ? (n === parents.length ? [parents[i]] : [...parents]) : [];
        const input = op.kind === "image"
          ? { seed: seedFor(op, i), w: (op.params.w as number) ?? 64, h: (op.params.h as number) ?? 48, passes: (op.params.passes as number) ?? 1 }
          : { seed: seedFor(op, i), n: (op.params.n as number) ?? 64 };
        tasks.push({ id, module: op.kind === "image" ? "image_blur" : "matmul", input, deps });
        made.push(id);
      }
      const first = tasks.find((x) => x.id === made[0])!.input;
      notes.push(op.kind === "image"
        ? `${n} görüntü ${first.w}×${first.h}, ${first.passes} geçiş bulanıklaştırma`
        : `${n} matris çarpımı n = ${first.n}`);
    }
    prev = dependent || k === 0 ? made : [...prev, ...made];
  }

  const dag: Dag = { version: 0, tasks };
  return { dag, verifier: hints.verifier ?? "adaptive", ...(hints.scheduler ? { scheduler: hints.scheduler } : {}), ...(maxUsdc ? { maxUsdc } : {}),
    planner: "kural", rationale: [...notes, ...hints.notes, ...(hints.verifier ? [] : ["doğrulama: adaptive (varsayılan; güvenilir worker'larda tek kopya, en düşük beklenen maliyet)"])].join("; ") };
}
