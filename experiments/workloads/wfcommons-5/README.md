# İş yükü: 5 gerçek bilimsel iş akışı (WfCommons)

Kaynak: [WfCommons WfInstances](https://github.com/wfcommons/WfInstances) (commit `8089068`, LGPL-3.0),
Pegasus koşularından alınmış iş akışı kayıtları (WfFormat JSON). Yapı (görevler ve bağımlılıklar) aynen
alındı; her görev, kayıttaki çalışma süresiyle orantılı turda bir `sha_chain` görevi oldu.

| Dosya | Uygulama | Alan | Görev | Bağımlılık | Kayıttaki toplam süre |
|---|---|---|---|---|---|
| dag0-montage.json | Montage (2MASS, 0,05°) | Gök bilimi | 58 | 114 | 222 s |
| dag1-epigenomics.json | Epigenomics (hep, 1 seq) | Biyoinformatik | 41 | 48 | 539 s |
| dag2-1000genome.json | 1000Genome (2 kromozom) | Biyoinformatik | 52 | 76 | 2771 s |
| dag3-cycles.json | Cycles | Tarım ekosistemi | 67 | 97 | 863 s |
| dag4-srasearch.json | SRA Search | Biyoinformatik | 22 | 30 | 6997 s |

Üretim (depo kökünden):

```bash
python experiments/wfcommons_to_dag.py --min 2000 --out experiments/workloads/wfcommons-5 \
  <WfInstances>/pegasus/montage/montage-chameleon-2mass-005d-001.json \
  <WfInstances>/pegasus/epigenomics/epigenomics-chameleon-hep-1seq-100k-001.json \
  <WfInstances>/pegasus/1000genome/1000genome-chameleon-2ch-100k-001.json \
  <WfInstances>/pegasus/cycles/cycles-chameleon-1l-1c-9p-001.json \
  <WfInstances>/pegasus/srasearch/srasearch-chameleon-10a-001.json
```

Eşleme: kayıttaki 1 s = 10.500 SHA-256 turu, [2.000, 5.000.000] aralığına kıstırıldı (kıstırılan görev
sayıları `kaynak.json`'da). Görevlerin gerçek hesabı (dosyalar, programlar) taşınmaz; platform dosya girdisi
almaz ve belirlenimci tamsayı hesabı ister (Kapsam §3–4). Simülatör: `sim/configs/wfcommons-5.json`.
Tarayıcı: `node experiments/browser.ts --workload experiments/workloads/wfcommons-5 …`.
