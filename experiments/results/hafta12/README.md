# Hafta 12: Deney verisi

7 Aralık 2026. Koşu başına özet tabloları burada; ham veri (koordinatör SQLite kayıtları, simülatör
çıktıları) `experiments/data/` altında, depo dışında (`Hafta12_ham_deney_verisi.tar.gz`, 5,4 MB).
Analiz, istatistik testleri ve grafikler 13. haftada.

## Ne koşuldu

| Küme | Koşu | Klasör |
|---|---|---|
| Simülasyon ana matris: 3 zamanlama × 3 doğrulama × 7 hata düzeyi × 30 tohum | 1890 | `sim/h12-ana` |
| RQ2 ablasyonu: uyarlanabilir + itibar ağırlıklı, colluding f = %10–30, q ∈ {0; 0,05; 0,20} | 270 | `sim/h12-ablasyon-q*` |
| Ek tabanlar: BOINC adaptive, accept_first; FIFO, 7 hata düzeyi | 420 | `sim/h12-tabanlar` |
| Duyarlılık: s = 0,5 (f = %10–30) ve f = %40; sabit 2'li ve uyarlanabilir, 3 zamanlama | 1440 | `sim/h12-duyarlilik` |
| Gerçek tarayıcı: 3 zamanlama × {sabit 2'li, uyarlanabilir} × {hatasız, rastgele f = %20} × 5 tekrar | 60 | `tarayici/` |
| Tarayıcı matrisinin simülatör karşılığı (aynı iş yükü, 15 worker, ölçülen hızlar) × 30 tohum | 360 | `sim/h12-tarayici-sim` |

**Tarayıcı ortamı.** Bulut makinesi (2 vCPU, 7 GB), Chromium 1243 headless, koşu başına 15 gönüllü
sayfası (ayrı tarayıcı bağlamları), `cpu=high`. İş yükü `experiments/workloads/tarayici-5x50`
(5 DAG × 50 görev, aynı anda gönderilir). Hatalı sayfalar (f = %20 → 3 sayfa) tohumla seçildi.
60 koşunun hepsi tamamlandı: 300 iş COMPLETED, kayıp ve zaman aşımı yok. Koşu başına meta veri
`tarayici/kosular/*.json`.

## İlk gözlemler (ayrıntılı analiz 13. haftada)

1. **Gerçek tarayıcıda maliyet.** Uyarlanabilir strateji iş başına maliyeti sabit 2'liye göre
   hatasızda %10,3, rastgele f = %20'de %11,9 düşürdü (0,090 / 0,088 ile 0,100 USDC). Simülatörde
   aynı düzeylerde aynı yönde, %12–17. Rastgele modelde iki strateji de hiç yanlış sonuç kabul etmedi. Uyarlanabilir
   stratejide hatalı sayfalar koşu başına ortalama 8–12 kez sınama işinde yakalandı.
2. **Tarayıcıda makespan sıralaması simülatörün tersi.** Hatasız durumda sabit 2'li 32–37 s,
   uyarlanabilir 35–40 s. Bulut koşusunda 15 tarayıcı 2 çekirdeği paylaşır, makespan toplam iş
   miktarına bağlanır; uyarlanabilir stratejinin sınama işleri (≈ 50) ve ikinci kopyaları bu
   toplamı sabit 2'li kadar tutar. Simülatör worker'ları bağımsız sayar.
3. **RQ3 için bu ortam uygun değil.** Ölçülen hızlarla kalibre edilen simülatör makespan'i
   %29–135 fazla tahmin etti (maliyeti ise ±%4,2 içinde). Ölçülen hız, 15 sayfanın aynı anda
   çalıştığı en yoğun anın hızıdır; zincir DAG'in sonu gibi seyrek anlarda gerçek hız çok daha
   yüksektir. Sapmanın %15 ölçütüyle sınanması için iki yol var (13. hafta kararı): Mac ve
   telefonla çekirdek başına az worker'lı koşu, ya da simülatöre paylaşılan CPU (processor
   sharing) modeli.
4. **Sınama oranı q colluding hatayı değiştirmiyor.** İtibar ağırlıklı + uyarlanabilir, colluding
   modelde q = 0'dan 0,20'ye hatalı sonuç oranı aynı kalıyor (f = %20'de %7,6–8,0), maliyet %22
   artıyor. Colluder'lar sınamada yakalandığı için tek kopya moduna geçemiyor; hatalar iki
   colluder'ın aynı göreve denk gelmesinden geliyor (Kapsam v3 §9 sınırlılığıyla uyumlu).
5. **BOINC adaptive daha ucuz.** FIFO, hatasız: BOINC adaptive 0,073, bizim uyarlanabilir 0,085,
   sabit 2'li 0,100 USDC. Rastgele modelde ikisi de hatasız. Colluding modelde ikisi benzer
   (f = %30'da %22,1 ve %22,6). RQ1 tartışmasında bu taban da raporlanmalı.
6. **FAILED işler** yalnızca rastgele f ≥ %30'da: ana matriste 37.800 işte 53, f = %40'ta sabit
   2'li ve uyarlanabilir FIFO'da 600 işte 60 ve 53 (kopya sınırı).

## Yeniden üretmek

```bash
experiments/run_sim_matrix.sh
node experiments/browser.ts --name h12-tarayici --workers 15 --schedulers fifo,fastest,reputation \
  --verifiers fixed2,adaptive --faults none,random:0.2 --reps 1-5
cd sim && python ../experiments/summarize_browser.py ../experiments/data/browser/h12-tarayici
python -m vcsim.sweep --name h12-tarayici-sim --config tarayici-h12 --schedulers fifo,fastest,reputation \
  --verifiers fixed2,adaptive --faults none,random:0.2 --seeds 1-30
```
