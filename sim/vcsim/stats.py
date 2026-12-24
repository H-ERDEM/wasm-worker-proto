"""Eşleştirilmiş strateji karşılaştırmaları: Wilcoxon işaretli sıra testi + Holm düzeltmesi (Kapsam v2 §6).

    python -m vcsim.stats ../experiments/results/hafta12/sim --out ../docs/figures/hafta13

Eşleştirme tohum üzerindendir: aynı tohumda bütün stratejiler aynı iş yükünü, worker'ları ve hata
kararlarını görür (ortak rastgele sayılar). Her satır bir konfigürasyonda A − B farkıdır.

  - Test: iki yönlü Wilcoxon işaretli sıra (scipy). Sıfır farklar atılır; bütün farklar sıfırsa test
    tanımsızdır, p boş bırakılır ve satır düzeltme ailesine girmez.
  - Holm düzeltmesi aile içinde yapılır. İlk 7 aile verilere bakılmadan, araştırma sorusuna ve metriğe göre
    ayrıldı; "keşifsel" işaretli 3 aile sonuçlar görüldükten sonra eklendi (FAMILIES).
  - Etki büyüklüğü: ortalamaların göreli farkı, tohumlar üzerinden eşleştirilmiş bootstrap %95 aralığıyla;
    eşleştirilmiş sıra-çift serili korelasyon r (+1: her tohumda A > B, −1: her tohumda A < B).
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import rankdata, wilcoxon

CONFIG = ["scheduler", "verifier", "fault_model", "f", "s"]
METRIC_NAMES = {"cost_per_job": "İş başına maliyet", "makespan_ms": "Makespan", "task_error_rate": "Hatalı sonuç oranı"}
FAMILIES = {
    "rq1_maliyet": "RQ1: uyarlanabilir ile sabit 2'li ve 3'lü, maliyet",
    "rq1_makespan": "Uyarlanabilir ile sabit 2'li ve 3'lü, makespan",
    "rq2_hata": "RQ2: uyarlanabilir ile sabit 2'li ve 3'lü, hatalı sonuç oranı (colluding)",
    "rq2_q_hata": "RQ2 ablasyonu: q > 0 ile q = 0, hatalı sonuç oranı",
    "rq2_q_maliyet": "RQ2 ablasyonu: q > 0 ile q = 0, maliyet",
    "rq3_zamanlama": "RQ3: zamanlayıcılar arası, makespan",
    "boinc_maliyet": "Uyarlanabilir ile BOINC adaptive, maliyet (FIFO)",
    "kesif_zamanlama_hata": "Keşifsel: zamanlayıcılar arası, hatalı sonuç oranı (colluding)",
    "kesif_duyarlilik_maliyet": "Keşifsel: duyarlılık matrisi (s = 0,5; f = %40), maliyet",
    "kesif_duyarlilik_hata": "Keşifsel: duyarlılık matrisi (s = 0,5; f = %40), hatalı sonuç oranı",
}


def holm(pvals) -> np.ndarray:
    """Holm–Bonferroni düzeltilmiş p değerleri; NaN'lar aileye sayılmaz ve NaN kalır."""
    p = np.asarray(pvals, float)
    out = np.full(len(p), np.nan)
    idx = np.flatnonzero(~np.isnan(p))
    run = 0.0
    for rank, i in enumerate(idx[np.argsort(p[idx], kind="stable")]):
        run = max(run, min(1.0, (len(idx) - rank) * p[i]))
        out[i] = run
    return out


