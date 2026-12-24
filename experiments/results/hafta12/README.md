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
| **Mac, gerçek tarayıcılar** (9 Aralık): 6 headless + Chrome, Firefox, Safari; aynı 12 konfigürasyon × 3 tekrar | 36 | `cihaz-karisik/` |
| Mac, 6 headless + 5 Chrome sekmesi (aynı gün, ilk deneme; tarayıcı çeşitliliği yok) × 3 tekrar | 36 | `mac-chrome/` |
| Mac kümesinin simülatör karşılığı (9 worker, Mac'te ölçülen hızlar ve gecikme) × 30 tohum | 360 | `sim/h12-mac-sim` |

**Tarayıcı ortamı.** Bulut makinesi (2 vCPU, 7 GB), Chromium 1243 headless, koşu başına 15 gönüllü
sayfası (ayrı tarayıcı bağlamları), `cpu=high`. İş yükü `experiments/workloads/tarayici-5x50`
(5 DAG × 50 görev, aynı anda gönderilir). Hatalı sayfalar (f = %20 → 3 sayfa) tohumla seçildi.
60 koşunun hepsi tamamlandı: 300 iş COMPLETED, kayıp ve zaman aşımı yok. Koşu başına meta veri
`tarayici/kosular/*.json`.

**Mac ortamı (9 Aralık).** MacBook Air, Apple M4, 10 çekirdek, 16 GB; koordinatör `--host 0.0.0.0`,
dış worker'lar aynı Mac'teki Chrome 158, Firefox ve Safari pencereleri (`--external 3`), headless
Chromium 156. Telefon sayfayı açamadı (neden belirlenmedi: ağın cihazlar arası erişimi ya da güvenlik duvarı); telefon koşusu açık iş.
72 koşunun hepsi tamamlandı: 360 iş COMPLETED, yanlış kabul, kayıp ve zaman aşımı yok. Koşu başına
6–11 s (bulutta 32–46 s).

## İlk gözlemler (ayrıntılı analiz 13. haftada)

1. **Gerçek tarayıcıda maliyet.** Uyarlanabilir strateji iş başına maliyeti sabit 2'liye göre
   Mac'te (Chrome, Firefox, Safari) hatasızda %19,1, rastgele f = %20'de %12,1; bulutta hatasızda
   %10,3, rastgele f = %20'de %11,9 düşürdü (0,090 / 0,088 ile 0,100 USDC). Simülatörde
   aynı düzeylerde aynı yönde, %12–17. Rastgele modelde iki strateji de hiç yanlış sonuç kabul etmedi. Uyarlanabilir
   stratejide hatalı sayfalar koşu başına ortalama 8–12 kez sınama işinde yakalandı.
2. **Tarayıcıda makespan sıralaması simülatörün tersi.** Hatasız durumda sabit 2'li 32–37 s,
   uyarlanabilir 35–40 s (bulut); Mac'te de aynı yön: sabit 2'li 6,0–6,1 s, uyarlanabilir 6,8–7,4 s.
   Mac'te çekirdek başına yaklaşık bir worker düştüğü için bunun tek nedeni CPU paylaşımı değil
   (ilk yorum düzeltildi). Olası neden: 250 kısa görevlik iş yükünde worker'ların çoğu sonuç
   güvenilir eşiğine (≈ 20 doğrulanmış sonuç) işin sonlarına doğru ulaşıyor; o zamana kadar
   uyarlanabilir strateji sabit 2'li kadar kopya açıyor, üstüne sınama işleri (≈ %10) ekleniyor.
   Simülatör ise uyarlanabiliri her iki ortamda da daha hızlı buluyor. 13. haftada iş yükü
   uzunluğuna göre incelenecek.
   **Düzeltme (10 Aralık, ölçüldü):** Asıl neden koordinatördü. Sınama işi kâhini beklenen çıktıyı
   ana iş parçacığında, işi göndermeden önce hesaplıyordu; bu sürede dağıtım duruyordu. Mac'te
   (9 headless, FIFO, hatasız, 5 tekrar) kâhin uyarlanabilir koşuların makespan'inin %40'ını aldı.
   Kâhin ayrı iş parçacığına alınınca uyarlanabilir 7,05 s → 5,55 s (−%21), sabit 2'li 6,18 → 6,15 s;
   uyarlanabilir sabit 2'liden %10 hızlı (Mac simülasyonunun tahmini: %10). Bu yüzden yukarıdaki
   uyarlanabilir makespan değerleri bu bedeli içerir; maliyet ve hata değerleri etkilenmez.
   Artık varsayılan ayrı iş parçacığı (`ORACLE_MODE=thread`; ölçüm `experiments/oracle_report.py`).
3. **RQ3: bulut ortamı uygun değil, Mac ortamı uygun.** Bulut: Ölçülen hızlarla kalibre edilen simülatör makespan'i
   %29–135 fazla tahmin etti (maliyeti ise ±%4,2 içinde). Ölçülen hız, 15 sayfanın aynı anda
   çalıştığı en yoğun anın hızıdır; zincir DAG'in sonu gibi seyrek anlarda gerçek hız çok daha
   yüksektir. Sapmanın %15 ölçütüyle sınanması için iki yol var (13. hafta kararı): Mac ve
   telefonla çekirdek başına az worker'lı koşu, ya da simülatöre paylaşılan CPU (processor
   sharing) modeli.
   **Mac:** Mac'te ölçülen hızlar (sha_chain 5002, matmul 929.488 işlem/ms; worker'lar arası
   log-sapma 0,10) ve ölçülen kopya gecikmesiyle (medyan 0,7 ms; varsayılan 20 ms yerine 1 ms;
   `sim/configs/mac-h12.json`) simülatörün makespan sapması ortalama **%13,0**, 12 konfigürasyonun
   8'inde ≤ %15 (en kötü %22,7); maliyet sapması ≤ %3,8. Uyarı: kalibrasyon aynı veriden yapıldı
   (örneklem içi); 13. haftada ayrı bir doğrulama koşusuyla sınanmalı. Gecikme 20 ms bırakılınca
   sapma ortalama %27.
