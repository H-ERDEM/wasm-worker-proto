"""Gerçek tarayıcı deneylerinin iş yükü (Kapsam v2 §6: 5 DAG × yaklaşık 50 görev).

DAG'ler simülatörün kendi üreticisiyle (vcsim.workload.generate_dag) üretilir ve dosyaya yazılır;
simülatör aynı dosyaları `workload.dag_files` ile okuyarak aynı iş yükünü yeniden koşar (RQ3).
Görev boyutları tarayıcıda görev başına ≈ 0,02–0,3 s olacak biçimde seçildi (2 çekirdekli bulut
makinesinde 15 headless tarayıcı).

    cd sim && python ../experiments/make_workload.py --out ../experiments/workloads/tarayici-5x50
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sim"))
from vcsim.workload import generate_dag  # noqa: E402

SHAPES = ["chain", "fork_join", "layered", "layered", "fork_join"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--dags", type=int, default=5)
    ap.add_argument("--tasks", type=int, default=50)
    ap.add_argument("--seed", type=int, default=12)
    ap.add_argument("--sha", default="100000,1000000", help="sha_chain iterasyon aralığı")
    ap.add_argument("--matmul", default="64,192", help="matmul n aralığı")
    ap.add_argument("--sha-share", type=float, default=0.7)
    a = ap.parse_args()
    wl = {"modules": {"sha_chain": a.sha_share, "matmul": 1 - a.sha_share},
          "sha_iterations": [int(x) for x in a.sha.split(",")], "matmul_n": [int(x) for x in a.matmul.split(",")]}
    rng = np.random.default_rng(a.seed)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for i in range(a.dags):
        shape = SHAPES[i % len(SHAPES)]
        dag = generate_dag(shape, a.tasks, wl, rng, f"t12-{i}-{shape}")
        (out / f"dag{i}-{shape}.json").write_text(json.dumps(dag, ensure_ascii=False, indent=1) + "\n")
    (out / "README.md").write_text(
        f"# İş yükü: {a.dags} DAG × {a.tasks} görev\n\n"
        f"`python ../experiments/make_workload.py --out <bu klasör> --dags {a.dags} --tasks {a.tasks} --seed {a.seed} "
        f"--sha {a.sha} --matmul {a.matmul} --sha-share {a.sha_share}` (sim/ içinden).\n\n"
        f"Biçimler: {', '.join(SHAPES[i % len(SHAPES)] for i in range(a.dags))}. Modül payı: sha_chain {a.sha_share}, matmul {1 - a.sha_share:.1f}.\n")
    print(f"{a.dags} DAG → {out}")


if __name__ == "__main__":
    main()
