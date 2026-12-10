/** 11.2: bütçe yöneticisi. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Budget, BudgetError } from "../src/budget.ts";

test("sınır = min(kalan, iş başına, kullanıcının görevdeki bütçesi)", () => {
  const b = new Budget({ totalAtomic: 500_000, perJobAtomic: 200_000 });
  assert.equal(b.limitFor(), 200_000);
  assert.equal(b.limitFor(0.05), 50_000);
  assert.equal(b.limitFor(1), 200_000);
});

test("rezervasyon bütçeyi düşer; aşan iş reddedilir; serbest bırakılan geri gelir", () => {
  const b = new Budget({ totalAtomic: 100_000 });
  const e = b.reserve("a", 70_000);
  assert.equal(b.availableAtomic(), 30_000);
  assert.throws(() => b.reserve("b", 40_000), BudgetError);
  b.release(e, "ödeme başarısız");
  assert.equal(b.availableAtomic(), 100_000);
});

test("ödenen üst sınır harcanmış sayılır; iade yalnızca zincirde kesinleşince geri döner", () => {
  const b = new Budget({ totalAtomic: 1_000_000 });
  const e = b.reserve("iş", 77_778);
  b.markPaid(e, "job_1", "TX1");
  assert.equal(b.spentAtomic(), 77_778);
  b.settle(e, { realizedAtomic: 8000, refundDueAtomic: 69_778, payouts: [{ kind: "refund", status: "sent" }] });
  assert.equal(b.spentAtomic(), 77_778, "iade gönderildi ama kesinleşmedi");
  assert.equal(b.pendingRefundAtomic(), 69_778);
  e.refundStatus = "confirmed";
  assert.equal(b.spentAtomic(), 8000);
  assert.equal(b.pendingRefundAtomic(), 0);
});

test("ödemesiz iş (PAYMENTS kapalı) harcama sayılmaz", () => {
  const b = new Budget({ totalAtomic: 100_000 });
  const e = b.reserve("iş", 50_000);
  b.markPaid(e, "job_2", null);
  assert.equal(b.availableAtomic(), 100_000);
  assert.equal(e.status, "settled");
});

test("defter dosyası: harcamalar sonraki çalıştırmada da bütçeden düşülür", () => {
  const path = join(mkdtempSync(join(tmpdir(), "defter-")), "d.json");
  const a = new Budget({ totalAtomic: 100_000, path });
  const e = a.reserve("iş", 60_000);
  a.markPaid(e, "job_3", "TX3");
  const b = new Budget({ totalAtomic: 100_000, path });
  assert.equal(b.availableAtomic(), 40_000);
  assert.equal(b.entries[0].jobId, "job_3");
});

test("imza sınırı rezervasyonun kendisi; kalan bütçe dar olsa da rezervasyon ödenebilir", () => {
  // 10 Aralık provası: bütçe 0,03, önceden harcanan 0,013, üst sınır 0,011112. Rezervasyon kalan
  // bütçeden düşüldükten sonra imza sınırı kalan bütçeye (0,005888) göre hesaplanınca ödeme reddediliyordu.
  const b = new Budget({ totalAtomic: 30_000 });
  const old = b.reserve("önceki iş", 13_000);
  b.markPaid(old, "job_0", "TX0");
  assert.equal(b.signableAtomic(), 0, "ayrılmış rezervasyon yokken hiçbir ödeme imzalanmaz");
  b.reserve("yeni iş", 11_112);
  assert.equal(b.availableAtomic(), 5_888);
  assert.equal(b.signableAtomic(), 11_112, "imza sınırı rezervasyonun üst sınırı");
});
