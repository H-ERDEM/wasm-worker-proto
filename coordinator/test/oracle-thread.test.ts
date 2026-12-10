/**
 * Sınama işi kâhini ayrı iş parçacığında (ORACLE_MODE=thread, Hafta 12 ek ölçüm).
 * Sınama işi beklenen çıktı hesaplanmadan gönderilir; karar çıktı hazır olunca verilir.
 * Davranış ana iş parçacığı kipiyle aynı olmalı: geçen ödenir, kalan yakalanır.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Config } from "../src/config.ts";
import { createServer } from "../src/server.ts";
import { startFakeWorker } from "./fake-worker.ts";

const FAST: Partial<Config> = { heartbeatMs: 200, missedHeartbeats: 3, taskTimeoutMs: 10000 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitFor(pred: () => boolean, what: string, timeoutMs = 10000) {
  const end = Date.now() + timeoutMs;
  while (!pred()) {
    if (Date.now() > end) throw new Error(`zaman aşımı: ${what}`);
    await sleep(10);
  }
}

const independent = (n: number) => ({
  version: 0,
  tasks: Array.from({ length: n }, (_, i) => ({ id: `t${i}`, module: "sha_chain", input: { seed: `t-${i}`, iterations: 50 } })),
});

test("kâhin ayrı iş parçacığında: dürüst worker sınamayı geçer, sınama ödenir, süre kaydedilir", async () => {
  let first = true;
  const random = () => (first ? ((first = false), 0) : 0.99); // ilk atama sınama işi
  const s = await createServer({ config: FAST, oracleMode: "thread", random });
  const ws = [startFakeWorker(s.wsUrl, {}), startFakeWorker(s.wsUrl, {})];
  try {
    await Promise.all(ws.map((w) => w.id));
    assert.ok(s.coord.asyncOracle, "iş parçacığı kâhini yüklenmeli");
    const jobId = s.coord.submitJob(independent(1), { verifier: "adaptive" }).jobId;
    await waitFor(() => s.coord.getJob(jobId)!.status !== "RUNNING", "iş");
    assert.equal(s.coord.getJob(jobId)!.status, "COMPLETED");
    await waitFor(() => Number(s.db.all("SELECT COUNT(*) AS n FROM replicas WHERE is_spotcheck = 1 AND paid = 1")[0].n) === 1, "sınama ödemesi");
    const spot = s.db.all("SELECT * FROM replicas WHERE is_spotcheck = 1")[0];
    assert.equal(spot.output, spot.expected_output);
    assert.equal(JSON.parse(String(spot.expected_output)).iterations, 50, "sınama işi gerçek görevle aynı boyutta");
    assert.equal(s.db.all("SELECT COUNT(*) AS n FROM rep_events WHERE kind = 'spot_pass'")[0].n, 1);
    assert.equal(s.coord.stats.oracleMainMs, 0, "ana iş parçacığı kâhini hiç çalıştırmamalı");
    assert.ok(s.coord.stats.oracleThreadMs > 0);
  } finally {
    ws.forEach((w) => w.close());
    await s.close();
  }
});

test("kâhin ayrı iş parçacığında: hileli worker sınamada yakalanır, sınama ödenmez", async () => {
  const s = await createServer({ config: { ...FAST, spotCheckRate: 1 }, oracleMode: "thread" });
  const liar = startFakeWorker(s.wsUrl, { fault: "random" });
  const honest = [startFakeWorker(s.wsUrl, {}), startFakeWorker(s.wsUrl, {})];
  try {
    const liarId = await liar.id;
    await Promise.all(honest.map((w) => w.id));
    s.coord.submitJob(independent(2), { verifier: "adaptive" });
    await waitFor(() => Number(s.db.all("SELECT COUNT(*) AS n FROM rep_events WHERE worker_id = ? AND kind = 'spot_fail'", liarId)[0].n) > 0, "spot_fail");
    s.coord.cfg.spotCheckRate = 0;
    const paid = s.db.all("SELECT COUNT(*) AS n FROM replicas WHERE is_spotcheck = 1 AND worker_id = ? AND paid = 1", liarId)[0].n;
    assert.equal(paid, 0);
    assert.equal(s.coord.listWorkers().find((w) => w.id === liarId)!.flagged, true);
  } finally {
    [liar, ...honest].forEach((w) => w.close());
    await s.close();
  }
});

test("ana iş parçacığı kipinde kâhin süresi ölçülür", async () => {
  let first = true;
  const random = () => (first ? ((first = false), 0) : 0.99);
  const s = await createServer({ config: FAST, oracleMode: "main", random });
  const ws = [startFakeWorker(s.wsUrl, {}), startFakeWorker(s.wsUrl, {})];
  try {
    await Promise.all(ws.map((w) => w.id));
    const jobId = s.coord.submitJob(independent(1), { verifier: "adaptive" }).jobId;
    await waitFor(() => s.coord.getJob(jobId)!.status !== "RUNNING", "iş");
    assert.equal(s.coord.stats.spotchecks, 1);
    assert.ok(s.coord.stats.oracleMainMs > 0, "ana iş parçacığındaki kâhin süresi kaydedilmeli");
    assert.equal(s.coord.stats.oracleThreadMs, 0);
    const log = s.db.all("SELECT detail FROM log WHERE event = 'spotcheck_assigned'")[0];
    assert.equal(JSON.parse(String(log.detail)).oracle, "main");
  } finally {
    ws.forEach((w) => w.close());
    await s.close();
  }
});
