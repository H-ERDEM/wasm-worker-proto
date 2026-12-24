/**
 * 11.1–11.3: ajan uçtan uca. Gerçek koordinatör (HTTP) + MCP adaptörü (bellek içi taşıma) +
 * sahte facilitator + sahte worker'lar. Claude planlayıcısı senaryolu sahte Messages API ile
 * sınanır (araç çağrısı → düzeltme → kabul); ağ ve API anahtarı gerekmez.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { Config } from "../../coordinator/src/config.ts";
import { jsOracle } from "../../coordinator/src/oracle.ts";
import { createServer } from "../../coordinator/src/server.ts";
import { createMcpServer } from "../../coordinator/src/mcp/server.ts";
import type { PaymentRequired } from "../../coordinator/src/mcp/scenario.ts";
import { startFakeWorker } from "../../coordinator/test/fake-worker.ts";
import { startFakeFacilitator } from "../../coordinator/test/fake-facilitator.ts";
import { runAgent, summarize } from "../src/agent.ts";
import { Budget } from "../src/budget.ts";
import { claudePlan, ClaudeRefusal, type Block, type MessagesFn, type MessagesRequest } from "../src/claude-planner.ts";

const PAY_TO = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
const FAST: Partial<Config> = { heartbeatMs: 200, missedHeartbeats: 3, taskTimeoutMs: 10000 };
let fac: Awaited<ReturnType<typeof startFakeFacilitator>>;
before(async () => { fac = await startFakeFacilitator(); });
after(() => fac.close());

let txN = 0;
/** Sahte ödeme yükü (gerçekte x402Client.createPaymentPayload); kaç kez ve ne kadar imzalandığını tutar. */
function fakePay() {
  const calls: number[] = [];
  const pay = async (pr: PaymentRequired) => {
    calls.push(Number(pr.accepts[0].amount));
    return { x402Version: 2, resource: pr.resource, accepted: pr.accepts[0], payload: { transaction: `TX_AJAN_${++txN}` } };
  };
  return { pay, calls };
}

type Ctx = { s: Awaited<ReturnType<typeof createServer>>; client: Client };
async function withPlatform(fn: (c: Ctx) => Promise<void>, paid = true) {
  const s = await createServer({ config: FAST, oracle: jsOracle, ...(paid ? { payments: { payTo: PAY_TO, facilitatorUrl: fac.url } } : {}) });
  const mcp = createMcpServer({ baseUrl: s.url, pollMs: 20 });
  const [ct, st] = InMemoryTransport.createLinkedPair();
  await mcp.connect(st);
  const client = new Client({ name: "test-ajan", version: "1" }, { capabilities: {} });
  await client.connect(ct);
  const ws = [startFakeWorker(s.wsUrl), startFakeWorker(s.wsUrl), startFakeWorker(s.wsUrl)];
  await Promise.all(ws.map((w) => w.id));
  try {
    await fn({ s, client });
  } finally {
    ws.forEach((w) => w.close());
    await client.close();
    await mcp.close();
    await s.close();
  }
}

/** Senaryolu sahte Claude: sırayla verilen yanıtları döner, aldığı istekleri kaydeder. */
function scriptedClaude(turns: Block[][]): { messages: MessagesFn; requests: MessagesRequest[] } {
  const requests: MessagesRequest[] = [];
  let i = 0;
  return {
    requests,
    messages: async (req) => {
      requests.push(structuredClone(req));
      const content = turns[i++];
      if (!content) throw new Error("senaryo bitti");
      return { content, stop_reason: content.some((b) => b.type === "tool_use") ? "tool_use" : "end_turn", usage: { input_tokens: 100, output_tokens: 50 } };
    },
  };
}
const use = (id: string, name: string, input: Record<string, unknown>): Block => ({ type: "tool_use", id, name, input });