def paired_test(a, b, boot: int = 10_000, seed: int = 0) -> dict:
    """Aynı sıradaki (aynı tohum) A ve B ölçümlerinin karşılaştırması."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    if a.shape != b.shape or a.ndim != 1 or not len(a):
        raise ValueError("eşleştirilmiş diziler aynı uzunlukta ve boş olmayan olmalı")
    d = np.round(a - b, 12)  # kayan nokta artığı sahte işaret üretmesin
    nz = d[d != 0]
    p = r = math.nan
    if len(nz):
        p = float(wilcoxon(nz, alternative="two-sided").pvalue)
        ranks = rankdata(np.abs(nz))
        r = float((ranks[nz > 0].sum() - ranks[nz < 0].sum()) / ranks.sum())
    rel = lo = hi = math.nan
    if b.mean() != 0:
        rel = float(a.mean() / b.mean() - 1)
        ix = np.random.default_rng(seed).integers(0, len(a), size=(boot, len(a)))
        mb = b[ix].mean(axis=1)
        if (mb > 0).all():
            lo, hi = (float(v) for v in np.quantile(a[ix].mean(axis=1) / mb - 1, [0.025, 0.975]))
    return {"n": len(a), "n_nonzero": len(nz), "mean_a": float(a.mean()), "mean_b": float(b.mean()),
            "median_diff": float(np.median(d)), "rel_diff": rel, "rel_lo": lo, "rel_hi": hi, "r": r, "p": p}


def compare(df: pd.DataFrame, factor: str, a, b, metric: str, family: str) -> list[dict]:
    """factor sütununda a ile b'yi, kalan konfigürasyon sütunlarının her düzeyinde eşleştirip sınar."""
    rest = [c for c in CONFIG if c != factor]
    rows = []
    for key, g in df[df[factor].isin([a, b])].groupby(rest, sort=True):
        t = g.pivot(index="seed", columns=factor, values=metric)
        if a not in t or b not in t:
            continue
        if t[[a, b]].isna().any().any():
            raise ValueError(f"eşleşmeyen tohum: {family} {key}")
        rows.append({"family": family, "metric": metric, "factor": factor, "a": a, "b": b,
                     **dict(zip(rest, key)), **paired_test(t[a], t[b])})
    return rows


def all_comparisons(main: pd.DataFrame, baselines: pd.DataFrame, ablation: pd.DataFrame,
                    sensitivity: pd.DataFrame | None = None) -> pd.DataFrame:
    """Hafta 13 karşılaştırmalarının tamamı; `ablation` q sütunu taşır (q = 0,10 ana matristen)."""
    rows: list[dict] = []
    for other in ("fixed2", "fixed3"):
        rows += compare(main, "verifier", "adaptive", other, "cost_per_job", "rq1_maliyet")
        rows += compare(main, "verifier", "adaptive", other, "makespan_ms", "rq1_makespan")
        rows += compare(main[main["fault_model"] == "collude"], "verifier", "adaptive", other, "task_error_rate", "rq2_hata")
    for a, b in (("fastest", "fifo"), ("reputation", "fifo"), ("reputation", "fastest")):
        rows += compare(main, "scheduler", a, b, "makespan_ms", "rq3_zamanlama")
        rows += compare(main[main["fault_model"] == "collude"], "scheduler", a, b, "task_error_rate", "kesif_zamanlama_hata")
    fifo = pd.concat([main[(main["scheduler"] == "fifo") & (main["verifier"] == "adaptive")],
                      baselines[baselines["verifier"] == "boinc_adaptive"]])
    rows += compare(fifo, "verifier", "adaptive", "boinc_adaptive", "cost_per_job", "boinc_maliyet")
    abl = ablation.assign(verifier=ablation["q"].map(lambda q: f"q={q:g}"))
    for q in sorted(set(ablation["q"]) - {0}):
        rows += compare(abl, "verifier", f"q={q:g}", "q=0", "task_error_rate", "rq2_q_hata")
        rows += compare(abl, "verifier", f"q={q:g}", "q=0", "cost_per_job", "rq2_q_maliyet")
    if sensitivity is not None:
        rows += compare(sensitivity, "verifier", "adaptive", "fixed2", "cost_per_job", "kesif_duyarlilik_maliyet")
        rows += compare(sensitivity, "verifier", "adaptive", "fixed2", "task_error_rate", "kesif_duyarlilik_hata")
    out = pd.DataFrame(rows)
    out["p_holm"] = out.groupby("family")["p"].transform(lambda s: holm(s.to_numpy()))
    out["significant"] = out["p_holm"] < 0.05
    return out


