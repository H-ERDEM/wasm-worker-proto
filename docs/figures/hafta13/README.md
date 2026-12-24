# Hafta 13: Sonuç grafikleri ve istatistik

24 Aralık 2026. Simülasyon verisi Hafta 12'den (`experiments/results/hafta12/sim`), gerçek tarayıcı verisi
24 Aralık Mac koşusundan (`experiments/results/hafta13/mac`).

| Dosya | İçerik |
|---|---|
| `ana/` | Ana matris (1890 koşu): maliyet, makespan, hatalı sonuç oranı; her zamanlayıcı ayrı satır |
| `tabanlar/` | FIFO: sabit 2'li, uyarlanabilir, BOINC adaptive, accept_first |
| `rq1_fark.png` | Uyarlanabilirin sabit 2'liye göre maliyet farkı ve %30 hipotezi |
| `rq2_q.png` | Sınama oranı q'nun hataya ve maliyete etkisi (colluding) |
| `istatistik.md`, `.csv` | Eşleştirilmiş Wilcoxon + Holm: planlı 190 karşılaştırma (7 aile), keşifsel 75 (3 aile) |
| `tek_kopya.md` | Tek kopyayla kabul oranı ve güven eşiğini geçen worker'lar |
| `mac/rq3.*` | Gerçek tarayıcı ile simülatör karşılaştırması; tarayıcıda strateji farkları |
| `mac/hiz_eszamanlilik.md` | Görev hızının aynı anda çalışan kopya sayısına bağlılığı |

## Bulgular

1. **RQ1: %30 hipotezi tutmadı.** Uyarlanabilir strateji hatasız ve rastgele modelde sabit 2'liden %10,5–17,5 ucuz
   (12 karşılaştırmanın hepsi p < 0,001), hiç yanlış sonuç kabul etmeden. En geniş güven aralığının alt ucu bile −%18.
2. **Colluding modelde kazanç kayboluyor.** f = %10'da %9–11 ucuz, f = %20'de anlamlı fark yok, f = %30'da %5–7
   **pahalı** (p < 0,001).
3. **RQ2: uyarlanabilir strateji colluding'e karşı koruma sağlamıyor.** Sabit 2'liye göre hatalı sonuç oranı farkı
   hiçbir düzeyde Holm sonrası anlamlı değil. Sınama oranını artırmak hatayı düşürmüyor (9 testin hiçbiri anlamlı
   değil), maliyeti q = 0,20'de %22–24 artırıyor.
4. **BOINC adaptive daha ucuz.** Uyarlanabilir strateji her düzeyde BOINC adaptive'den %14–22 pahalı; hata oranları yakın.
5. **RQ3, zamanlama.** İtibar ağırlıklı ve en hızlı öncelikli atama FIFO'dan her düzeyde hızlı (%19–46). İtibar
   ağırlıklının en hızlı öncelikliye üstünlüğü hatalı worker oranıyla büyüyor; hatasızda fark yok.
6. **RQ3, simülatör geçerliliği: ≤ %15 ölçütü ortalamada tutmadı.** Hafta 12 kalibrasyonu değiştirilmeden, ayrı 60
   koşuda sapma ortalama %16,0, en çok %30,1; 12 konfigürasyonun 7'si ≤ %15. Simülatör hepsinde süreyi fazla tahmin
   ediyor, strateji sıralamasını ise doğru veriyor. Maliyet sapması ≤ %2,4.
7. **Sapmanın olası nedeni.** Aynı worker, en çok 3 kopya çalışırken sha_chain'i 1,5, matmul'u 1,6 kat hızlı koşuyor; simülatör hızı
   yükten bağımsız sayıyor. Kalibrasyon hızları iki hafta arasında %2'den az değişti.
8. **Colluder'lar q = 0'da bile güven eşiğini geçmiyor;** yanlış kabullerin hepsi iki kopyalı görevlerden geliyor. Colluding
   dürüst worker'ların itibarını düşürüyor: FIFO'da güvenilen dürüst worker %77'den %32'ye (f = %30) iniyor.
9. **Duyarlılık (s = 0,5; f = %40).** Ana sonuçlar büyük ölçüde korunuyor; ayrıntı `istatistik.md`, keşifsel aileler.
10. **Hafta 12'nin "tarayıcıda uyarlanabilir yavaş" bulgusu geçersiz.** Kâhin ayrı iş parçacığındayken uyarlanabilir
   strateji Mac'te hatasızda %8,5, f = %20'de %12,4 hızlı; maliyeti %18,0 ve %12,6 düşük.

**Uyarılar.** 12. haftanın %13,0 sapması kalibrasyonla aynı veriden ve eski kâhinle hesaplanmıştı; geçerli değer
%16,0'dır. Gerçek koşularda f = %20 düzeyi 9 worker'da tam 2 hatalı sayfadır; simülatörde hatalı sayısı koşuya göre
0–5 arasında değişir. Yalnızca 2 hatalı worker'lı simülasyonlar alınırsa da ortalama sapma %15,8'dir. Tarayıcı
koşularında tekrar numarası yalnızca hatalı sayfa seçimini ortaklar.

## Yeniden üretmek

```bash
cd sim
S=../experiments/results/hafta12/sim; O=../docs/figures/hafta13
python -m vcsim.figures $S/h12-ana --out $O/ana
python -m vcsim.figures $S/h12-ana $S/h12-tabanlar --schedulers fifo \
  --verifiers fixed2,adaptive,boinc_adaptive,accept_first --out $O/tabanlar
python -m vcsim.stats $S --out $O
python ../experiments/single_copy_report.py --out $O
python ../experiments/rq3_report.py --real ../experiments/results/hafta13/mac --sim $S/h12-mac-sim --out $O/mac
# Ham veri gerekir (experiments/data, depo dışında):
python ../experiments/concurrency_report.py ../experiments/data/browser/h13-mac --out $O/mac
```

Gerçek koşu (Mac; Chrome, Firefox ve Safari'de `volunteer.html?autostart=1&cpu=high` açık):

```bash
caffeinate -dims npm run exp:browser -- --name h13-mac --workers 6 --external 3 --port 8787 \
  --schedulers fifo,fastest,reputation --verifiers fixed2,adaptive --faults none,random:0.2 --reps 1-5 --resume
```
