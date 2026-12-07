/**
 * Ajanın planı: doğal dil görevinden çıkan DAG ve strateji tercihleri.
 *
 * DAG doğrulaması koordinatörün kendi kodudur (`validateDag`: şema, bağımlılıklar, $ref, döngü);
 * ajan buna yalnızca modül sınırlarını ve pratik boyut uyarılarını ekler. Böylece ajanın kabul
 * ettiği her DAG koordinatörün de kabul edeceği bir DAG'dir.
 */
import { DagError, taskCost, validateDag, type Dag } from "../../coordinator/src/queue/dag.ts";

export type Verifier = "adaptive" | "fixed2" | "fixed3" | "accept_first";
export type Scheduler = "fifo" | "fastest" | "reputation";

export interface Plan {
  dag: Dag;
  verifier: Verifier;
  scheduler?: Scheduler;
  /** Kullanıcının görevde belirttiği bütçe (USDC); ajanın genel bütçesini aşamaz. */
  maxUsdc?: number;
  /** Planın kısa gerekçesi (kullanıcıya gösterilir). */
  rationale: string;
  /** Planı kim üretti. */
  planner: "claude" | "kural" | "örnek";
}

/** WASM modüllerinin sert sınırları (src/*.rs) ve ajanın pratik sınırları (tarayıcıda görev başına birkaç saniye). */
export const LIMITS = {
  sha_chain: { iterations: [1, 100_000_000], practicalIterations: 5_000_000 },
  matmul: { n: [1, 512], practicalN: 384 },
  image_blur: { side: [1, 1024], passes: [1, 16], practicalPixelsPasses: 4_000_000 },
  maxTasks: 200,
} as const;

export const MODULE_HELP =
  "Modüller (hepsi tamsayı ve belirlenimci; girdiler tohumdan üretilir, çıktı {hash: string}):\n" +
  "- sha_chain {seed: string, iterations: int 1..100000000}: seed'den başlayarak SHA-256 zinciri. Maliyet = iterations.\n" +
  "- matmul {seed: int, n: int 1..512}: tohumdan üretilen iki n×n tamsayı matrisinin çarpımı. Maliyet = n³.\n" +
  "- image_blur {seed: int, w: int 1..1024, h: int 1..1024, passes: int 1..16}: tohumdan üretilen gri görüntüye 3×3 kutu bulanıklaştırma. Maliyet = w·h·passes.\n" +
  "Bağlama: bir görevin girdisi üst görevin çıktısına {\"$ref\": \"<id>.output.hash\"} ile bağlanır (yalnızca string alana, yani sha_chain.seed'e); " +
  "o görev deps içinde olmalı. Sayı alanlarına $ref verilemez; sıra için yalnızca deps kullanılır.";

export interface CheckResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  /** Topolojik sıra (geçerliyse). */
  order?: string[];
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) ? v : null;
}

/** Koordinatör doğrulaması + modül sınırları. Hatalar planı geçersiz kılar, uyarılar kılmaz. */
export function checkDag(raw: unknown): CheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let order: string[] | undefined;
  try {
    order = validateDag(raw).order;
  } catch (e) {
    if (e instanceof DagError) return { ok: false, errors: [e.message], warnings };
    throw e;
  }
  const dag = raw as Dag;
  if (dag.tasks.length > LIMITS.maxTasks) errors.push(`görev sayısı ${dag.tasks.length} > ${LIMITS.maxTasks}`);
  const isRef = (v: unknown) => !!v && typeof v === "object" && "$ref" in (v as object);
  for (const t of dag.tasks) {
    const i = t.input;
    const where = `görev "${t.id}" (${t.module})`;
    if (t.module === "sha_chain") {
      if (typeof i.seed !== "string" && !isRef(i.seed)) errors.push(`${where}: seed string ya da $ref olmalı`);
      const it = num(i.iterations);
      if (it === null || it < LIMITS.sha_chain.iterations[0] || it > LIMITS.sha_chain.iterations[1]) errors.push(`${where}: iterations 1..100000000 aralığında tamsayı olmalı`);
      else if (it > LIMITS.sha_chain.practicalIterations) warnings.push(`${where}: ${it} iterasyon tarayıcıda uzun sürebilir`);
    } else if (t.module === "matmul") {
      if (num(i.seed) === null) errors.push(`${where}: seed tamsayı olmalı`);
      const n = num(i.n);
      if (n === null || n < 1 || n > LIMITS.matmul.n[1]) errors.push(`${where}: n 1..512 aralığında tamsayı olmalı`);
      else if (n > LIMITS.matmul.practicalN) warnings.push(`${where}: n = ${n} tarayıcıda uzun sürebilir`);
    } else if (t.module === "image_blur") {
      if (num(i.seed) === null) errors.push(`${where}: seed tamsayı olmalı`);
      const w = num(i.w), h = num(i.h), p = num(i.passes);
      if (w === null || h === null || w < 1 || h < 1 || w > 1024 || h > 1024) errors.push(`${where}: w ve h 1..1024 aralığında tamsayı olmalı`);
      if (p === null || p < 1 || p > 16) errors.push(`${where}: passes 1..16 aralığında tamsayı olmalı`);
      if (w && h && p && w * h * p > LIMITS.image_blur.practicalPixelsPasses) warnings.push(`${where}: ${w}×${h}×${p} tarayıcıda uzun sürebilir`);
    } else if (t.module === "debug_panic") {
      errors.push(`${where}: debug_panic yalnızca testler içindir`);
    }
    for (const [k, v] of Object.entries(i)) {
      if (isRef(v) && !(t.module === "sha_chain" && k === "seed")) errors.push(`${where}: $ref yalnızca sha_chain.seed alanında kullanılabilir ("${k}")`);
    }
  }
  return { ok: errors.length === 0, errors, warnings, order };
}

/** DAG'in kısa özeti: görev sayısı, modül dağılımı, derinlik, toplam işlem. */
export function describeDag(dag: Dag): string {
  const byModule = new Map<string, number>();
  for (const t of dag.tasks) byModule.set(t.module, (byModule.get(t.module) ?? 0) + 1);
  const depth = new Map<string, number>();
  for (const id of validateDag(dag).order) {
    const t = dag.tasks.find((x) => x.id === id)!;
    depth.set(id, 1 + Math.max(0, ...(t.deps ?? []).map((d) => depth.get(d)!)));
  }
  const ops = dag.tasks.reduce((s, t) => s + taskCost(t), 0);
  const mods = [...byModule].map(([m, n]) => `${n} ${m}`).join(", ");
  return `${dag.tasks.length} görev (${mods}), ${Math.max(...depth.values())} katman, toplam ≈ ${ops.toLocaleString("tr-TR")} işlem`;
}