def load_week12(root: Path) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    read = lambda n: pd.read_parquet(root / n / "summaries.parquet")  # noqa: E731
    main = read("h12-ana")
    parts = [read(f"h12-ablasyon-{d}").assign(q=q) for d, q in (("q0", 0.0), ("q005", 0.05), ("q02", 0.20))]
    parts.append(main[(main["scheduler"] == "reputation") & (main["verifier"] == "adaptive")
                      & (main["fault_model"] == "collude")].assign(q=0.10))
    return main, read("h12-tabanlar"), pd.concat(parts, ignore_index=True)


def fmt_p(p: float) -> str:
    if math.isnan(p):
        return "—"
    return "< 0,001" if p < 0.001 else f"{p:.3f}".replace(".", ",")


def write_stats(t: pd.DataFrame, out_dir: Path) -> Path:
    tr = lambda s: s.replace(".", ",")  # noqa: E731
    lines = ["# Eşleştirilmiş karşılaştırmalar (Wilcoxon + Holm)", "",
             "`python -m vcsim.stats` ile üretildi. Fark = A / B − 1 (ortalamalar); köşeli parantez %95 "
             "eşleştirilmiş bootstrap aralığı. r: eşleştirilmiş sıra-çift serili korelasyon. — : bütün farklar sıfır, test tanımsız."]
    for fam, title in FAMILIES.items():
        g = t[t["family"] == fam]
        if g.empty:
            continue
        lines += ["", f"## {title}", "", f"Ailede {int(g['p'].notna().sum())} test; düzeltmeden sonra "
                  f"{int(g['significant'].sum())} tanesi anlamlı (p < 0,05).", "",
                  "| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |",
                  "|---|---|---|---|---|---|---|---|---|---|---|"]
        for _, r in g.iterrows():
            ctx = r["scheduler"] if r["factor"] == "verifier" else r["verifier"]
            k, dec = (1000, 2) if r["metric"] == "makespan_ms" else (1, 4)
            diff = "—" if math.isnan(r["rel_diff"]) else f"{r['rel_diff']:+.1%} [{r['rel_lo']:+.1%}, {r['rel_hi']:+.1%}]"
            rr = "—" if math.isnan(r["r"]) else f"{r['r']:+.2f}"
            lines.append(tr(f"| {r['a']} | {r['b']} | {ctx} | {r['fault_model']} | {r['f']:.0%} | {r['s']:g} | {r['mean_a'] / k:.{dec}f} | "
                            f"{r['mean_b'] / k:.{dec}f} | {diff} | {rr} | ") + f"{fmt_p(r['p_holm'])} |")
    path = out_dir / "istatistik.md"
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    t.to_csv(out_dir / "istatistik.csv", index=False)
    return path


def _axes(ncols: int, figsize: tuple[float, float]):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    from .figures import GRID, INK, INK_2, SURFACE
    plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10, "axes.edgecolor": GRID, "axes.labelcolor": INK_2,
                         "xtick.color": INK_2, "ytick.color": INK_2, "text.color": INK})
    fig, axes = plt.subplots(1, ncols, figsize=figsize, facecolor=SURFACE, squeeze=False)
    for ax in axes[0]:
        ax.set_facecolor(SURFACE)
        ax.tick_params(length=0)
        for side in ("top", "right", "left"):
            ax.spines[side].set_visible(False)
    return plt, fig, axes[0]


