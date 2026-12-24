"""RQ3: gerçek tarayıcı koşuları ile simülatörün karşılaştırması ve tarayıcıdaki strateji farkları.

    cd sim && python ../experiments/rq3_report.py --real ../experiments/results/hafta13/mac \\
        --sim ../experiments/results/hafta12/sim/h12-mac-sim --out ../docs/figures/hafta13/mac

`--real`: summarize_browser.py çıktısı (summaries.csv). Sapma = |simülatör − gerçek| / gerçek,
konfigürasyon ortalamaları üzerinden (Kapsam v2 §6; ölçüt makespan için ≤ %15). Simülatörün
kalibrasyonu bu koşulardan yapılmadıysa sonuç örneklem dışıdır.

Tarayıcıda uyarlanabilir ile sabit 2'li, (zamanlayıcı, tekrar) çiftleri üzerinden Wilcoxon + Holm ile
karşılaştırılır. Tekrar yalnızca hatalı sayfaların seçimini ortaklar; ortak rastgele sayı yoktur.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sim"))
from vcsim.stats import fmt_p, holm, paired_test  # noqa: E402

KEY = ["scheduler", "verifier", "fault_model", "f"]
LIMIT = 0.15


def deviations(real: pd.DataFrame, sim: pd.DataFrame) -> pd.DataFrame:
    agg = lambda d: d.groupby(KEY)[["makespan_ms", "cost_per_job"]].mean()  # noqa: E731
    out = agg(real).join(agg(sim), lsuffix="_real", rsuffix="_sim", how="left")
    if out.isna().any().any():
        raise ValueError("simülatörde karşılığı olmayan konfigürasyon var")
    out["runs"] = real.groupby(KEY).size()
    for m in ("makespan_ms", "cost_per_job"):
        out[f"{m}_dev"] = out[f"{m}_sim"] / out[f"{m}_real"] - 1
    return out.reset_index()


def strategy_tests(real: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for (fm, f), g in real.groupby(["fault_model", "f"]):
        for m in ("cost_per_job", "makespan_ms"):
            t = g.pivot(index=["scheduler", "seed"], columns="verifier", values=m)
            rows.append({"metric": m, "fault_model": fm, "f": f, **paired_test(t["adaptive"], t["fixed2"])})
    out = pd.DataFrame(rows)
    out["p_holm"] = holm(out["p"].to_numpy())
    return out


def plot(d: pd.DataFrame, out: Path) -> None:
    """Konfigürasyon başına gerçek ve simüle makespan; taralı bant gerçek değerin ±%15'i."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from vcsim.figures import GRID, INK, INK_2, SCHEDULER_TITLE, STYLE, SURFACE

    plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10, "axes.edgecolor": GRID, "axes.labelcolor": INK_2,
                         "xtick.color": INK_2, "ytick.color": INK_2, "text.color": INK})
    fig, axes = plt.subplots(1, 2, figsize=(10.4, 3.9), sharex=True, sharey=True, facecolor=SURFACE)
    order = [(s, v) for s in SCHEDULER_TITLE for v in ("fixed2", "adaptive")]
    for ax, (fm, title) in zip(axes, (("none", "Hatasız"), ("random", "Rastgele hata, f = %20"))):
        ax.set_facecolor(SURFACE)
        for y, (s, v) in enumerate(order):
            r = d[(d["scheduler"] == s) & (d["verifier"] == v) & (d["fault_model"] == fm)].iloc[0]
            x = r["makespan_ms_real"] / 1000
            ax.barh(y, 2 * LIMIT * x, left=x * (1 - LIMIT), height=0.5, color=GRID, zorder=1, label="Gerçek ± %15" if y == 0 else None)
            ax.plot(x, y, "o", ms=8, color="#2a78d6", mec=SURFACE, mew=1.5, zorder=3, label="Gerçek tarayıcı" if y == 0 else None)
            ax.plot(r["makespan_ms_sim"] / 1000, y, "D", ms=7, color="#eb6834", mec=SURFACE, mew=1.5, zorder=3, label="Simülatör" if y == 0 else None)
        ax.set_title(title, fontsize=10.5, loc="left")
        ax.set_yticks(range(len(order)), [f"{SCHEDULER_TITLE[s]} · {STYLE[v][0]}" for s, v in order])
        ax.set_ylim(len(order) - 0.4, -0.6)
        ax.set_xlabel("Makespan (s)")
        ax.set_xlim(0, 11)
        ax.tick_params(length=0)
        for side in ("top", "right", "left"):
            ax.spines[side].set_visible(False)
    fig.legend(*axes[0].get_legend_handles_labels(), loc="upper center", ncol=3, frameon=False, fontsize=9)
    fig.tight_layout(rect=(0, 0, 1, 0.93))
    fig.savefig(out / "rq3.png", dpi=200, facecolor=SURFACE)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--real", type=Path, required=True)
    ap.add_argument("--sim", type=Path, required=True)
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    real = pd.read_csv(a.real / "summaries.csv", keep_default_na=False)  # "none" metin olarak kalsın
    d, t = deviations(real, pd.read_parquet(a.sim / "summaries.parquet")), strategy_tests(real)
    mk = d["makespan_ms_dev"]
    lines = ["# Gerçek tarayıcı ve simülatör", "",
             f"{len(real)} gerçek koşu, {len(d)} konfigürasyon. Makespan sapması ortalama {mk.abs().mean():.1%}, en büyük "
             f"{mk.abs().max():.1%}; {int((mk.abs() <= LIMIT).sum())}/{len(d)} konfigürasyon ≤ %15. "
             f"Maliyet sapması en çok {d['cost_per_job_dev'].abs().max():.1%}. "
             f"Yanlış kabul: {int(real['tasks_wrong'].sum())}; FAILED iş: {int(real['jobs_failed'].sum())}.", "",
             "| Zamanlama | Doğrulama | Hata | Koşu | Gerçek makespan (s) | Simülatör (s) | Sapma | Gerçek maliyet | Simülatör | Sapma |",
             "|---|---|---|---|---|---|---|---|---|---|"]
    for _, r in d.iterrows():
        lines.append(f"| {r['scheduler']} | {r['verifier']} | {r['fault_model']} {r['f']:.0%} | {r['runs']} | {r['makespan_ms_real'] / 1000:.2f} | "
                     f"{r['makespan_ms_sim'] / 1000:.2f} | {r['makespan_ms_dev']:+.1%} | {r['cost_per_job_real']:.4f} | {r['cost_per_job_sim']:.4f} | {r['cost_per_job_dev']:+.1%} |")
    lines += ["", "## Tarayıcıda uyarlanabilir ile sabit 2'li", "",
              "| Metrik | Hata | Çift | Uyarlanabilir | Sabit 2'li | Fark | r | p (Holm) |", "|---|---|---|---|---|---|---|---|"]
    for _, r in t.iterrows():
        k, name, dec = (1000, "Makespan (s)", 2) if r["metric"] == "makespan_ms" else (1, "Maliyet (USDC)", 4)
        lines.append(f"| {name} | {r['fault_model']} {r['f']:.0%} | {r['n']} | {r['mean_a'] / k:.{dec}f} | {r['mean_b'] / k:.{dec}f} | "
                     f"{r['rel_diff']:+.1%} [{r['rel_lo']:+.1%}, {r['rel_hi']:+.1%}] | {r['r']:+.2f} | {fmt_p(r['p_holm'])} |")
    text = re.sub(r"(\d)\.(\d)", r"\1,\2", "\n".join(lines)) + "\n"  # ondalık virgül
    print(text)
    if a.out:
        a.out.mkdir(parents=True, exist_ok=True)
        (a.out / "rq3.md").write_text(text, encoding="utf-8")
        d.to_csv(a.out / "rq3.csv", index=False)
        plot(d, a.out)


if __name__ == "__main__":
    main()
