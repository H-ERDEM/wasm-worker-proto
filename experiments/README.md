# Deneyler (Hafta 11–13)

Kapsam v2 §6'daki deney matrisinin betikleri. Ham veri `experiments/data/` altında (git dışı);
koşu başına özet tabloları ve iş yükü depoda.

## Simülasyon

```bash
experiments/run_sim_matrix.sh     # ana matris 1890 + ablasyon 270 + tabanlar 420 + duyarlılık 1440 koşu
```

Çıktı `experiments/data/sim/h12-*/summaries.parquet` (koşu başına bir satır). Ablasyon
konfigürasyonları `sim/configs/ablation-q*.json`.

## Gerçek tarayıcı

```bash
npx playwright install chromium   # ya da CHROMIUM_PATH=<chromium yolu>
node experiments/browser.ts --name h12-tarayici --workers 15 \
  --schedulers fifo,fastest,reputation --verifiers fixed2,adaptive \
  --faults none,random:0.2 --reps 1-5 --workload experiments/workloads/tarayici-5x50
cd sim && python ../experiments/summarize_browser.py ../experiments/data/browser/h12-tarayici
```

- Her koşu bağımsızdır: yeni koordinatör (kendi SQLite dosyası, sıfır itibar), yeni tarayıcı
  bağlamları (yeni workerId'ler), aynı anda gönderilen 5 DAG. Hatalı sayfalar tohumla seçilir.
- `--resume` biten koşuları atlar; `--dry-run` yalnızca koşu listesini yazar.
- **Gerçek cihazlar:** `--host 0.0.0.0 --port 8787 --external 3` ile koordinatör sabit adreste
  açılır, her koşuda 3 dış worker'ın bağlanması beklenir (telefon ve Mac'teki tarayıcılarda
  `http://<IP>:8787/volunteer.html?autostart=1&cpu=high`). Sayfa yeniden bağlandığından cihazlar
  koşular arasında açık kalabilir.
- `summarize_browser.py` çıktıları: `summaries.csv` (simülatör taramasıyla aynı sütunlar,
  `vcsim.metrics`), `speeds.csv` (worker × modül hız ölçümü; simülatör kalibrasyonu, RQ3).

İş yükü `workloads/tarayici-5x50/` simülatörün üreticisiyle üretildi (`make_workload.py`);
simülatör aynı dosyaları `workload.dag_files` ile okuyarak aynı iş yükünü koşar.

## Diğer

- `volunteers.ts`: çalışan bir koordinatöre N headless gönüllü bağlar (ajan demosu).
- `rq3_report.py`: gerçek tarayıcı ile simülatörün sapması ve tarayıcıda strateji farkları (Hafta 13).
- `concurrency_report.py`: görev hızının aynı anda çalışan kopya sayısına bağlılığı (Hafta 13, ham veri gerekir).
- İstatistik testleri `sim/vcsim/stats.py`; sonuçlar ve komutlar `docs/figures/hafta13/README.md`.
- `single_copy_report.py`: tek kopyayla kabul oranı ve güven eşiğini geçen colluder'lar (Hafta 13, keşifsel).