def plot_rq1(t: pd.DataFrame, out_dir: Path) -> Path:
    """Uyarlanabilirin sabit 2'liye göre maliyet farkı, %30 hipotez çizgisiyle."""
    from .figures import GRID, INK, INK_2, SCHEDULER_TITLE, STYLE, SURFACE
    g = t[(t["family"] == "rq1_maliyet") & (t["b"] == "fixed2")]
    levels = [("none", 0.0), *(("random", f) for f in (0.1, 0.2, 0.3)), *(("collude", f) for f in (0.1, 0.2, 0.3))]
    names = {"none": "Hatasız", "random": "Rastgele", "collude": "Colluding"}
    plt, fig, axes = _axes(3, (10.8, 3.9))
    for ax, (sched, title) in zip(axes, SCHEDULER_TITLE.items()):
        for y, (m, f) in enumerate(levels):
            r = g[(g["scheduler"] == sched) & (g["fault_model"] == m) & (g["f"] == f)].iloc[0]
            color = STYLE["adaptive"][1]
            ax.plot([r["rel_lo"] * 100, r["rel_hi"] * 100], [y, y], color=color, linewidth=2, zorder=2)
            ax.plot(r["rel_diff"] * 100, y, marker="o", markersize=8, color=color if r["significant"] else SURFACE,
                    markeredgecolor=SURFACE if r["significant"] else color, markeredgewidth=1.5, zorder=3)
        ax.axvline(0, color=INK_2, linewidth=1)
        ax.axvline(-30, color=INK_2, linewidth=1, linestyle=(0, (4, 3)))
        ax.set_xlim(-34, 12)
        ax.set_xticks([-30, -20, -10, 0, 10])
        ax.set_ylim(len(levels) - 0.4, -0.6)
        ax.set_yticks(range(len(levels)), [names[m] + (f" f = %{f * 100:.0f}" if f else "") for m, f in levels]
                      if ax is axes[0] else [""] * len(levels))
        ax.set_title(title, fontsize=10.5, color=INK, loc="left")
        ax.grid(axis="x", color=GRID, linewidth=0.8)
    axes[0].annotate("%30 hipotezi", xy=(-29.3, 6.3), fontsize=8.5, color=INK_2, va="center")
    fig.supxlabel("Uyarlanabilir stratejinin sabit 2'liye göre maliyet farkı (%); içi boş nokta: anlamlı fark yok", fontsize=10, color=INK_2)
    fig.tight_layout()
    path = out_dir / "rq1_fark.png"
    fig.savefig(path, dpi=200, facecolor=SURFACE)
    plt.close(fig)
    return path


def plot_q(ablation: pd.DataFrame, out_dir: Path) -> Path:
    """Sınama oranı q'nun colluding modelde hata oranına ve maliyete etkisi."""
    from .figures import GRID, INK, SURFACE, bootstrap_ci
    blues = {0.1: ("#86b6ef", "o"), 0.2: ("#2a78d6", "s"), 0.3: ("#104281", "^")}
    plt, fig, axes = _axes(2, (9.6, 3.8))
    for ax, (col, k, title) in zip(axes, (("task_error_rate", 100, "Hatalı sonuç oranı (%)"),
                                          ("cost_per_job", 1, "İş başına maliyet (test USDC)"))):
        for f, (color, marker) in blues.items():
            g = ablation[ablation["f"] == f]
            qs = sorted(g["q"].unique())
            m, lo, hi = zip(*(bootstrap_ci((g[g["q"] == q][col] * k).tolist()) for q in qs))
            x = [q * 100 for q in qs]
            ax.fill_between(x, lo, hi, color=color, alpha=0.16, linewidth=0)
            ax.plot(x, m, color=color, linewidth=2, marker=marker, markersize=8, markeredgecolor=SURFACE, markeredgewidth=1.5)
            ax.annotate(f"f = %{f * 100:.0f}", xy=(20.7, m[-1]), fontsize=9, color=INK, va="center")
        ax.set_title(title, fontsize=10.5, color=INK, loc="left")
        ax.set_xlabel("Sınama oranı q (%)")
        ax.set_xticks([0, 5, 10, 20])
        ax.set_xlim(-1, 24.5)
        ax.set_ylim(0, None)
        ax.yaxis.set_major_formatter(lambda v, _: f"{v:g}".replace(".", ","))
        ax.grid(axis="y", color=GRID, linewidth=0.8)
    fig.tight_layout()
    path = out_dir / "rq2_q.png"
    fig.savefig(path, dpi=200, facecolor=SURFACE)
    plt.close(fig)
    return path


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(description="Eşleştirilmiş Wilcoxon + Holm")
    ap.add_argument("root", type=Path, help="h12-* tarama klasörlerinin bulunduğu dizin")
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args(argv)
    a.out.mkdir(parents=True, exist_ok=True)
    main_df, baselines, ablation = load_week12(a.root)
    t = all_comparisons(main_df, baselines, ablation, pd.read_parquet(a.root / "h12-duyarlilik" / "summaries.parquet"))
    print("→", write_stats(t, a.out))
    print("→", plot_rq1(t, a.out))
    print("→", plot_q(ablation, a.out))


if __name__ == "__main__":
    main()
