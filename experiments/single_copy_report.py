"""Uyarlanabilir stratejide tek kopyayla kabul edilen görevler ve güven eşiğini geçen colluder'lar.

    cd sim && python ../experiments/single_copy_report.py --out ../docs/figures/hafta13

Maliyet kazancının ve q ablasyonunun açıklaması için: ana matrisin koşuları (aynı ayar, 30 tohum) yeniden
çalıştırılıp olay kaydından sayılır. Sonradan (keşifsel) yapılmış bir incelemedir, hipotez testi değildir.
"""
from __future__ import annotations

import argparse
import sys
from multiprocessing import Pool
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sim"))
from vcsim.config import load_config  # noqa: E402
from vcsim.run import simulate  # noqa: E402

CASES = [("fifo", "none", 0.0, 0.1), *(("fifo", m, f, 0.1) for m in ("random", "collude") for f in (0.1, 0.2, 0.3)),
         *(("reputation", "collude", 0.3, q) for q in (0.0, 0.1))]


def one(arg) -> dict:
    (sched, model, f, q), seed = arg
    cfg = load_config("default", {"shared": {"scheduler": sched, "verifier": "adaptive", "spotCheckRate": q},
                                  "faults": {"f": f, "s": 1.0, "collusion": model == "collude"}})
    summary, rec, info = simulate(cfg, seed)
    fr = rec.frames()
    r, t = fr["replicas"], fr["tasks"]
    t = t[t["state"] == "ACCEPTED"].set_index("id")
    paid = r[(r["is_spotcheck"] == 0) & (r["paid"] == 1)].groupby("task_id").size().reindex(t.index).fillna(0)
    wrong = t["accepted_output"] != t["expected_output"]
    a, b = cfg["shared"]["reputation"], fr["rep_events"]
    trusted = set(b[((b["alpha_after"] + 1) / (b["alpha_after"] + b["beta_after"] + 2) >= a["tau"])
                    & (b["alpha_after"] >= a["alphaMin"])]["worker_id"])
    bad = {w.id for w in info["workers"].values() if w.faulty}
    return {"sched": sched, "model": model, "f": f, "q": q, "tasks": len(t), "single": int((paid == 1).sum()),
            "copies": float(paid.mean()), "spot_paid": int(r[(r["is_spotcheck"] == 1)]["paid"].sum()) / max(len(t), 1),
            "wrong": int(wrong.sum()), "wrong_single": int((wrong & (paid == 1)).sum()),
            "honest": len(info["workers"]) - len(bad), "honest_trusted": len(trusted - bad), "bad": len(bad),
            "bad_trusted": len(trusted & bad), "cost": summary["cost_per_job"]}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    with Pool() as p:
        d = pd.DataFrame(p.map(one, [(c, s) for c in CASES for s in range(1, 31)]))
    g = d.groupby(["sched", "model", "f", "q"], sort=False)
    s = g.sum(numeric_only=True)
    lines = ["# Tek kopyayla kabul (uyarlanabilir, 30 tohum)", "",
             "| Zamanlama | Hata | f | q | Tek kopyayla kabul | Görev başına ödenen kopya | Görev başına ödenen sınama | Yanlış kabul | …tek kopyayla | Güvenilen dürüst | Güvenilen hatalı |",
             "|---|---|---|---|---|---|---|---|---|---|---|"]
    for k, r in s.iterrows():
        m = g[["copies", "spot_paid"]].mean().loc[k]
        bad = f"%{100 * r['bad_trusted'] / r['bad']:.1f}" if r["bad"] else "—"
        lines.append(f"| {k[0]} | {k[1]} | %{k[2] * 100:.0f} | {k[3]:g} | %{100 * r['single'] / r['tasks']:.1f} | {m['copies']:.2f} | {m['spot_paid']:.2f} | "
                     f"{int(r['wrong'])} | {int(r['wrong_single'])} | %{100 * r['honest_trusted'] / r['honest']:.1f} | {bad} |".replace(".", ","))
    text = "\n".join(lines) + "\n"
    print(text)
    ref = pd.read_parquet(Path(__file__).parent / "results/hafta12/sim/h12-ana/summaries.parquet")
    ref = ref[ref["verifier"] == "adaptive"].set_index(["scheduler", "fault_model", "f"])["cost_per_job"].groupby(level=[0, 1, 2]).mean()
    for (sched, model, f, q), cost in g["cost"].mean().items():
        if q == 0.1 and abs(cost - ref[sched, model, f]) > 1e-9:
            raise SystemExit(f"ana matrisle uyuşmuyor: {sched} {model} {f}: {cost} / {ref[sched, model, f]}")
    if a.out:
        (a.out / "tek_kopya.md").write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
