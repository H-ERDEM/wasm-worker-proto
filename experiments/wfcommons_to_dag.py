"""Gerçek bilimsel iş akışlarının yapısını platformun DAG v0 biçimine çevirir (WfCommons WfInstances).

WfCommons (https://wfcommons.org) gerçek Pegasus koşularından alınmış iş akışı kayıtlarını WfFormat
JSON'u olarak yayımlar: görevler, aralarındaki bağımlılıklar ve her görevin ölçülmüş çalışma süresi.
Bu betik o yapıyı aynen korur, hesabın kendisini platformun belirlenimci bir modülüyle temsil eder:

- Her görev → bir `sha_chain` görevi. Tur sayısı, görevin kayıttaki çalışma süresiyle orantılıdır
  (`--rate` tur/saniye), [--min, --max] aralığına kıstırılır. Böylece görevler arasındaki göreli
  yük farkı (ör. Montage'da 0,3 s ile 19 s) korunur.
- Bağımlılıklar aynen alınır (`parents` → `deps`). Üst görevi olan görevin tohumu ilk üst görevin
  çıktısına bağlanır (`$ref`); kökler görev adından tohum alır. Veri akışı yapısı korunur, dosyaların
  içeriği değil (platform dosya girdisi almaz; Kapsam §4).

    python experiments/wfcommons_to_dag.py --out experiments/workloads/wfcommons-5 \
        <WfInstances>/pegasus/montage/montage-chameleon-2mass-005d-001.json ...
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

ID_RE = re.compile(r"[^A-Za-z0-9_-]")


def safe_id(raw: str, used: set[str]) -> str:
    base = ID_RE.sub("_", raw)[:56] or "t"
    out, n = base, 1
    while out in used:
        n += 1
        out = f"{base}_{n}"
    used.add(out)
    return out


def convert(path: Path, rate: float, lo: int, hi: int) -> tuple[dict, dict]:
    doc = json.loads(path.read_text())
    wf = doc["workflow"]
    runtime = {t["id"]: float(t.get("runtimeInSeconds") or 0.0) for t in wf["execution"]["tasks"]}
    spec = wf["specification"]["tasks"]
    used: set[str] = set()
    ids = {t["id"]: safe_id(t["id"], used) for t in spec}
    tasks, clamped = [], 0
    for t in spec:
        it = round(runtime.get(t["id"], 0.0) * rate)
        if it < lo or it > hi:
            clamped += 1
        it = max(lo, min(hi, it))
        parents = sorted(ids[p] for p in t.get("parents", []))
        seed = {"$ref": f"{parents[0]}.output.hash"} if parents else f"{path.stem}/{t['name']}"
        tasks.append({"id": ids[t["id"]], "module": "sha_chain", "input": {"seed": seed, "iterations": it}, "deps": parents})
    meta = {
        "source": str(path.name), "application": path.parent.name, "tasks": len(tasks),
        "recordedRuntimeSec": round(sum(runtime.values()), 1), "clamped": clamped,
        "edges": sum(len(t["deps"]) for t in tasks),
    }
    return {"version": 0, "tasks": tasks}, meta


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+", type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--rate", type=float, default=10_500, help="kayıttaki 1 saniye = kaç SHA-256 turu")
    ap.add_argument("--min", type=int, default=10_000)
    ap.add_argument("--max", type=int, default=5_000_000)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    metas = []
    for i, f in enumerate(a.files):
        dag, meta = convert(f, a.rate, a.min, a.max)
        name = f"dag{i}-{meta['application']}.json"
        (a.out / name).write_text(json.dumps(dag, ensure_ascii=False, indent=1) + "\n")
        metas.append({"file": name, **meta})
        print(f"{name}: {meta['tasks']} görev, {meta['edges']} bağımlılık, kayıtta {meta['recordedRuntimeSec']} s, kıstırılan {meta['clamped']}")
    (a.out / "kaynak.json").write_text(json.dumps({"rate": a.rate, "min": a.min, "max": a.max, "dags": metas}, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