test("kural planlayıcı + bütçe + x402: görev çalışır, ödeme bir kez ve teklif kadar, defter güncellenir", () =>
  withPlatform(async ({ s, client }) => {
    const budget = new Budget({ totalAtomic: 500_000, perJobAtomic: 200_000 });
    const { pay, calls } = fakePay();
    const r = await runAgent("64x48 bir görüntüyü 2 kez bulanıklaştır, sonra sonucu 100 kez hashle", { client, budget, pay, planner: "kural", pollMs: 20, payoutWaitMs: 0 });
    assert.equal(r.status, "completed", summarize(r));
    assert.equal(r.plan!.planner, "kural");
    assert.deepEqual(Object.keys(r.outputs!).sort(), ["h1", "img1"]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0], r.quote!.capAtomic, "ödenen tutar teklifin üst sınırı");
    assert.equal(s.coord.getJob(r.jobId!)!.source, "mcp");
    assert.match(r.payTx!, /^SIG_TX_AJAN_/);
    const e = budget.entries[0];
    assert.equal(e.status, "settled");
    assert.equal(e.jobId, r.jobId);
    assert.ok(e.realizedAtomic! > 0 && e.realizedAtomic! < e.capAtomic);
    assert.equal(e.realizedAtomic! + e.refundAtomic!, e.capAtomic);
    assert.equal(r.budget.spentAtomic, e.capAtomic, "iade zincirde kesinleşmeden bütçeye dönmez");
    assert.ok(r.steps.some((x) => x.step === "karar"));
  }));

test("bütçe aşımı: ödeme yapılmaz, iş oluşmaz, kaç göreve inileceği söylenir", () =>
  withPlatform(async ({ s, client }) => {
    const budget = new Budget({ totalAtomic: 30_000 });
    const { pay, calls } = fakePay();
    const r = await runAgent("10 bağımsız 64x64 matris çarpımı yap", { client, budget, pay, planner: "kural", pollMs: 20 });
    assert.equal(r.status, "refused");
    assert.match(r.reason!, /en fazla 2/);
    assert.equal(calls.length, 0);
    assert.equal(s.db.all("SELECT COUNT(*) AS n FROM jobs")[0].n, 0);
    assert.equal(budget.entries.length, 0);
  }));

test("adaptive sığmıyor, fixed2 sığıyorsa fixed2'ye geçilir (sınama işi payı)", () =>
  withPlatform(async ({ client }) => {
    // 3 görev: adaptive üst sınırı 33.334, fixed2 30.000 atomik.
    const budget = new Budget({ totalAtomic: 31_000 });
    const { pay } = fakePay();
    const r = await runAgent("3 bağımsız 32x32 matris çarpımı yap", { client, budget, pay, planner: "kural", pollMs: 20, payoutWaitMs: 0 });
    assert.equal(r.status, "completed", summarize(r));
    assert.equal(r.quote!.verifier, "fixed2");
  }));

test("kuru koşu: plan ve teklif çıkar, ödeme yok", () =>
  withPlatform(async ({ s, client }) => {
    const budget = new Budget({ totalAtomic: 500_000 });
    const { pay, calls } = fakePay();
    const r = await runAgent("image-pipeline örneğini güvenilir biçimde çalıştır", { client, budget, pay, planner: "kural", dryRun: true });
    assert.equal(r.status, "planned");
    assert.equal(r.plan!.planner, "örnek");
    assert.equal(r.quote!.verifier, "fixed3");
    assert.equal(r.quote!.tasks, 7);
    assert.equal(calls.length, 0);
    assert.equal(s.db.all("SELECT COUNT(*) AS n FROM jobs")[0].n, 0);
  }));

test("ödemesiz koordinatör: iş gönderilir, bütçeden düşülmez", () =>
  withPlatform(async ({ client }) => {
    const budget = new Budget({ totalAtomic: 100_000 });
    const { pay, calls } = fakePay();
    const r = await runAgent("\"demo\" metninden 50 kez hash", { client, budget, pay, planner: "kural", pollMs: 20, payoutWaitMs: 0 });
    assert.equal(r.status, "completed", summarize(r));
    assert.equal(calls.length, 0);
    assert.equal(budget.availableAtomic(), 100_000);
  }, false));

