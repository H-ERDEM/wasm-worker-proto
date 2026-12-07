# İş yükü: 5 DAG × 50 görev

`python ../experiments/make_workload.py --out <bu klasör> --dags 5 --tasks 50 --seed 12 --sha 100000,1000000 --matmul 64,192 --sha-share 0.7` (sim/ içinden).

Biçimler: chain, fork_join, layered, layered, fork_join. Modül payı: sha_chain 0.7, matmul 0.3.
