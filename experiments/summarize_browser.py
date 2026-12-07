"""Gerçek tarayıcı koşularının özeti: simülatör taramasıyla aynı satır biçimi (vcsim.metrics).

    cd sim && python ../experiments/summarize_browser.py ../experiments/data/browser/hafta12

Her koşu klasöründeki coordinator.db, vcsim.analyze ile simülatörle aynı metrik koduna verilir.
Kabul edilen görevlerin doğru çıktısı vcsim.reference ile hesaplanır; aynı (modül, girdi) her koşuda
tekrarlandığından sonuçlar bir önbellek dosyasında (`truth-cache.json`) tutulur.

Çıktılar (koşu klasörünün yanında):
  summaries.parquet / summaries.csv  — koşu başına bir satır (konfigürasyon + metrikler)
  speeds.csv                         — worker × modül hız ölçümleri (işlem/ms; simülatör kalibrasyonu, RQ3)
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sim"))
from vcsim.analyze import load_coordinator  # noqa: E402
from vcsim.config import load_config  # noqa: E402
from vcsim.metrics import compute_metrics  # noqa: E402
from vcsim.reference import expected_output  # noqa: E402


def truth(frames: dict[str, pd.DataFrame], cache: dict[str, str]) -> None:
    tasks = frames["tasks"]
    out = []
    for m, i, s in zip(tasks["module"], tasks["input_resolved"], tasks["state"]):
        if s != "ACCEPTED" or not i:
            out.append(None)
            continue
        key = f"{m}|{i}"
        if key not in cache:
            cache[key] = expected_output(m, i)
        out.append(cache[key])
    tasks["expected_output"] = out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("root", type=Path, help="experiments/data/browser/<ad>")
    a = ap.parse_args()
    price = load_config()["shared"]["unitPrice"]
    cache_path = a.root / "truth-cache.json"
    cache: dict[str, str] = json.loads(cache_path.read_text()) if cache_path.exists() else {}
    rows, speeds = [], []
    for run in sorted(p for p in a.root.iterdir() if (p / "run.json").exists()):
        meta = json.loads((run / "run.json").read_text())
        if meta.get("status") != "done":
            print(f"  {run.name}: {meta.get('status')} ({meta.get('error', '')}) — atlandı")
            continue
        frames = load_coordinator(run / "coordinator.db", with_truth=False)
        truth(frames, cache)
        m = compute_metrics(frames, price)
        rows.append({"scheduler": meta["scheduler"], "verifier": meta["verifier"], "fault_model": meta["faultModel"],
                     "f": meta["f"], "s": meta["s"], "seed": meta["rep"], "workers": meta["workers"] + meta.get("external", 0),
                     "faulty_workers": len(meta.get("faultyIdx", [])), "wall_s": round(meta["wallMs"] / 1000, 3),
                     "browser": meta.get("browser"), "cpus": meta["machine"]["cpus"], "unit_price": price, "run": run.name, **m})
        # Hız ölçümleri: dürüst, gerçek (sınama dışı) ve başarılı kopyalar; işlem/ms.
        reps, tasks = frames["replicas"], frames["tasks"][["id", "module", "cost"]]
        ok = reps[(reps["state"] == "RETURNED_OK") & (reps["is_spotcheck"].fillna(0).astype(int) == 0)].merge(tasks, left_on="task_id", right_on="id")
        ok = ok[ok["duration_ms"] > 0]
        for (w, mod), g in ok.groupby(["worker_id", "module"]):
            speeds.append({"run": run.name, "worker_id": w, "module": mod, "n": len(g),
                           "ops_per_ms_median": float((g["cost"] / g["duration_ms"]).median()),
                           "load_ms_median": float(g["load_ms"].median()) if g["load_ms"].notna().any() else None})
        print(f"  {run.name}: makespan {m['makespan_ms'] / 1000:.1f} s, maliyet/iş {m['cost_per_job']}, hatalı {m['tasks_wrong']}")
        cache_path.write_text(json.dumps(cache))
    df = pd.DataFrame(rows)
    df.to_parquet(a.root / "summaries.parquet", index=False)
    df.to_csv(a.root / "summaries.csv", index=False)
    pd.DataFrame(speeds).to_csv(a.root / "speeds.csv", index=False)
    print(f"{len(df)} koşu → {a.root / 'summaries.csv'}")


if __name__ == "__main__":
    main()
