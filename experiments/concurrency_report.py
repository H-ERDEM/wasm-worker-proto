"""Görev hızının eşzamanlı çalışan kopya sayısına bağlılığı (RQ3 sapmasının nedeni).

    cd sim && python ../experiments/concurrency_report.py ../experiments/data/browser/h13-mac --out ../docs/figures/hafta13/mac

Hatasız koşularda her gerçek kopyanın çalıştığı süre boyunca ortalama kaç kopyanın aynı anda çalıştığı
(sınama işleri dahil) hesaplanır; hız = maliyet / süre. Simülatör hızı bu sayıdan bağımsız sayar.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sim"))
from vcsim.analyze import load_coordinator  # noqa: E402


def with_concurrency(reps: pd.DataFrame) -> pd.DataFrame:
    r = reps[reps["returned_at"].notna() & (reps["duration_ms"] > 0)].copy()
    end = r["returned_at"].to_numpy(float)
    start = end - r["duration_ms"].to_numpy(float)
    r["concurrency"] = [np.clip(np.minimum(end, b) - np.maximum(start, a), 0, None).sum() / (b - a) for a, b in zip(start, end)]
    return r


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("root", type=Path)
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    parts = []
    for db in sorted(a.root.glob("*__none__*/coordinator.db")):
        fr = load_coordinator(db, with_truth=False)
        r = with_concurrency(fr["replicas"])
        r = r[r["is_spotcheck"].fillna(0).astype(int) == 0].assign(run=db.parent.name)
        parts.append(r.merge(fr["tasks"][["id", "module", "cost"]], left_on="task_id", right_on="id", suffixes=("", "_t")))
    d = pd.concat(parts)
    d["ops_per_ms"] = d["cost"] / d["duration_ms"]
    d["eszamanli"] = pd.cut(d["concurrency"], [0, 3, 7, 8.5, 100], labels=["≤ 3", "3–7", "7–8,5", "> 8,5"])
    t = d.groupby(["module", "eszamanli"], observed=True)["ops_per_ms"].agg(["size", "median"]).reset_index()
    full = t[t["eszamanli"] == "> 8,5"].set_index("module")["median"]
    t["kat"] = t["median"] / t["module"].map(full)
    lines = ["# Görev hızı ve eşzamanlı kopya sayısı", "", f"{len(parts)} hatasız koşu.", "",
             "| Modül | Aynı anda çalışan kopya | Kopya sayısı | Medyan hız (işlem/ms) | Tam yüke göre |", "|---|---|---|---|---|"]
    lines += [f"| {r['module']} | {r['eszamanli']} | {r['size']} | {r['median']:.0f} | {r['kat']:.2f}×".replace(".", ",") + " |" for _, r in t.iterrows()]
    # Aynı worker, aynı koşu: tarayıcı farkı elenir (az yükte hızlı tarayıcılar daha çok görev alıyor).
    d["yuk"] = np.select([d["concurrency"] <= 3, d["concurrency"] > 8.5], ["az", "tam"], "ara")
    w = d[d["yuk"] != "ara"].groupby(["module", "run", "worker_id", "yuk"])["ops_per_ms"].median().unstack().dropna()
    ratio = (w["az"] / w["tam"]).groupby(level="module").agg(["median", "size"])
    lines += ["", "Aynı worker ve aynı koşu içinde az yük (≤ 3) / tam yük (> 8,5) hız oranının medyanı:", ""]
    lines += [f"- {m}: {r['median']:.2f}×".replace(".", ",") + f" ({int(r['size'])} worker-koşu)" for m, r in ratio.iterrows()]
    text = "\n".join(lines) + "\n"
    print(text)
    if a.out:
        (a.out / "hiz_eszamanlilik.md").write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