test("Claude planlayıcı: modüllere bakar, geçersiz planı düzeltir, bütçe aşımında küçültür; ödeme kodda", () =>
  withPlatform(async ({ client }) => {
    const big = { version: 0, tasks: Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, module: "matmul", input: { seed: i, n: 64 } })) };
    const small = { version: 0, tasks: [
      { id: "m1", module: "matmul", input: { seed: 1, n: 64 } },
      { id: "m2", module: "matmul", input: { seed: 2, n: 64 } },
      { id: "ozet", module: "sha_chain", input: { seed: { $ref: "m1.output.hash" }, iterations: 10 }, deps: ["m1", "m2"] },
    ] };
    const c = scriptedClaude([
      [{ type: "text", text: "Önce modüllere bakayım." }, use("u1", "list_modules", {})],
      // $ref deps'te olmayan göreve: koordinatör doğrulaması reddeder
      [use("u2", "submit_plan", { dag: { version: 0, tasks: [{ id: "a", module: "sha_chain", input: { seed: { $ref: "b.output.hash" }, iterations: 1 } }, { id: "b", module: "matmul", input: { seed: 1, n: 8 } }] }, verifier: "adaptive", rationale: "x" })],
      [use("u3", "submit_plan", { dag: big, verifier: "adaptive", rationale: "12 matris" })],
      [use("u4", "submit_plan", { dag: small, verifier: "adaptive", rationale: "Bütçeye sığması için iki çarpım ve bir özet." })],
    ]);
    const budget = new Budget({ totalAtomic: 100_000 });
    const { pay, calls } = fakePay();
    const r = await runAgent("Birkaç matris çarpımı yap ve sonuçlarını özetle", { client, budget, pay, messages: c.messages, pollMs: 20, payoutWaitMs: 0 });
    assert.equal(r.status, "completed", summarize(r));
    assert.equal(r.plan!.planner, "claude");
    assert.equal(r.claudeUsage!.turns, 4);
    assert.deepEqual(Object.keys(r.outputs!).sort(), ["m1", "m2", "ozet"]);
    assert.equal(calls.length, 1);
    // Claude'a giden geri bildirimler
    const results = c.requests.slice(1).map((q) => (q.messages.at(-1)!.content as Block[])[0] as { content: string; is_error?: boolean });
    assert.ok(!results[0].is_error && results[0].content.includes("sha_chain"), "list_modules sonucu");
    assert.ok(results[1].is_error && /deps içinde olmayan/.test(results[1].content), results[1].content);
    assert.ok(results[2].is_error && /bütçeyi .* aşıyor/.test(results[2].content), results[2].content);
    // Claude'a submit_workflow verilmez; sistem istemi bütçeyi söyler
    const toolNames = (c.requests[0].tools as { name: string }[]).map((t) => t.name);
    assert.ok(!toolNames.includes("submit_workflow"));
    assert.match(c.requests[0].system, /en fazla 0\.100000 USDC/);
  }));

test("Claude yapılamaz görevi reddeder: ödeme yok; API hatasında auto kural planlayıcıya düşer", () =>
  withPlatform(async ({ client }) => {
    const budget = new Budget({ totalAtomic: 100_000 });
    const { pay, calls } = fakePay();
    const refuse = scriptedClaude([[{ type: "text", text: "Bu platform internetten dosya indiremez." }]]);
    const r1 = await runAgent("şu web sitesini indir", { client, budget, pay, messages: refuse.messages });
    assert.equal(r1.status, "refused");
    assert.match(r1.reason!, /indiremez/);
    assert.deepEqual(r1.claudeUsage, { input: 100, output: 50, turns: 1 });
    assert.match(summarize(r1), /Claude: 1 tur, 100 girdi \+ 50 çıktı jetonu/); // rette de jeton satırı var
    await assert.rejects(claudePlan("x", { messages: scriptedClaude([[{ type: "text", text: "yapamam" }]]).messages, callTool: async () => ({ text: "" }), budgetAtomic: 1 }), ClaudeRefusal);

    const down: MessagesFn = async () => { throw new Error("Claude API 529: overloaded"); };
    const r2 = await runAgent("\"a\" metninden 10 kez hash", { client, budget, pay, messages: down, pollMs: 20, payoutWaitMs: 0 });
    assert.equal(r2.status, "completed", summarize(r2));
    assert.equal(r2.plan!.planner, "kural");
    assert.ok(r2.steps.some((x) => x.step === "planlayıcı" && /kural tabanlı/.test(x.detail)));
    assert.equal(calls.length, 1);
  }));
