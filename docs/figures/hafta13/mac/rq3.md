# Gerçek tarayıcı ve simülatör

60 gerçek koşu, 12 konfigürasyon. Makespan sapması ortalama 16,0%, en büyük 30,1%; 7/12 konfigürasyon ≤ %15. Maliyet sapması en çok 2,4%. Yanlış kabul: 0; FAILED iş: 0.

| Zamanlama | Doğrulama | Hata | Koşu | Gerçek makespan (s) | Simülatör (s) | Sapma | Gerçek maliyet | Simülatör | Sapma |
|---|---|---|---|---|---|---|---|---|---|
| fastest | adaptive | none 0% | 5 | 5,59 | 6,17 | +10,3% | 0,0828 | 0,0813 | -1,8% |
| fastest | adaptive | random 20% | 5 | 6,88 | 8,95 | +30,1% | 0,0869 | 0,0886 | +1,9% |
| fastest | fixed2 | none 0% | 5 | 5,99 | 6,88 | +14,7% | 0,1000 | 0,1000 | +0,0% |
| fastest | fixed2 | random 20% | 5 | 8,42 | 9,02 | +7,1% | 0,1000 | 0,1000 | +0,0% |
| fifo | adaptive | none 0% | 5 | 5,41 | 6,29 | +16,1% | 0,0816 | 0,0814 | -0,3% |
| fifo | adaptive | random 20% | 5 | 7,36 | 9,40 | +27,7% | 0,0908 | 0,0886 | -2,4% |
| fifo | fixed2 | none 0% | 5 | 6,15 | 7,01 | +14,1% | 0,1000 | 0,1000 | +0,0% |
| fifo | fixed2 | random 20% | 5 | 8,43 | 10,25 | +21,6% | 0,1000 | 0,1000 | +0,0% |
| reputation | adaptive | none 0% | 5 | 5,57 | 6,17 | +10,7% | 0,0817 | 0,0813 | -0,5% |
| reputation | adaptive | random 20% | 5 | 6,84 | 7,61 | +11,2% | 0,0845 | 0,0857 | +1,4% |
| reputation | fixed2 | none 0% | 5 | 5,98 | 6,88 | +15,0% | 0,1000 | 0,1000 | +0,0% |
| reputation | fixed2 | random 20% | 5 | 7,22 | 8,21 | +13,6% | 0,1000 | 0,1000 | +0,0% |

## Tarayıcıda uyarlanabilir ile sabit 2'li

| Metrik | Hata | Çift | Uyarlanabilir | Sabit 2'li | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|
| Maliyet (USDC) | none 0% | 15 | 0,0820 | 0,1000 | -18,0% [-18,6%, -17,3%] | -1,00 | 0,001 |
| Makespan (s) | none 0% | 15 | 5,53 | 6,04 | -8,5% [-10,3%, -6,9%] | -1,00 | < 0,001 |
| Maliyet (USDC) | random 20% | 15 | 0,0874 | 0,1000 | -12,6% [-14,7%, -10,1%] | -0,98 | < 0,001 |
| Makespan (s) | random 20% | 15 | 7,02 | 8,02 | -12,4% [-18,8%, -5,7%] | -0,83 | 0,003 |