4. **Sınama oranı q colluding hatayı değiştirmiyor.** İtibar ağırlıklı + uyarlanabilir, colluding
   modelde q = 0'dan 0,20'ye hatalı sonuç oranı aynı kalıyor (f = %20'de %7,6–8,0), maliyet %22
   artıyor. Colluder'lar sınamada yakalandığı için tek kopya moduna geçemiyor; hatalar iki
   colluder'ın aynı göreve denk gelmesinden geliyor (Kapsam v3 §9 sınırlılığıyla uyumlu).
5. **BOINC adaptive daha ucuz.** FIFO, hatasız: BOINC adaptive 0,073, bizim uyarlanabilir 0,085,
   sabit 2'li 0,100 USDC. Rastgele modelde ikisi de hatasız. Colluding modelde ikisi benzer
   (f = %30'da %22,1 ve %22,6). RQ1 tartışmasında bu taban da raporlanmalı.
6. **FAILED işler** yalnızca rastgele f ≥ %30'da: ana matriste 37.800 işte 53, f = %40'ta sabit
   2'li ve uyarlanabilir FIFO'da 600 işte 60 ve 53 (kopya sınırı).

## Ek: WfCommons iş akışları (10–11 Aralık)

Beş gerçek bilimsel iş akışı (Montage, Epigenomics, 1000Genome, Cycles, SRA Search; 240 görev;
`experiments/workloads/wfcommons-5`), FIFO, hatasız, sabit 2'li ve uyarlanabilir:

| Küme | Gönüllü | Görev / gönüllü | Koşu | Uyarlanabilirin maliyeti, sabit 2'liye göre |
|---|---|---|---|---|
| `sim/wfc-sim` (FIFO ve itibar ağırlıklı, 3 hata düzeyi) | 50 | 4,8 | 360 | +%10,3 (hatasız, FIFO; 24 Aralık düzeltmesi: önceki +%8,7 değeri 5 tohumluk ön denemedendi) |
| `sim/wfc-sim-w6` | 6 | 40 | 60 | −%23,8 |
| `wfc-bulut-6` (bulut, 6 headless Chromium, kâhin ayrı iş parçacığında) | 6 | 40 | 6 | −%24,7 |

Aynı iş akışlarında sonucu gönüllü başına düşen görev sayısı belirliyor: 50 gönüllüde çoğu gönüllü
≈ 20 doğrulanmış sonuç eşiğine ulaşamıyor, 6 gönüllüde ulaşıyor. Gerçek tarayıcı ile simülatörün
maliyeti %1 içinde. Süre bulutta karşılaştırılamaz (2 çekirdek 6 tarayıcı ve kâhinle paylaşılıyor;
uyarlanabilir 36,7 s, sabit 2'li 29,6 s); Mac'te ölçülmeli. 30 işin hepsi tamamlandı, yanlış kabul yok.

## Yeniden üretmek

```bash
experiments/run_sim_matrix.sh
node experiments/browser.ts --name h12-tarayici --workers 15 --schedulers fifo,fastest,reputation \
  --verifiers fixed2,adaptive --faults none,random:0.2 --reps 1-5
cd sim && python ../experiments/summarize_browser.py ../experiments/data/browser/h12-tarayici
python -m vcsim.sweep --name h12-tarayici-sim --config tarayici-h12 --schedulers fifo,fastest,reputation \
  --verifiers fixed2,adaptive --faults none,random:0.2 --seeds 1-30
node experiments/browser.ts --name wfc-bulut-6 --workers 6 --workload experiments/workloads/wfcommons-5 \
  --schedulers fifo --verifiers fixed2,adaptive --faults none --reps 1-3
python -m vcsim.sweep --name wfc-sim-w6 --config wfcommons-5-w6 --schedulers fifo --verifiers fixed2,adaptive \
  --faults none --seeds 1-30
```
