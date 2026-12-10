/**
 * Bütçe yöneticisi: ajanın harcayabileceği toplam tutarı ve iş başına sınırı uygular, harcamaları
 * bir defterde (JSON dosyası) tutar. Kararlar dil modelinde değil buradadır.
 *
 * Muhasebe ihtiyatlıdır: ödenen üst sınırın tamamı harcanmış sayılır; iade yalnızca zincirde
 * kesinleşince (`confirmed`) bütçeye geri döner. Ödeme öncesi tutar ayrılır (rezervasyon), böylece
 * aynı anda iki iş bütçeyi birlikte aşamaz.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export type EntryStatus = "reserved" | "paid" | "settled" | "released";
export interface LedgerEntry {
  id: number;
  at: string;
  task: string;
  status: EntryStatus;
  /** Ayrılan ya da ödenen üst sınır (atomik USDC). */
  capAtomic: number;
  jobId?: string;
  payTx?: string;
  realizedAtomic?: number;
  refundAtomic?: number;
  refundStatus?: string;
  note?: string;
}

export interface BudgetOptions {
  /** Toplam bütçe (atomik USDC). */
  totalAtomic: number;
  /** İş başına en fazla üst sınır (atomik USDC). */
  perJobAtomic?: number;
  /** Defter dosyası; verilmezse yalnızca bellekte tutulur. */
  path?: string;
}

export class BudgetError extends Error {}

export class Budget {
  readonly totalAtomic: number;
  readonly perJobAtomic: number;
  readonly path?: string;
  entries: LedgerEntry[] = [];

  constructor(o: BudgetOptions) {
    if (!(o.totalAtomic >= 0)) throw new BudgetError("toplam bütçe negatif olamaz");
    this.totalAtomic = o.totalAtomic;
    this.perJobAtomic = o.perJobAtomic ?? o.totalAtomic;
    this.path = o.path;
    if (o.path) {
      try {
        const saved = JSON.parse(readFileSync(o.path, "utf8")) as { entries: LedgerEntry[] };
        this.entries = saved.entries ?? [];
      } catch {
        /* defter yok: boş başlar */
      }
    }
  }

  /** Harcanmış sayılan tutar: ödenen üst sınırlar − kesinleşmiş iadeler. */
  spentAtomic(): number {
    return this.entries
      .filter((e) => e.status === "paid" || e.status === "settled")
      .reduce((s, e) => s + e.capAtomic - (e.refundStatus === "confirmed" ? (e.refundAtomic ?? 0) : 0), 0);
  }

  reservedAtomic(): number {
    return this.entries.filter((e) => e.status === "reserved").reduce((s, e) => s + e.capAtomic, 0);
  }

  /** Bekleyen (henüz zincirde kesinleşmemiş) iadeler; bütçeye sayılmaz. */
  pendingRefundAtomic(): number {
    return this.entries.filter((e) => (e.refundAtomic ?? 0) > 0 && e.refundStatus !== "confirmed").reduce((s, e) => s + (e.refundAtomic ?? 0), 0);
  }

  /**
   * x402 istemcisinin imzalayabileceği en fazla tutar: ödeme öncesi ayrılmış (reserved) rezervasyonun
   * üst sınırı. Rezervasyon zaten kalan bütçeden düşüldüğü için burada limitFor() kullanılamaz:
   * o, rezervasyonun kendisini ikinci kez düşer ve kalan bütçe dar olduğunda ödeme reddedilirdi.
   * Ayrılmış rezervasyon yoksa 0 (hiçbir ödeme imzalanmaz).
   */
  signableAtomic(): number {
    return this.entries.filter((e) => e.status === "reserved").at(-1)?.capAtomic ?? 0;
  }

  availableAtomic(): number {
    return Math.max(0, this.totalAtomic - this.spentAtomic() - this.reservedAtomic());
  }

  /** Bir iş için ödenebilecek en fazla üst sınır: kalan bütçe, iş başına sınır ve kullanıcının görevdeki sınırı. */
  limitFor(maxUsdc?: number): number {
    const user = maxUsdc && maxUsdc > 0 ? Math.round(maxUsdc * 1e6) : Infinity;
    return Math.min(this.availableAtomic(), this.perJobAtomic, user);
  }

  reserve(task: string, capAtomic: number, maxUsdc?: number): LedgerEntry {
    const limit = this.limitFor(maxUsdc);
    if (capAtomic > limit) throw new BudgetError(`üst sınır ${fmt(capAtomic)} USDC, izin verilen en fazla ${fmt(limit)} USDC`);
    const e: LedgerEntry = { id: (this.entries.at(-1)?.id ?? 0) + 1, at: new Date().toISOString(), task: task.slice(0, 200), status: "reserved", capAtomic };
    this.entries.push(e);
    this.save();
    return e;
  }

  /** Ödeme kesinleşti (ya da iş ödemesiz kabul edildi: capAtomic 0). */
  markPaid(e: LedgerEntry, jobId: string, payTx: string | null): void {
    e.jobId = jobId;
    if (payTx) {
      e.payTx = payTx;
      e.status = "paid";
    } else {
      e.capAtomic = 0;
      e.status = "settled";
      e.note = "ödemesiz iş (koordinatörde PAYMENTS kapalı)";
    }
    this.save();
  }

  /** İş sonu defteri: gerçekleşen maliyet ve iade (koordinatörün ödeme defterinden). */
  settle(e: LedgerEntry, p: { realizedAtomic: number; refundDueAtomic: number; payouts?: { kind: string; status: string }[] } | null): void {
    if (e.status === "paid" && p) {
      e.realizedAtomic = p.realizedAtomic;
      e.refundAtomic = p.refundDueAtomic;
      e.refundStatus = p.refundDueAtomic === 0 ? "confirmed" : (p.payouts?.find((x) => x.kind === "refund")?.status ?? "bekliyor");
      e.status = "settled";
    }
    this.save();
  }

  /** Ödeme yapılmadan iş vazgeçildi ya da başarısız oldu: ayrılan tutar serbest kalır. */
  release(e: LedgerEntry, note: string): void {
    if (e.status === "reserved") {
      e.status = "released";
      e.note = note;
      this.save();
    }
  }

  summary(): { totalAtomic: number; spentAtomic: number; availableAtomic: number; pendingRefundAtomic: number; jobs: number } {
    return {
      totalAtomic: this.totalAtomic, spentAtomic: this.spentAtomic(), availableAtomic: this.availableAtomic(),
      pendingRefundAtomic: this.pendingRefundAtomic(), jobs: this.entries.filter((x) => x.jobId).length,
    };
  }

  private save(): void {
    if (!this.path) return;
    mkdirSync(dirname(this.path), { recursive: true });
    const tmp = `${this.path}.tmp`;
    writeFileSync(tmp, JSON.stringify({ totalAtomic: this.totalAtomic, perJobAtomic: this.perJobAtomic, entries: this.entries }, null, 2));
    renameSync(tmp, this.path);
  }
}

export const fmt = (atomic: number) => (atomic / 1e6).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
