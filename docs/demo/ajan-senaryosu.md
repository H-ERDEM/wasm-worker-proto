# Ajan demo senaryosu (Hafta 11)

Doğal dildeki bir görevi platformun iş akışına (DAG) çeviren, bütçesini kendisi yöneten ve MCP
üzerinden x402 ile otonom ödeme yapan yapay zekâ ajanının canlı gösterimi. Süre ≈ 5 dakika.
Ara demo rehberinin hazırlığı (Devnet, hotspot, `.env`) aynen geçerlidir.

## Ajanın yapısı

```
görev (doğal dil)
   │
   ▼
planlayıcı ── Claude (ANTHROPIC_API_KEY varsa) ya da kural tabanlı yedek
   │   Claude'un araçları: list_modules, get_example, get_quote (MCP'ye iletilir) ve submit_plan.
   │   submit_plan planı kodda denetler: koordinatörün DAG doğrulaması, modül sınırları,
   │   üst sınırın bütçeye sığması. Sorun varsa nedeni Claude'a döner, Claude düzeltir.
   ▼
bütçe kararı (kod, agent/src/budget.ts) ── üst sınır ≤ min(kalan bütçe, iş başına sınır, görevdeki sınır)
   │   adaptive sığmıyor, fixed2 sığıyorsa fixed2'ye geçer; hiçbiri sığmıyorsa ödemez ve neden söyler
   ▼
MCP submit_workflow → 402 → x402 ödeme yükü (istemci politikası: yalnızca Devnet USDC, en fazla izin verilen tutar)
   → _meta["x402/payment"] ile tekrar → iş → get_result (MCP Tasks) → defter (gerçekleşen, iade)
```

Dil modeli ödeme tutarını belirleyemez: Claude'a `submit_workflow` verilmez, ödeme kararı
`agent.ts`'te, imza sınırı x402 istemci politikasındadır. Üç ayrı katmanda aynı sınır uygulanır.

## Hazırlık (Mac)

```bash
# 1. Koordinatör (ödeme açık, worker ödemeleri açık)
PAYMENTS=1 PAYOUTS=1 HOST=0.0.0.0 npm run coordinator
# 2. Gönüllüler: Chrome + Firefox + Safari sekmeleri (ayrı pencereler) ya da headless:
node experiments/volunteers.ts --n 4
# 3. Claude planlayıcısı için (isteğe bağlı): agent/.env içine ANTHROPIC_API_KEY=...
#    Anahtar yoksa ajan kural tabanlı planlayıcıyla çalışır.
```

Panel (`http://127.0.0.1:8787/panel`) açık dursun: ajanın işi "MCP ajanı" rozetiyle görünür.

## Akış

1. **Kuru koşu: plan ve teklif, ödeme yok.**
   ```bash
   npm run agent -- --dry-run "Üç tane 128x96 görüntüyü 2 geçişle bulanıklaştır, ardından her birinin özetini 500 tur al ve hepsini tek bir hash'te birleştir"
   ```
   Göster: 7 görevlik plan, 3 katman, gerekçe, üst sınır, karar satırı.

2. **Bütçe reddi.** Ajan küçük bütçeyle ödemeyi reddeder ve kaç göreve inmesi gerektiğini söyler.
   ```bash
   npm run agent -- --budget 0.03 "10 bağımsız 64x64 matris çarpımı yap"
   ```

3. **Otonom ödemeli iş.**
   ```bash
   npm run agent -- --budget 0.5 "64x48 bir görüntüyü 3 kez bulanıklaştır, sonra sonucu 1000 kez hashle"
   ```
   Göster: 402 → ödeme imzası → iş (panelde "MCP ajanı"), kabul edilen görevler, defter
   (ödenen, gerçekleşen, iade), Explorer bağlantısı. `agent/.defter.json`'da kalan bütçe.

4. **Serbest metin (Claude).** API anahtarıyla, kalıp dışı bir cümle:
   ```bash
   npm run agent -- "Birkaç farklı boyutta matris çarpımı yap, sonuçlarını tek bir özette topla; çok pahalı olmasın"
   ```
   Göster: Claude'un araç çağrıları (`[claude] …` satırları), `submit_plan` geri bildirimi, jeton kullanımı.
   Yapılamayacak bir görevde ("şu web sitesini indir") Claude plan önermez, ajan ödeme yapmaz.

## Yedek planlar

| Sorun | Çözüm |
|---|---|
| Claude API'ye ulaşılamıyor | Ajan kural tabanlı planlayıcıya kendiliğinden geçer (`[planlayıcı]` satırı) |
| Devnet'e ulaşılamıyor | Hotspot; olmazsa koordinatörü `PAYMENTS` olmadan başlatıp ödemesiz akışı göster |
| Gönüllü yok, iş bekliyor | `node experiments/volunteers.ts --n 4` |
| Bütçe defteri doldu | `--ledger /tmp/yeni-defter.json` ya da `agent/.defter.json`'u sil |
