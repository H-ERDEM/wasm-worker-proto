/**
 * Sınama işi kâhininin ayrı iş parçacığında çalışan kısmı (Hafta 12 ek ölçüm, `ORACLE_MODE=thread`).
 * Ana iş parçacığından { id, module, input } alır, beklenen çıktıyı ve hesaplama süresini döndürür.
 */
import { parentPort } from "node:worker_threads";
import { performance } from "node:perf_hooks";
import { loadOracle } from "./oracle.ts";

const oracle = await loadOracle();
parentPort!.on("message", (m: { id: number; module: string; input: string }) => {
  const t0 = performance.now();
  try {
    const output = oracle.run(m.module, m.input);
    parentPort!.postMessage({ id: m.id, output, ms: performance.now() - t0 });
  } catch (e) {
    parentPort!.postMessage({ id: m.id, error: String(e), ms: performance.now() - t0 });
  }
});
parentPort!.postMessage({ ready: true, impl: oracle.impl });
