"""Sınama işi kâhininin koordinatörü ne kadar beklettiğini özetler (Hafta 12 ek ölçüm).

    python experiments/oracle_report.py experiments/data/browser/<ad-main> experiments/data/browser/<ad-thread>

Her koşu klasöründeki run.json'dan (browser.ts --oracle main|thread) okur:
  makespan (wallMs), kâhinin ana iş parçacığında geçirdiği süre (coordStats.oracleMainMs),
  ayrı iş parçacığındaki süre (oracleThreadMs), olay döngüsü gecikmesi (eventLoop.p99Ms, maxMs).
Çıktı: kip × doğrulayıcı başına ortalamalar ve kâhin süresinin makespan'e oranı.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from statistics import mean


def rows(dirs: list[str]) -> list[dict]:
    out = []
    for d in dirs:
        for p in sorted(Path(d).glob("*/run.json")):
            m = json.loads(p.read_text(encoding="utf-8"))
            if m.get("status") != "done" or "coordStats" not in m:
                continue
            st = m["coordStats"]
            out.append({
                "mode": m.get("oracleMode", "main"),
                "verifier": m["verifier"],
                "fault": m["fault"],
                "rep": m["rep"],
                "wall_s": m["wallMs"] / 1000,
                "spotchecks": st["spotchecks"],
                "oracle_main_s": st["oracleMainMs"] / 1000,
                "oracle_thread_s": st["oracleThreadMs"] / 1000,
                "oracle_max_ms": st["oracleMaxMs"],
                "loop_p99_ms": m["eventLoop"]["p99Ms"],
                "loop_max_ms": m["eventLoop"]["maxMs"],
            })
    return out


def main() -> None:
    rs = rows(sys.argv[1:])
    if not rs:
        sys.exit("run.json bulunamadı (browser.ts --oracle ile koşulmuş olmalı)")
    keys = sorted({(r["fault"], r["verifier"], r["mode"]) for r in rs})
    print(f"{'hata':<12}{'doğrulayıcı':<12}{'kip':<8}{'n':>3}{'makespan s':>12}{'sınama':>8}"
          f"{'kâhin ana s':>13}{'oran':>7}{'kâhin ayrı s':>14}{'döngü p99 ms':>14}{'döngü max ms':>14}")
    for f, v, mo in keys:
        g = [r for r in rs if (r["fault"], r["verifier"], r["mode"]) == (f, v, mo)]
        wall = mean(r["wall_s"] for r in g)
        main_s = mean(r["oracle_main_s"] for r in g)
        print(f"{f:<12}{v:<12}{mo:<8}{len(g):>3}{wall:>12.2f}{mean(r['spotchecks'] for r in g):>8.1f}"
              f"{main_s:>13.2f}{main_s / wall:>7.0%}{mean(r['oracle_thread_s'] for r in g):>14.2f}"
              f"{mean(r['loop_p99_ms'] for r in g):>14.1f}{max(r['loop_max_ms'] for r in g):>14.1f}")
    # Etki: aynı hata ve doğrulayıcıda main ile thread makespan farkı.
    print()
    for f, v in sorted({(r["fault"], r["verifier"]) for r in rs}):
        w = {mo: [r["wall_s"] for r in rs if (r["fault"], r["verifier"], r["mode"]) == (f, v, mo)] for mo in ("main", "thread")}
        if w["main"] and w["thread"]:
            a, b = mean(w["main"]), mean(w["thread"])
            print(f"{f} {v}: main {a:.2f} s → thread {b:.2f} s ({(b - a) / a:+.1%})")


if __name__ == "__main__":
    main()
