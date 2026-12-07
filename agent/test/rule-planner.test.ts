/** 11.1: kural tabanlı planlayıcı. Ürettiği her DAG koordinatörün doğrulamasından geçmeli. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkDag } from "../src/plan.ts";
import { parseNumber, PlanError, rulePlan } from "../src/rule-planner.ts";

import type { Plan } from "../src/plan.ts";

const valid = <T extends Plan>(p: T): T => {
  const c = checkDag(p.dag);
  assert.ok(c.ok, c.errors.join("; "));
  return p;
};
const byId = (p: Plan) => Object.fromEntries(p.dag.tasks.map((t) => [t.id, t]));

test("sayılar: rakam, binlik ayırıcı, kelime, milyon/bin, k/M, 1e6", () => {
  assert.equal(parseNumber("1.000.000"), 1_000_000);
  assert.equal(parseNumber("1 milyon"), 1_000_000);
  assert.equal(parseNumber("1,5 milyon"), 1_500_000);
  assert.equal(parseNumber("2 bin"), 2000);
  assert.equal(parseNumber("100k"), 100_000);
  assert.equal(parseNumber("1e6"), 1_000_000);
  assert.equal(parseNumber("üç"), 3);
  assert.equal(parseNumber("ten"), 10);
  assert.equal(parseNumber("abc"), null);
});

test("görüntü → sonucu hashle: iki adım, $ref ile bağlı", async () => {
  const p = valid(await rulePlan("64x48 bir görüntüyü 3 kez bulanıklaştır, sonra sonucu 1000 kez hashle"));
  const t = byId(p);
  assert.deepEqual(Object.keys(t), ["img1", "h1"]);
  assert.deepEqual(t.img1.input, { seed: 1, w: 64, h: 48, passes: 3 });
  assert.deepEqual(t.h1.input, { seed: { $ref: "img1.output.hash" }, iterations: 1000 });
  assert.deepEqual(t.h1.deps, ["img1"]);
  assert.equal(p.verifier, "adaptive");
  assert.equal(p.planner, "kural");
});

test("üç görüntü → her birinin özeti → birleştir; güvenilir → fixed3; bütçe ondalık virgülle", async () => {
  const p = valid(await rulePlan(
    "Üç tane 128x96 görüntüyü 2 geçişle bulanıklaştır, ardından her birinin özetini 500 tur SHA-256 ile al ve hepsini tek bir hash'te birleştir. Bütçe en fazla 0,1 USDC, sonuç güvenilir olsun, en güvenli yöntemle.",
  ));
  const t = byId(p);
  assert.equal(p.dag.tasks.length, 7);
  assert.deepEqual(["img1", "img2", "img3"].map((i) => t[i].input.seed), [1, 2, 3], "farklı tohumlar");
  assert.deepEqual(t.img2.input, { seed: 2, w: 128, h: 96, passes: 2 });
  assert.deepEqual(t.h2.input, { seed: { $ref: "img2.output.hash" }, iterations: 500 });
  assert.deepEqual(t.birlestir1.deps, ["h1", "h2", "h3"]);
  assert.deepEqual(t.birlestir1.input, { seed: { $ref: "h1.output.hash" }, iterations: 1 });
  assert.equal(p.verifier, "fixed3");
  assert.equal(p.maxUsdc, 0.1);
});

test("iki matrisi çarp tek çarpımdır; N matris çarpımı N görevdir; hızlı → fastest", async () => {
  const a = valid(await rulePlan("64x64 iki matrisi çarp ve sonucu 10 bin kez hashle"));
  assert.deepEqual(a.dag.tasks.map((x) => x.module), ["matmul", "sha_chain"]);
  assert.equal(byId(a).h1.input.iterations, 10_000);
  const b = valid(await rulePlan("10 bağımsız 256x256 matris çarpımı yap, hızlı bitsin"));
  assert.equal(b.dag.tasks.length, 10);
  assert.ok(b.dag.tasks.every((x) => x.module === "matmul" && x.input.n === 256 && (x.deps ?? []).length === 0));
  assert.equal(new Set(b.dag.tasks.map((x) => x.input.seed)).size, 10);
  assert.equal(b.scheduler, "fastest");
});

test("metinden başlayan SHA-256 zinciri; İngilizce cümle", async () => {
  const a = valid(await rulePlan("\"merhaba\" kelimesinden başlayarak 1 milyon kez SHA-256 uygula"));
  assert.deepEqual(a.dag.tasks[0].input, { seed: "merhaba", iterations: 1_000_000 });
  const b = valid(await rulePlan("Blur two 256x256 images 4 times, then hash each result 2000 times and combine them into one hash with majority voting"));
  const t = byId(b);
  assert.equal(b.dag.tasks.length, 5);
  assert.deepEqual(t.img2.input, { seed: 2, w: 256, h: 256, passes: 4 });
  assert.deepEqual(t.birlestir1.deps, ["h1", "h2"]);
  assert.equal(b.verifier, "fixed3");
});

test("bağımsız iki grup + birleştirme: önceki adımların hepsi birleştirilir", async () => {
  const p = valid(await rulePlan("2 tane 64x64 görüntüyü bulanıklaştır, 64x64 matris çarp, sonra hepsini tek bir hash'te birleştir"));
  const t = byId(p);
  assert.deepEqual(t.mm1.deps, []);
  assert.deepEqual(t.birlestir1.deps, ["img1", "img2", "mm1"]);
});

test("hazır örnek: get_example ile alınır", async () => {
  const ex = JSON.parse(readFileSync(new URL("../../shared/examples/image-pipeline.json", import.meta.url), "utf8"));
  const p = valid(await rulePlan("image-pipeline örneğini doğrulamasız çalıştır", { getExample: async (n) => (assert.equal(n, "image-pipeline"), ex) }));
  assert.equal(p.planner, "örnek");
  assert.equal(p.verifier, "accept_first");
  assert.equal(p.dag.tasks.length, 7);
});

test("anlaşılmayan görev açıkça reddedilir", async () => {
  await assert.rejects(rulePlan("bana bir şiir yaz"), PlanError);
});

test("checkDag: modül sınırları hata, pratik sınırlar uyarı; $ref sayı alanına verilemez", () => {
  const bad = checkDag({ version: 0, tasks: [{ id: "a", module: "matmul", input: { seed: 1, n: 999 } }] });
  assert.equal(bad.ok, false);
  const warn = checkDag({ version: 0, tasks: [{ id: "a", module: "sha_chain", input: { seed: "x", iterations: 50_000_000 } }] });
  assert.ok(warn.ok);
  assert.equal(warn.warnings.length, 1);
  const ref = checkDag({ version: 0, tasks: [
    { id: "a", module: "sha_chain", input: { seed: "x", iterations: 1 } },
    { id: "b", module: "matmul", input: { seed: { $ref: "a.output.hash" }, n: 8 }, deps: ["a"] },
  ] });
  assert.equal(ref.ok, false);
  assert.match(ref.errors.join(), /seed tamsayı|\$ref yalnızca/);
});
