/**
 * Gerçek tarayıcı deney koşucusu (Hafta 11 hazırlık, Hafta 12 koşu; Kapsam v2 §6).
 *
 * Her koşu bağımsızdır: yeni bir koordinatör (kendi SQLite dosyası, sıfır itibar), Playwright ile
 * açılan N headless gönüllü sayfası (her biri ayrı tarayıcı bağlamı → ayrı workerId), aynı anda
 * gönderilen iş yükü DAG'leri. Hatalı worker'lar f oranında, tohuma bağlı rastgele seçilir ve
 * gönüllü sayfasının deney moduyla (`fault=random|collude&s=`) çalışır. Koşu bitince SQLite dosyası
 * ve bir meta dosyası (`run.json`) kalır; metrikler `experiments/summarize_browser.py` ile
 * simülatörle aynı analiz koduyla (vcsim.analyze) çıkarılır.
 *
 *   node experiments/browser.ts --name hafta12 --workers 15 \
 *     --schedulers fifo,fastest,reputation --verifiers fixed2,adaptive \
 *     --faults none,random:0.2 --reps 1-5 --workload experiments/workloads/tarayici-5x50
 *
 * Gerçek cihazlar: `--host 0.0.0.0 --port 8787 --external 3` ile koordinatör sabit adreste açılır
 * ve her koşuda N headless sayfaya ek olarak 3 dış worker'ın (telefon, Mac'teki tarayıcılar)
 * bağlanması beklenir. Gönüllü sayfası bağlantı koptuğunda yeniden bağlandığından cihazlar koşular
 * arasında açık kalabilir. Dış worker'lar hatasız sayılır.
 *
 * Seçenekler: --chromium <yol> (ya da CHROMIUM_PATH), --cpu high|medium, --timeout-min 20,
 * --impl wasm|js, --resume (biten koşuları atla), --dry-run (yalnızca planı yaz),
 * --oracle thread|main (sınama işi kâhini ayrı iş parçacığında, varsayılan; main = Hafta 12 davranışı).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, networkInterfaces, totalmem } from "node:os";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { join, resolve } from "node:path";
import { chromium, type Browser, type BrowserContext } from "playwright";
import { createServer } from "../coordinator/src/server.ts";

const args = process.argv.slice(2);
const flag = (n: string, d?: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const has = (n: string) => args.includes(n);
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
function range(spec: string): number[] {
  return spec.split(",").flatMap((p) => {
    const [a, b] = p.split("-").map(Number);
    return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a];
  });
}

const ROOT = resolve(import.meta.dirname, "..");
const name = flag("--name", "deneme")!;
const N = Number(flag("--workers", "15"));
const external = Number(flag("--external", "0"));
const schedulers = list(flag("--schedulers", "fifo")!);
const verifiers = list(flag("--verifiers", "fixed2,adaptive")!);
const faults = list(flag("--faults", "none,random:0.2")!);
const reps = range(flag("--reps", "1")!);
const workloadDir = resolve(ROOT, flag("--workload", "experiments/workloads/tarayici-5x50")!);
const outDir = resolve(ROOT, flag("--out", `experiments/data/browser/${name}`)!);
const cpu = flag("--cpu", "high")!;
const impl = flag("--impl", "wasm")!;
const oracleMode = flag("--oracle", "thread") as "main" | "thread";
if (oracleMode !== "main" && oracleMode !== "thread") throw new Error(`--oracle main|thread olmalı: ${oracleMode}`);
const timeoutMs = Number(flag("--timeout-min", "20")) * 60_000;
const host = flag("--host", "127.0.0.1")!;
const port = Number(flag("--port", "0"));
const chromiumPath = flag("--chromium") ?? process.env.CHROMIUM_PATH;

// Yalnızca DAG dosyaları (tasks dizisi olanlar); kaynak.json gibi üst bilgi dosyaları atlanır.
const dags = readdirSync(workloadDir).filter((f) => f.endsWith(".json")).sort()
  .map((f) => ({ file: f, dag: JSON.parse(readFileSync(join(workloadDir, f), "utf8")) }))
  .filter((d) => Array.isArray(d.dag?.tasks));
if (!dags.length) throw new Error(`iş yükü bulunamadı: ${workloadDir}`);

function parseFault(spec: string): { model: "none" | "random" | "collude"; f: number; s: number } {
  const [m, f, s] = spec.split(":");
  if (m === "none") return { model: "none", f: 0, s: 1 };
  if (m !== "random" && m !== "collude") throw new Error(`geçersiz hata düzeyi: ${spec}`);
  return { model: m, f: Number(f), s: s ? Number(s) : 1 };
}

/** Tohumlu karıştırma (mulberry32): hangi sayfaların hatalı olacağı tekrarlanabilir. */
function shuffled(n: number, seed: number): number[] {
  let a = seed >>> 0;
  const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx;
}

/** Kullanıcı aracısından kısa ad: "Safari (masaüstü)", "Chrome (telefon)". */
function uaName(ua: string | null, cls: string): string {
  const u = ua ?? "";
  const name = /Firefox\//.test(u) ? "Firefox" : /Edg\//.test(u) ? "Edge" : /Chrome\/|CriOS\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "bilinmeyen";
  return `${name} (${cls === "desktop" ? "masaüstü" : cls === "mobile" ? "telefon" : cls})`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const configs = schedulers.flatMap((sc) => verifiers.flatMap((v) => faults.map((fs) => ({ scheduler: sc, verifier: v, fault: fs }))));
const runs = configs.flatMap((c) => reps.map((rep) => ({ ...c, rep })));
const label = (r: { scheduler: string; verifier: string; fault: string; rep: number }) => `${r.scheduler}__${r.verifier}__${r.fault.replace(/:/g, "-")}__r${r.rep}`;

console.log(`${runs.length} koşu (${configs.length} konfigürasyon × ${reps.length} tekrar), ${N} headless${external ? ` + ${external} dış` : ""} worker, iş yükü ${dags.length} DAG × ${dags.map((d) => d.dag.tasks.length).join("/")} görev`);
console.log(`Çıktı: ${outDir}`);
if (has("--dry-run")) {
  for (const r of runs) console.log(`  ${label(r)}`);
  process.exit(0);
}
mkdirSync(outDir, { recursive: true });

let browser: Browser | null = null;
async function getBrowser(): Promise<Browser> {
  if (browser?.isConnected()) return browser;
  browser = await chromium.launch({
    executablePath: chromiumPath || undefined,
    // Arka planda kalan sayfaların zamanlayıcıları kısılmasın (demo provasındaki sorun).
    args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
  });
  return browser;
}

async function runOne(r: (typeof runs)[number]): Promise<void> {
  const dir = join(outDir, label(r));
  if (has("--resume") && existsSync(join(dir, "run.json"))) {
    const prev = JSON.parse(readFileSync(join(dir, "run.json"), "utf8"));
    if (prev.status === "done") return void console.log(`  ${label(r)}: atlandı (bitmiş)`);
  }
  mkdirSync(dir, { recursive: true });
  const fault = parseFault(r.fault);
  const dbPath = join(dir, "coordinator.db");
  for (const ext of ["", "-wal", "-shm"]) if (existsSync(dbPath + ext)) writeFileSync(dbPath + ext, ""); // önceki yarım koşu
  const s = await createServer({ dbPath, host, port, oracleMode, config: { scheduler: r.scheduler, verifier: r.verifier } });
  // f toplam worker sayısına göre (dış cihazlar dahil); hatalı rol yalnızca headless sayfalara verilir.
  const nFaulty = Math.min(N, Math.round(fault.f * (N + external)));
  const faulty = new Set(shuffled(N, 1000 * r.rep + 7).slice(0, nFaulty));
  const contexts: BrowserContext[] = [];
  const t0 = Date.now();
  const meta: Record<string, unknown> = {
    status: "running", ...r, faultModel: fault.model, f: fault.f, s: fault.s, workers: N, external, faultyIdx: [...faulty].sort((a, b) => a - b),
    cpu, impl, oracleMode, workload: workloadDir.replace(`${ROOT}/`, ""), dags: dags.map((d) => d.file),
    machine: { cpus: cpus().length, cpuModel: cpus()[0]?.model, memGb: Math.round(totalmem() / 2 ** 30), node: process.version },
    startedAt: new Date(t0).toISOString(),
  };
  const save = () => writeFileSync(join(dir, "run.json"), JSON.stringify(meta, null, 2));
  save();
  try {
    const b = await getBrowser();
    meta.browser = `Chromium ${b.version()}`;
    for (let i = 0; i < N; i++) {
      const ctx = await b.newContext();
      contexts.push(ctx);
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.error(`  sayfa ${i}: ${e.message}`));
      const q = new URLSearchParams({ autostart: "1", cpu, impl, ...(faulty.has(i) ? { fault: fault.model, s: String(fault.s) } : {}) });
      await page.goto(`${s.url}/volunteer.html?${q}`);
    }
    // Hepsi bağlanana kadar bekle (dış cihazlar dahil).
    const want = N + external;
    const waitUntil = Date.now() + (external ? 10 * 60_000 : 60_000);
    let announced = false;
    while (s.coord.listWorkers().length < want) {
      if (Date.now() > waitUntil) throw new Error(`worker bekleniyor: ${s.coord.listWorkers().length}/${want}`);
      if (external && !announced) {
        const lan = Object.values(networkInterfaces()).flat().find((a) => a && a.family === "IPv4" && !a.internal)?.address;
        const base = host === "0.0.0.0" ? s.url.replace(/\/\/[^:/]+/, `//${lan ?? "<bu makinenin IP'si>"}`) : s.url;
        console.log(`  ${external} dış cihaz bekleniyor: ${base}/volunteer.html?autostart=1&cpu=high`);
        announced = true;
      }
      await sleep(200);
    }
    meta.workerIds = s.coord.listWorkers().map((w) => ({ id: w.id, userAgent: w.userAgent, deviceClass: w.deviceClass }));
    if (external) {
      // Hangi dış cihazların bağlandığını yaz (eski sekmeler de kendiliğinden yeniden bağlanır).
      const ext = (meta.workerIds as { userAgent: string | null; deviceClass: string }[]).filter((w) => !/HeadlessChrome/.test(w.userAgent ?? ""));
      console.log(`  dış cihazlar (${ext.length}): ${ext.map((w) => uaName(w.userAgent, w.deviceClass)).join(", ")}`);
    }
    meta.connectedMs = Date.now() - t0;

    // İş yükünü aynı anda gönder.
    const loop = monitorEventLoopDelay({ resolution: 10 });
    loop.enable();
    const tSubmit = Date.now();
    const jobIds: string[] = [];
    for (const d of dags) {
      const res = await fetch(`${s.url}/jobs?source=api&scheduler=${r.scheduler}&verifier=${r.verifier}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d.dag) });
      const body = (await res.json()) as { jobId?: string; error?: string };
      if (res.status !== 201) throw new Error(`iş gönderilemedi: ${body.error}`);
      jobIds.push(body.jobId!);
    }
    meta.jobIds = jobIds;
    let last = "";
    for (;;) {
      const jobs = jobIds.map((id) => s.coord.getJob(id)!);
      const done = jobs.filter((j) => j.status !== "RUNNING").length;
      const accepted = jobs.reduce((n, j) => n + j.tasks.filter((t) => t.state === "ACCEPTED").length, 0);
      const line = `${done}/${jobIds.length} iş, ${accepted} görev`;
      if (line !== last && (process.stdout.isTTY || done !== Number(last.split("/")[0] || -1))) {
        if (process.stdout.isTTY) process.stdout.write(`\r  ${label(r)}: ${line}   `);
        else console.log(`  ${label(r)}: ${line}`);
      }
      last = line;
      if (done === jobIds.length) break;
      if (Date.now() - tSubmit > timeoutMs) throw new Error(`zaman aşımı (${timeoutMs / 60_000} dk): ${line}`);
      await sleep(250);
    }
    // Yansıtılan sınama işlerinin dönmesini kısa bir süre bekle (iş kesinleşmesi).
    const settleUntil = Date.now() + 15_000;
    const spotsRunning = () => Number(s.db.all("SELECT COUNT(*) AS n FROM replicas WHERE is_spotcheck = 1 AND state = 'RUNNING'")[0]?.n ?? 0);
    while (Date.now() < settleUntil && spotsRunning() > 0) await sleep(200);
    meta.status = "done";
    meta.wallMs = Date.now() - tSubmit;
    loop.disable();
    // Ana iş parçacığının (koordinatör) ne kadar bloke kaldığı: olay döngüsü gecikmesi ve kâhin süresi.
    meta.eventLoop = { meanMs: loop.mean / 1e6, p99Ms: loop.percentile(99) / 1e6, maxMs: loop.max / 1e6 };
    meta.coordStats = { ...s.coord.stats };
    meta.jobStatus = jobIds.map((id) => s.coord.getJob(id)!.status);
    console.log(`\r  ${label(r)}: ${(meta.wallMs as number / 1000).toFixed(1)} s, ${(meta.jobStatus as string[]).join("/")}          `);
  } catch (e) {
    meta.status = "error";
    meta.error = (e as Error).message;
    console.log(`\r  ${label(r)}: HATA ${(e as Error).message}`);
  } finally {
    meta.finishedAt = new Date().toISOString();
    save();
    await Promise.all(contexts.map((c) => c.close().catch(() => {})));
    await s.close();
  }
}

const t0 = Date.now();
for (const [i, r] of runs.entries()) {
  console.log(`[${i + 1}/${runs.length}] ${label(r)}`);
  await runOne(r);
}
await browser?.close();
console.log(`Bitti: ${((Date.now() - t0) / 60_000).toFixed(1)} dk → ${outDir}`);
