# Eşleştirilmiş karşılaştırmalar (Wilcoxon + Holm)

`python -m vcsim.stats` ile üretildi. Fark = A / B − 1 (ortalamalar); köşeli parantez %95 eşleştirilmiş bootstrap aralığı. r: eşleştirilmiş sıra-çift serili korelasyon. — : bütün farklar sıfır, test tanımsız.

## RQ1: uyarlanabilir ile sabit 2'li ve 3'lü, maliyet

Ailede 42 test; düzeltmeden sonra 39 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| adaptive | fixed2 | fastest | collude | 10% | 1 | 0,0907 | 0,1000 | -9,3% [-11,0%, -7,5%] | -0,98 | < 0,001 |
| adaptive | fixed2 | fastest | collude | 20% | 1 | 0,1016 | 0,1000 | +1,6% [-0,8%, +4,0%] | +0,29 | 0,476 |
| adaptive | fixed2 | fastest | collude | 30% | 1 | 0,1066 | 0,1000 | +6,6% [+5,1%, +7,7%] | +0,91 | < 0,001 |
| adaptive | fixed2 | fastest | none | 0% | 1 | 0,0840 | 0,1000 | -16,0% [-16,3%, -15,7%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fastest | random | 10% | 1 | 0,0853 | 0,1000 | -14,7% [-15,3%, -14,1%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fastest | random | 20% | 1 | 0,0869 | 0,1000 | -13,1% [-14,0%, -12,2%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fastest | random | 30% | 1 | 0,0900 | 0,1005 | -10,5% [-12,4%, -8,0%] | -0,87 | < 0,001 |
| adaptive | fixed2 | fifo | collude | 10% | 1 | 0,0912 | 0,1000 | -8,8% [-10,3%, -7,2%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fifo | collude | 20% | 1 | 0,1014 | 0,1000 | +1,4% [-0,5%, +3,3%] | +0,29 | 0,476 |
| adaptive | fixed2 | fifo | collude | 30% | 1 | 0,1062 | 0,1000 | +6,2% [+4,7%, +7,5%] | +0,94 | < 0,001 |
| adaptive | fixed2 | fifo | none | 0% | 1 | 0,0853 | 0,1000 | -14,7% [-15,0%, -14,4%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fifo | random | 10% | 1 | 0,0861 | 0,1000 | -13,9% [-14,5%, -13,3%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fifo | random | 20% | 1 | 0,0878 | 0,1000 | -12,2% [-13,2%, -11,2%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fifo | random | 30% | 1 | 0,0895 | 0,1010 | -11,4% [-12,6%, -10,2%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | collude | 10% | 1 | 0,0887 | 0,1000 | -11,3% [-12,6%, -9,9%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | collude | 20% | 1 | 0,0989 | 0,1000 | -1,1% [-3,8%, +1,4%] | -0,11 | 0,586 |
| adaptive | fixed2 | reputation | collude | 30% | 1 | 0,1051 | 0,1000 | +5,1% [+3,5%, +6,5%] | +0,84 | < 0,001 |
| adaptive | fixed2 | reputation | none | 0% | 1 | 0,0841 | 0,1000 | -15,9% [-16,2%, -15,6%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 10% | 1 | 0,0833 | 0,1000 | -16,7% [-17,0%, -16,4%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 20% | 1 | 0,0829 | 0,1000 | -17,1% [-17,4%, -16,7%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 30% | 1 | 0,0828 | 0,1004 | -17,5% [-18,0%, -17,0%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | collude | 10% | 1 | 0,0907 | 0,1358 | -33,2% [-35,2%, -31,1%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | collude | 20% | 1 | 0,1016 | 0,1246 | -18,4% [-21,8%, -15,0%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | collude | 30% | 1 | 0,1066 | 0,1180 | -9,7% [-12,2%, -7,4%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | none | 0% | 1 | 0,0840 | 0,1500 | -44,0% [-44,2%, -43,8%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | random | 10% | 1 | 0,0853 | 0,1363 | -37,4% [-38,6%, -36,2%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | random | 20% | 1 | 0,0869 | 0,1245 | -30,2% [-32,1%, -28,2%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | random | 30% | 1 | 0,0900 | 0,1173 | -23,3% [-25,7%, -20,6%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fifo | collude | 10% | 1 | 0,0912 | 0,1361 | -33,0% [-34,8%, -31,0%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fifo | collude | 20% | 1 | 0,1014 | 0,1248 | -18,7% [-21,5%, -15,9%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fifo | collude | 30% | 1 | 0,1062 | 0,1177 | -9,8% [-12,2%, -7,6%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fifo | none | 0% | 1 | 0,0853 | 0,1500 | -43,1% [-43,4%, -42,9%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fifo | random | 10% | 1 | 0,0861 | 0,1361 | -36,7% [-37,9%, -35,6%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fifo | random | 20% | 1 | 0,0878 | 0,1244 | -29,4% [-31,2%, -27,6%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fifo | random | 30% | 1 | 0,0895 | 0,1171 | -23,6% [-25,5%, -21,7%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | collude | 10% | 1 | 0,0887 | 0,1401 | -36,7% [-38,1%, -35,2%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | collude | 20% | 1 | 0,0989 | 0,1318 | -25,0% [-27,8%, -22,2%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | collude | 30% | 1 | 0,1051 | 0,1251 | -16,0% [-18,3%, -13,8%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | none | 0% | 1 | 0,0841 | 0,1500 | -43,9% [-44,1%, -43,7%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | random | 10% | 1 | 0,0833 | 0,1402 | -40,6% [-41,1%, -40,0%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | random | 20% | 1 | 0,0829 | 0,1321 | -37,2% [-38,0%, -36,5%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | random | 30% | 1 | 0,0828 | 0,1274 | -35,0% [-35,9%, -34,1%] | -1,00 | < 0,001 |

## Uyarlanabilir ile sabit 2'li ve 3'lü, makespan

Ailede 42 test; düzeltmeden sonra 33 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| adaptive | fixed2 | fastest | collude | 10% | 1 | 14,84 | 15,98 | -7,2% [-10,8%, -3,1%] | -0,63 | 0,022 |
| adaptive | fixed2 | fastest | collude | 20% | 1 | 17,58 | 17,84 | -1,5% [-6,0%, +3,0%] | -0,08 | 1,000 |
| adaptive | fixed2 | fastest | collude | 30% | 1 | 18,81 | 18,44 | +2,0% [-1,3%, +5,4%] | +0,17 | 1,000 |
| adaptive | fixed2 | fastest | none | 0% | 1 | 12,24 | 14,08 | -13,1% [-15,1%, -11,0%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fastest | random | 10% | 1 | 13,91 | 16,63 | -16,3% [-19,8%, -12,5%] | -0,93 | < 0,001 |
| adaptive | fixed2 | fastest | random | 20% | 1 | 17,39 | 19,89 | -12,6% [-17,1%, -8,0%] | -0,82 | < 0,001 |
| adaptive | fixed2 | fastest | random | 30% | 1 | 20,09 | 23,84 | -15,8% [-21,8%, -9,6%] | -0,79 | < 0,001 |
| adaptive | fixed2 | fifo | collude | 10% | 1 | 18,57 | 20,76 | -10,6% [-14,7%, -6,3%] | -0,78 | < 0,001 |
| adaptive | fixed2 | fifo | collude | 20% | 1 | 21,64 | 22,81 | -5,1% [-8,1%, -2,2%] | -0,60 | 0,038 |
| adaptive | fixed2 | fifo | collude | 30% | 1 | 23,56 | 23,90 | -1,4% [-5,4%, +2,0%] | +0,03 | 1,000 |
| adaptive | fixed2 | fifo | none | 0% | 1 | 16,62 | 19,51 | -14,8% [-18,2%, -11,2%] | -0,96 | < 0,001 |
| adaptive | fixed2 | fifo | random | 10% | 1 | 18,23 | 21,21 | -14,0% [-18,3%, -9,4%] | -0,86 | < 0,001 |
| adaptive | fixed2 | fifo | random | 20% | 1 | 22,30 | 26,45 | -15,7% [-19,4%, -11,5%] | -0,89 | < 0,001 |
| adaptive | fixed2 | fifo | random | 30% | 1 | 25,88 | 31,45 | -17,7% [-21,7%, -13,6%] | -0,92 | < 0,001 |
| adaptive | fixed2 | reputation | collude | 10% | 1 | 13,13 | 14,87 | -11,7% [-14,3%, -9,0%] | -0,95 | < 0,001 |
| adaptive | fixed2 | reputation | collude | 20% | 1 | 15,13 | 15,44 | -2,0% [-4,5%, +0,4%] | -0,28 | 1,000 |
| adaptive | fixed2 | reputation | collude | 30% | 1 | 17,00 | 16,62 | +2,2% [-1,2%, +6,0%] | +0,20 | 1,000 |
| adaptive | fixed2 | reputation | none | 0% | 1 | 12,32 | 14,08 | -12,5% [-15,0%, -10,0%] | -0,98 | < 0,001 |
| adaptive | fixed2 | reputation | random | 10% | 1 | 12,76 | 14,93 | -14,5% [-17,2%, -12,0%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 20% | 1 | 13,77 | 16,16 | -14,8% [-16,5%, -13,1%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 30% | 1 | 14,57 | 17,06 | -14,6% [-17,1%, -12,0%] | -0,98 | < 0,001 |
| adaptive | fixed3 | fastest | collude | 10% | 1 | 14,84 | 18,18 | -18,4% [-21,6%, -14,9%] | -0,97 | < 0,001 |
| adaptive | fixed3 | fastest | collude | 20% | 1 | 17,58 | 18,18 | -3,3% [-8,1%, +1,6%] | -0,19 | 1,000 |
| adaptive | fixed3 | fastest | collude | 30% | 1 | 18,81 | 18,18 | +3,5% [-0,7%, +7,4%] | +0,40 | 0,439 |
| adaptive | fixed3 | fastest | none | 0% | 1 | 12,24 | 18,18 | -32,7% [-34,2%, -30,9%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | random | 10% | 1 | 13,91 | 18,46 | -24,6% [-27,4%, -21,8%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fastest | random | 20% | 1 | 17,39 | 20,02 | -13,1% [-18,2%, -8,0%] | -0,78 | < 0,001 |
| adaptive | fixed3 | fastest | random | 30% | 1 | 20,09 | 22,51 | -10,8% [-16,3%, -4,7%] | -0,65 | 0,017 |
| adaptive | fixed3 | fifo | collude | 10% | 1 | 18,57 | 23,57 | -21,2% [-25,5%, -16,8%] | -0,98 | < 0,001 |
| adaptive | fixed3 | fifo | collude | 20% | 1 | 21,64 | 23,57 | -8,2% [-12,7%, -3,7%] | -0,60 | 0,038 |
| adaptive | fixed3 | fifo | collude | 30% | 1 | 23,56 | 23,57 | -0,1% [-5,0%, +4,8%] | +0,08 | 1,000 |
| adaptive | fixed3 | fifo | none | 0% | 1 | 16,62 | 23,57 | -29,5% [-32,5%, -26,4%] | -1,00 | < 0,001 |
| adaptive | fixed3 | fifo | random | 10% | 1 | 18,23 | 23,77 | -23,3% [-28,2%, -17,8%] | -0,94 | < 0,001 |
| adaptive | fixed3 | fifo | random | 20% | 1 | 22,30 | 25,74 | -13,3% [-18,9%, -8,0%] | -0,80 | < 0,001 |
| adaptive | fixed3 | fifo | random | 30% | 1 | 25,88 | 28,05 | -7,7% [-14,2%, -1,0%] | -0,49 | 0,167 |
| adaptive | fixed3 | reputation | collude | 10% | 1 | 13,13 | 18,41 | -28,7% [-30,7%, -26,6%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | collude | 20% | 1 | 15,13 | 18,59 | -18,6% [-21,5%, -15,6%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | collude | 30% | 1 | 17,00 | 18,75 | -9,4% [-12,3%, -6,2%] | -0,83 | < 0,001 |
| adaptive | fixed3 | reputation | none | 0% | 1 | 12,32 | 18,10 | -31,9% [-33,9%, -29,9%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | random | 10% | 1 | 12,76 | 18,33 | -30,4% [-32,1%, -28,7%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | random | 20% | 1 | 13,77 | 19,31 | -28,7% [-30,7%, -26,7%] | -1,00 | < 0,001 |
| adaptive | fixed3 | reputation | random | 30% | 1 | 14,57 | 19,70 | -26,0% [-27,9%, -24,2%] | -1,00 | < 0,001 |

## RQ2: uyarlanabilir ile sabit 2'li ve 3'lü, hatalı sonuç oranı (colluding)

Ailede 18 test; düzeltmeden sonra 2 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| adaptive | fixed2 | fastest | collude | 10% | 1 | 0,0233 | 0,0295 | -21,2% [-32,9%, -7,6%] | -0,55 | 0,139 |
| adaptive | fixed2 | fastest | collude | 20% | 1 | 0,1155 | 0,1237 | -6,6% [-13,3%, -0,1%] | -0,46 | 0,243 |
| adaptive | fixed2 | fastest | collude | 30% | 1 | 0,2250 | 0,2331 | -3,4% [-11,2%, +4,6%] | -0,13 | 1,000 |
| adaptive | fixed2 | fifo | collude | 10% | 1 | 0,0226 | 0,0263 | -14,1% [-22,8%, -4,4%] | -0,58 | 0,098 |
| adaptive | fixed2 | fifo | collude | 20% | 1 | 0,1185 | 0,1238 | -4,3% [-8,7%, -0,1%] | -0,41 | 0,361 |
| adaptive | fixed2 | fifo | collude | 30% | 1 | 0,2263 | 0,2359 | -4,1% [-6,5%, -1,7%] | -0,62 | 0,058 |
| adaptive | fixed2 | reputation | collude | 10% | 1 | 0,0172 | 0,0206 | -16,2% [-25,7%, -5,8%] | -0,54 | 0,139 |
| adaptive | fixed2 | reputation | collude | 20% | 1 | 0,0783 | 0,0818 | -4,2% [-9,2%, +0,3%] | -0,39 | 0,414 |
| adaptive | fixed2 | reputation | collude | 30% | 1 | 0,1575 | 0,1676 | -6,0% [-10,6%, -1,9%] | -0,53 | 0,139 |
| adaptive | fixed3 | fastest | collude | 10% | 1 | 0,0233 | 0,0301 | -22,8% [-33,0%, -10,1%] | -0,61 | 0,058 |
| adaptive | fixed3 | fastest | collude | 20% | 1 | 0,1155 | 0,1271 | -9,1% [-16,0%, -1,7%] | -0,42 | 0,358 |
| adaptive | fixed3 | fastest | collude | 30% | 1 | 0,2250 | 0,2394 | -6,0% [-11,1%, -0,5%] | -0,34 | 0,515 |
| adaptive | fixed3 | fifo | collude | 10% | 1 | 0,0226 | 0,0244 | -7,6% [-16,4%, +2,1%] | -0,37 | 0,515 |
| adaptive | fixed3 | fifo | collude | 20% | 1 | 0,1185 | 0,1190 | -0,4% [-6,1%, +4,9%] | -0,04 | 1,000 |
| adaptive | fixed3 | fifo | collude | 30% | 1 | 0,2263 | 0,2254 | +0,4% [-3,3%, +4,2%] | -0,01 | 1,000 |
| adaptive | fixed3 | reputation | collude | 10% | 1 | 0,0172 | 0,0197 | -12,7% [-21,5%, -1,5%] | -0,53 | 0,161 |
| adaptive | fixed3 | reputation | collude | 20% | 1 | 0,0783 | 0,0860 | -8,9% [-13,6%, -4,4%] | -0,65 | 0,032 |
| adaptive | fixed3 | reputation | collude | 30% | 1 | 0,1575 | 0,1720 | -8,4% [-11,8%, -4,9%] | -0,71 | 0,013 |

## RQ2 ablasyonu: q > 0 ile q = 0, hatalı sonuç oranı

Ailede 9 test; düzeltmeden sonra 0 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| q=0,05 | q=0 | reputation | collude | 10% | 1 | 0,0164 | 0,0157 | +4,7% [-5,8%, +19,0%] | +0,13 | 1,000 |
| q=0,05 | q=0 | reputation | collude | 20% | 1 | 0,0755 | 0,0768 | -1,6% [-7,4%, +4,0%] | -0,12 | 1,000 |
| q=0,05 | q=0 | reputation | collude | 30% | 1 | 0,1633 | 0,1603 | +1,9% [-3,2%, +7,4%] | +0,14 | 1,000 |
| q=0,1 | q=0 | reputation | collude | 10% | 1 | 0,0172 | 0,0157 | +9,8% [-3,6%, +26,0%] | +0,18 | 1,000 |
| q=0,1 | q=0 | reputation | collude | 20% | 1 | 0,0783 | 0,0768 | +2,0% [-2,7%, +7,1%] | +0,11 | 1,000 |
| q=0,1 | q=0 | reputation | collude | 30% | 1 | 0,1575 | 0,1603 | -1,7% [-6,6%, +3,5%] | -0,08 | 1,000 |
| q=0,2 | q=0 | reputation | collude | 10% | 1 | 0,0183 | 0,0157 | +16,6% [+4,7%, +32,2%] | +0,54 | 0,122 |
| q=0,2 | q=0 | reputation | collude | 20% | 1 | 0,0802 | 0,0768 | +4,4% [-0,6%, +9,7%] | +0,36 | 0,748 |
| q=0,2 | q=0 | reputation | collude | 30% | 1 | 0,1606 | 0,1603 | +0,2% [-5,1%, +5,7%] | +0,23 | 1,000 |

## RQ2 ablasyonu: q > 0 ile q = 0, maliyet

Ailede 9 test; düzeltmeden sonra 9 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| q=0,05 | q=0 | reputation | collude | 10% | 1 | 0,0846 | 0,0806 | +4,9% [+3,2%, +6,6%] | +0,83 | < 0,001 |
| q=0,05 | q=0 | reputation | collude | 20% | 1 | 0,0946 | 0,0910 | +4,0% [+2,5%, +5,5%] | +0,81 | < 0,001 |
| q=0,05 | q=0 | reputation | collude | 30% | 1 | 0,1004 | 0,0962 | +4,4% [+3,1%, +5,5%] | +0,90 | < 0,001 |
| q=0,1 | q=0 | reputation | collude | 10% | 1 | 0,0887 | 0,0806 | +10,0% [+8,7%, +11,4%] | +1,00 | < 0,001 |
| q=0,1 | q=0 | reputation | collude | 20% | 1 | 0,0989 | 0,0910 | +8,7% [+7,1%, +10,4%] | +1,00 | < 0,001 |
| q=0,1 | q=0 | reputation | collude | 30% | 1 | 0,1051 | 0,0962 | +9,3% [+8,4%, +10,2%] | +1,00 | < 0,001 |
| q=0,2 | q=0 | reputation | collude | 10% | 1 | 0,0999 | 0,0806 | +24,0% [+22,3%, +25,8%] | +1,00 | < 0,001 |
| q=0,2 | q=0 | reputation | collude | 20% | 1 | 0,1113 | 0,0910 | +22,4% [+20,8%, +24,0%] | +1,00 | < 0,001 |
| q=0,2 | q=0 | reputation | collude | 30% | 1 | 0,1171 | 0,0962 | +21,7% [+20,3%, +23,3%] | +1,00 | < 0,001 |

## RQ3: zamanlayıcılar arası, makespan

Ailede 63 test; düzeltmeden sonra 56 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| fastest | fifo | adaptive | collude | 10% | 1 | 14,84 | 18,57 | -20,1% [-25,1%, -14,6%] | -0,89 | < 0,001 |
| fastest | fifo | adaptive | collude | 20% | 1 | 17,58 | 21,64 | -18,8% [-23,1%, -14,3%] | -0,95 | < 0,001 |
| fastest | fifo | adaptive | collude | 30% | 1 | 18,81 | 23,56 | -20,2% [-23,2%, -17,2%] | -1,00 | < 0,001 |
| fastest | fifo | adaptive | none | 0% | 1 | 12,24 | 16,62 | -26,4% [-30,0%, -22,6%] | -1,00 | < 0,001 |
| fastest | fifo | adaptive | random | 10% | 1 | 13,91 | 18,23 | -23,7% [-28,5%, -18,4%] | -0,96 | < 0,001 |
| fastest | fifo | adaptive | random | 20% | 1 | 17,39 | 22,30 | -22,0% [-30,9%, -12,0%] | -0,68 | 0,006 |
| fastest | fifo | adaptive | random | 30% | 1 | 20,09 | 25,88 | -22,4% [-30,8%, -13,0%] | -0,74 | 0,002 |
| fastest | fifo | fixed2 | collude | 10% | 1 | 15,98 | 20,76 | -23,0% [-26,5%, -19,3%] | -0,99 | < 0,001 |
| fastest | fifo | fixed2 | collude | 20% | 1 | 17,84 | 22,81 | -21,8% [-25,3%, -17,9%] | -0,97 | < 0,001 |
| fastest | fifo | fixed2 | collude | 30% | 1 | 18,44 | 23,90 | -22,8% [-26,9%, -18,6%] | -0,98 | < 0,001 |
| fastest | fifo | fixed2 | none | 0% | 1 | 14,08 | 19,51 | -27,8% [-31,4%, -24,0%] | -1,00 | < 0,001 |
| fastest | fifo | fixed2 | random | 10% | 1 | 16,63 | 21,21 | -21,6% [-26,8%, -16,1%] | -0,94 | < 0,001 |
| fastest | fifo | fixed2 | random | 20% | 1 | 19,89 | 26,45 | -24,8% [-31,1%, -17,9%] | -0,91 | < 0,001 |
| fastest | fifo | fixed2 | random | 30% | 1 | 23,84 | 31,45 | -24,2% [-32,3%, -15,6%] | -0,85 | < 0,001 |
| fastest | fifo | fixed3 | collude | 10% | 1 | 18,18 | 23,57 | -22,9% [-26,8%, -18,9%] | -1,00 | < 0,001 |
| fastest | fifo | fixed3 | collude | 20% | 1 | 18,18 | 23,57 | -22,9% [-26,8%, -18,9%] | -1,00 | < 0,001 |
| fastest | fifo | fixed3 | collude | 30% | 1 | 18,18 | 23,57 | -22,9% [-26,8%, -18,9%] | -1,00 | < 0,001 |
| fastest | fifo | fixed3 | none | 0% | 1 | 18,18 | 23,57 | -22,9% [-26,8%, -18,9%] | -1,00 | < 0,001 |
| fastest | fifo | fixed3 | random | 10% | 1 | 18,46 | 23,77 | -22,3% [-26,5%, -18,3%] | -1,00 | < 0,001 |
| fastest | fifo | fixed3 | random | 20% | 1 | 20,02 | 25,74 | -22,2% [-27,4%, -16,6%] | -0,99 | < 0,001 |
| fastest | fifo | fixed3 | random | 30% | 1 | 22,51 | 28,05 | -19,7% [-25,4%, -13,6%] | -0,86 | < 0,001 |
| reputation | fifo | adaptive | collude | 10% | 1 | 13,13 | 18,57 | -29,3% [-33,3%, -25,0%] | -1,00 | < 0,001 |
| reputation | fifo | adaptive | collude | 20% | 1 | 15,13 | 21,64 | -30,1% [-33,4%, -26,6%] | -1,00 | < 0,001 |
| reputation | fifo | adaptive | collude | 30% | 1 | 17,00 | 23,56 | -27,8% [-30,7%, -24,7%] | -1,00 | < 0,001 |
| reputation | fifo | adaptive | none | 0% | 1 | 12,32 | 16,62 | -25,9% [-30,2%, -21,4%] | -1,00 | < 0,001 |
| reputation | fifo | adaptive | random | 10% | 1 | 12,76 | 18,23 | -30,0% [-34,0%, -26,1%] | -1,00 | < 0,001 |
| reputation | fifo | adaptive | random | 20% | 1 | 13,77 | 22,30 | -38,3% [-43,9%, -32,2%] | -1,00 | < 0,001 |
| reputation | fifo | adaptive | random | 30% | 1 | 14,57 | 25,88 | -43,7% [-49,4%, -37,6%] | -1,00 | < 0,001 |
| reputation | fifo | fixed2 | collude | 10% | 1 | 14,87 | 20,76 | -28,4% [-31,6%, -25,0%] | -1,00 | < 0,001 |
| reputation | fifo | fixed2 | collude | 20% | 1 | 15,44 | 22,81 | -32,3% [-35,1%, -29,1%] | -1,00 | < 0,001 |
| reputation | fifo | fixed2 | collude | 30% | 1 | 16,62 | 23,90 | -30,5% [-34,0%, -27,0%] | -1,00 | < 0,001 |
| reputation | fifo | fixed2 | none | 0% | 1 | 14,08 | 19,51 | -27,8% [-31,5%, -23,9%] | -1,00 | < 0,001 |
| reputation | fifo | fixed2 | random | 10% | 1 | 14,93 | 21,21 | -29,6% [-33,1%, -25,8%] | -1,00 | < 0,001 |
| reputation | fifo | fixed2 | random | 20% | 1 | 16,16 | 26,45 | -38,9% [-43,6%, -33,9%] | -1,00 | < 0,001 |
| reputation | fifo | fixed2 | random | 30% | 1 | 17,06 | 31,45 | -45,7% [-50,6%, -40,6%] | -1,00 | < 0,001 |
| reputation | fifo | fixed3 | collude | 10% | 1 | 18,41 | 23,57 | -21,9% [-26,1%, -17,7%] | -1,00 | < 0,001 |
| reputation | fifo | fixed3 | collude | 20% | 1 | 18,59 | 23,57 | -21,1% [-25,3%, -16,9%] | -1,00 | < 0,001 |
| reputation | fifo | fixed3 | collude | 30% | 1 | 18,75 | 23,57 | -20,5% [-24,4%, -16,4%] | -1,00 | < 0,001 |
| reputation | fifo | fixed3 | none | 0% | 1 | 18,10 | 23,57 | -23,2% [-27,1%, -19,1%] | -1,00 | < 0,001 |
| reputation | fifo | fixed3 | random | 10% | 1 | 18,33 | 23,77 | -22,9% [-27,0%, -18,8%] | -1,00 | < 0,001 |
| reputation | fifo | fixed3 | random | 20% | 1 | 19,31 | 25,74 | -25,0% [-29,7%, -20,0%] | -1,00 | < 0,001 |
| reputation | fifo | fixed3 | random | 30% | 1 | 19,70 | 28,05 | -29,8% [-34,1%, -25,3%] | -1,00 | < 0,001 |
| reputation | fastest | adaptive | collude | 10% | 1 | 13,13 | 14,84 | -11,5% [-14,5%, -8,6%] | -0,97 | < 0,001 |
| reputation | fastest | adaptive | collude | 20% | 1 | 15,13 | 17,58 | -13,9% [-16,5%, -11,2%] | -0,97 | < 0,001 |
| reputation | fastest | adaptive | collude | 30% | 1 | 17,00 | 18,81 | -9,6% [-12,6%, -6,3%] | -0,85 | < 0,001 |
| reputation | fastest | adaptive | none | 0% | 1 | 12,32 | 12,24 | +0,6% [-1,9%, +3,4%] | +0,05 | 1,000 |
| reputation | fastest | adaptive | random | 10% | 1 | 12,76 | 13,91 | -8,3% [-11,7%, -4,9%] | -0,73 | 0,003 |
| reputation | fastest | adaptive | random | 20% | 1 | 13,77 | 17,39 | -20,8% [-25,5%, -15,9%] | -0,96 | < 0,001 |
| reputation | fastest | adaptive | random | 30% | 1 | 14,57 | 20,09 | -27,5% [-31,8%, -22,5%] | -1,00 | < 0,001 |
| reputation | fastest | fixed2 | collude | 10% | 1 | 14,87 | 15,98 | -7,0% [-9,9%, -3,9%] | -0,71 | 0,004 |
| reputation | fastest | fixed2 | collude | 20% | 1 | 15,44 | 17,84 | -13,5% [-15,7%, -11,0%] | -0,99 | < 0,001 |
| reputation | fastest | fixed2 | collude | 30% | 1 | 16,62 | 18,44 | -9,9% [-12,7%, -7,0%] | -0,92 | < 0,001 |
| reputation | fastest | fixed2 | none | 0% | 1 | 14,08 | 14,08 | +0,0% [-1,7%, +1,8%] | -0,08 | 1,000 |
| reputation | fastest | fixed2 | random | 10% | 1 | 14,93 | 16,63 | -10,2% [-13,2%, -7,1%] | -0,86 | < 0,001 |
| reputation | fastest | fixed2 | random | 20% | 1 | 16,16 | 19,89 | -18,7% [-21,3%, -16,1%] | -1,00 | < 0,001 |
| reputation | fastest | fixed2 | random | 30% | 1 | 17,06 | 23,84 | -28,4% [-32,5%, -24,1%] | -1,00 | < 0,001 |
| reputation | fastest | fixed3 | collude | 10% | 1 | 18,41 | 18,18 | +1,2% [-0,3%, +2,8%] | +0,23 | 1,000 |
| reputation | fastest | fixed3 | collude | 20% | 1 | 18,59 | 18,18 | +2,3% [+0,8%, +3,8%] | +0,51 | 0,102 |
| reputation | fastest | fixed3 | collude | 30% | 1 | 18,75 | 18,18 | +3,1% [+1,5%, +4,8%] | +0,70 | 0,004 |
| reputation | fastest | fixed3 | none | 0% | 1 | 18,10 | 18,18 | -0,5% [-1,7%, +0,8%] | -0,20 | 1,000 |
| reputation | fastest | fixed3 | random | 10% | 1 | 18,33 | 18,46 | -0,7% [-2,6%, +1,4%] | -0,17 | 1,000 |
| reputation | fastest | fixed3 | random | 20% | 1 | 19,31 | 20,02 | -3,5% [-6,1%, -0,9%] | -0,47 | 0,140 |
| reputation | fastest | fixed3 | random | 30% | 1 | 19,70 | 22,51 | -12,5% [-15,5%, -9,3%] | -0,94 | < 0,001 |

## Uyarlanabilir ile BOINC adaptive, maliyet (FIFO)

Ailede 7 test; düzeltmeden sonra 7 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| adaptive | boinc_adaptive | fifo | collude | 10% | 1 | 0,0912 | 0,0757 | +20,4% [+19,0%, +22,0%] | +1,00 | < 0,001 |
| adaptive | boinc_adaptive | fifo | collude | 20% | 1 | 0,1014 | 0,0830 | +22,1% [+20,4%, +23,9%] | +1,00 | < 0,001 |
| adaptive | boinc_adaptive | fifo | collude | 30% | 1 | 0,1062 | 0,0882 | +20,4% [+18,9%, +21,7%] | +1,00 | < 0,001 |
| adaptive | boinc_adaptive | fifo | none | 0% | 1 | 0,0853 | 0,0728 | +17,2% [+16,5%, +17,9%] | +1,00 | < 0,001 |
| adaptive | boinc_adaptive | fifo | random | 10% | 1 | 0,0861 | 0,0739 | +16,5% [+15,8%, +17,2%] | +1,00 | < 0,001 |
| adaptive | boinc_adaptive | fifo | random | 20% | 1 | 0,0878 | 0,0760 | +15,4% [+14,7%, +16,2%] | +1,00 | < 0,001 |
| adaptive | boinc_adaptive | fifo | random | 30% | 1 | 0,0895 | 0,0782 | +14,4% [+13,2%, +15,5%] | +1,00 | < 0,001 |

## Keşifsel: zamanlayıcılar arası, hatalı sonuç oranı (colluding)

Ailede 27 test; düzeltmeden sonra 18 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| fastest | fifo | adaptive | collude | 10% | 1 | 0,0233 | 0,0226 | +3,1% [-10,8%, +17,9%] | +0,15 | 1,000 |
| fastest | fifo | adaptive | collude | 20% | 1 | 0,1155 | 0,1185 | -2,5% [-15,5%, +13,1%] | -0,18 | 1,000 |
| fastest | fifo | adaptive | collude | 30% | 1 | 0,2250 | 0,2263 | -0,6% [-9,5%, +8,9%] | -0,03 | 1,000 |
| fastest | fifo | fixed2 | collude | 10% | 1 | 0,0295 | 0,0263 | +12,4% [-6,3%, +31,8%] | +0,32 | 1,000 |
| fastest | fifo | fixed2 | collude | 20% | 1 | 0,1237 | 0,1238 | -0,1% [-12,5%, +14,4%] | +0,03 | 1,000 |
| fastest | fifo | fixed2 | collude | 30% | 1 | 0,2331 | 0,2359 | -1,2% [-10,1%, +7,7%] | -0,03 | 1,000 |
| fastest | fifo | fixed3 | collude | 10% | 1 | 0,0301 | 0,0244 | +23,3% [+1,6%, +45,7%] | +0,50 | 0,254 |
| fastest | fifo | fixed3 | collude | 20% | 1 | 0,1271 | 0,1190 | +6,9% [-4,9%, +19,4%] | +0,20 | 1,000 |
| fastest | fifo | fixed3 | collude | 30% | 1 | 0,2394 | 0,2254 | +6,2% [-1,5%, +13,9%] | +0,24 | 1,000 |
| reputation | fifo | adaptive | collude | 10% | 1 | 0,0172 | 0,0226 | -23,6% [-31,3%, -16,6%] | -1,00 | < 0,001 |
| reputation | fifo | adaptive | collude | 20% | 1 | 0,0783 | 0,1185 | -33,9% [-40,7%, -26,2%] | -1,00 | < 0,001 |
| reputation | fifo | adaptive | collude | 30% | 1 | 0,1575 | 0,2263 | -30,4% [-35,8%, -25,0%] | -1,00 | < 0,001 |
| reputation | fifo | fixed2 | collude | 10% | 1 | 0,0206 | 0,0263 | -21,7% [-32,9%, -10,8%] | -0,68 | 0,022 |
| reputation | fifo | fixed2 | collude | 20% | 1 | 0,0818 | 0,1238 | -34,0% [-41,5%, -25,6%] | -0,93 | < 0,001 |
| reputation | fifo | fixed2 | collude | 30% | 1 | 0,1676 | 0,2359 | -29,0% [-35,7%, -21,6%] | -0,94 | < 0,001 |
| reputation | fifo | fixed3 | collude | 10% | 1 | 0,0197 | 0,0244 | -19,2% [-28,6%, -10,6%] | -0,93 | 0,004 |
| reputation | fifo | fixed3 | collude | 20% | 1 | 0,0860 | 0,1190 | -27,7% [-34,5%, -20,5%] | -1,00 | < 0,001 |
| reputation | fifo | fixed3 | collude | 30% | 1 | 0,1720 | 0,2254 | -23,7% [-28,9%, -18,5%] | -1,00 | < 0,001 |
| reputation | fastest | adaptive | collude | 10% | 1 | 0,0172 | 0,0233 | -25,9% [-32,1%, -19,2%] | -0,98 | < 0,001 |
| reputation | fastest | adaptive | collude | 20% | 1 | 0,0783 | 0,1155 | -32,2% [-36,3%, -28,0%] | -1,00 | < 0,001 |
| reputation | fastest | adaptive | collude | 30% | 1 | 0,1575 | 0,2250 | -30,0% [-34,5%, -24,9%] | -0,98 | < 0,001 |
| reputation | fastest | fixed2 | collude | 10% | 1 | 0,0206 | 0,0295 | -30,4% [-41,1%, -17,9%] | -0,85 | 0,002 |
| reputation | fastest | fixed2 | collude | 20% | 1 | 0,0818 | 0,1237 | -33,9% [-37,8%, -29,6%] | -1,00 | < 0,001 |
| reputation | fastest | fixed2 | collude | 30% | 1 | 0,1676 | 0,2331 | -28,1% [-32,9%, -23,0%] | -1,00 | < 0,001 |
| reputation | fastest | fixed3 | collude | 10% | 1 | 0,0197 | 0,0301 | -34,5% [-41,4%, -26,7%] | -1,00 | < 0,001 |
| reputation | fastest | fixed3 | collude | 20% | 1 | 0,0860 | 0,1271 | -32,4% [-36,4%, -27,8%] | -1,00 | < 0,001 |
| reputation | fastest | fixed3 | collude | 30% | 1 | 0,1720 | 0,2394 | -28,2% [-30,8%, -25,3%] | -1,00 | < 0,001 |

## Keşifsel: duyarlılık matrisi (s = 0,5; f = %40), maliyet

Ailede 24 test; düzeltmeden sonra 21 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| adaptive | fixed2 | fastest | collude | 10% | 0,5 | 0,0891 | 0,1000 | -10,9% [-12,3%, -9,3%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fastest | collude | 20% | 0,5 | 0,0996 | 0,1000 | -0,4% [-2,6%, +1,7%] | +0,03 | 1,000 |
| adaptive | fixed2 | fastest | collude | 30% | 0,5 | 0,1042 | 0,1000 | +4,2% [+2,4%, +5,7%] | +0,77 | 0,001 |
| adaptive | fixed2 | fastest | collude | 40% | 1 | 0,1076 | 0,1000 | +7,6% [+7,2%, +7,9%] | +1,00 | < 0,001 |
| adaptive | fixed2 | fastest | random | 10% | 0,5 | 0,0858 | 0,1000 | -14,2% [-14,8%, -13,6%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fastest | random | 20% | 0,5 | 0,0884 | 0,1000 | -11,6% [-12,7%, -10,6%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fastest | random | 30% | 0,5 | 0,0905 | 0,1000 | -9,5% [-10,8%, -8,1%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fastest | random | 40% | 1 | 0,1038 | 0,1255 | -17,2% [-29,7%, -5,0%] | -0,77 | < 0,001 |
| adaptive | fixed2 | fifo | collude | 10% | 0,5 | 0,0897 | 0,1000 | -10,3% [-11,5%, -8,9%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fifo | collude | 20% | 0,5 | 0,0996 | 0,1000 | -0,4% [-2,3%, +1,3%] | -0,05 | 1,000 |
| adaptive | fixed2 | fifo | collude | 30% | 0,5 | 0,1036 | 0,1000 | +3,6% [+2,0%, +5,1%] | +0,76 | 0,002 |
| adaptive | fixed2 | fifo | collude | 40% | 1 | 0,1072 | 0,1000 | +7,2% [+6,7%, +7,8%] | +1,00 | < 0,001 |
| adaptive | fixed2 | fifo | random | 10% | 0,5 | 0,0871 | 0,1000 | -12,9% [-13,5%, -12,3%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fifo | random | 20% | 0,5 | 0,0893 | 0,1000 | -10,7% [-11,8%, -9,6%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fifo | random | 30% | 0,5 | 0,0911 | 0,1000 | -8,9% [-9,9%, -7,9%] | -1,00 | < 0,001 |
| adaptive | fixed2 | fifo | random | 40% | 1 | 0,0988 | 0,1105 | -10,6% [-13,9%, -7,0%] | -0,84 | < 0,001 |
| adaptive | fixed2 | reputation | collude | 10% | 0,5 | 0,0873 | 0,1000 | -12,7% [-14,0%, -11,2%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | collude | 20% | 0,5 | 0,0955 | 0,1000 | -4,5% [-6,6%, -2,4%] | -0,71 | 0,003 |
| adaptive | fixed2 | reputation | collude | 30% | 0,5 | 0,1008 | 0,1000 | +0,8% [-1,2%, +2,6%] | +0,22 | 0,868 |
| adaptive | fixed2 | reputation | collude | 40% | 1 | 0,1077 | 0,1000 | +7,7% [+7,0%, +8,3%] | +1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 10% | 0,5 | 0,0842 | 0,1000 | -15,8% [-16,1%, -15,4%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 20% | 0,5 | 0,0844 | 0,1000 | -15,6% [-16,0%, -15,2%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 30% | 0,5 | 0,0849 | 0,1000 | -15,1% [-15,7%, -14,6%] | -1,00 | < 0,001 |
| adaptive | fixed2 | reputation | random | 40% | 1 | 0,0853 | 0,1061 | -19,5% [-22,6%, -16,9%] | -1,00 | < 0,001 |

## Keşifsel: duyarlılık matrisi (s = 0,5; f = %40), hatalı sonuç oranı

Ailede 12 test; düzeltmeden sonra 3 tanesi anlamlı (p < 0,05).

| A | B | Zamanlama / doğrulama | Hata modeli | f | s | A ort. | B ort. | Fark | r | p (Holm) |
|---|---|---|---|---|---|---|---|---|---|---|
| adaptive | fixed2 | fastest | collude | 10% | 0,5 | 0,0124 | 0,0143 | -12,9% [-29,8%, +8,8%] | -0,28 | 1,000 |
| adaptive | fixed2 | fastest | collude | 20% | 0,5 | 0,0592 | 0,0618 | -4,2% [-14,9%, +8,7%] | -0,14 | 1,000 |
| adaptive | fixed2 | fastest | collude | 30% | 0,5 | 0,1134 | 0,1182 | -4,1% [-11,0%, +3,2%] | -0,23 | 1,000 |
| adaptive | fixed2 | fastest | collude | 40% | 1 | 0,3692 | 0,3654 | +1,0% [-3,5%, +5,8%] | +0,10 | 1,000 |
| adaptive | fixed2 | fastest | random | 10% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | fastest | random | 20% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | fastest | random | 30% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | fastest | random | 40% | 1 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | fifo | collude | 10% | 0,5 | 0,0106 | 0,0122 | -13,1% [-25,7%, +1,2%] | -0,33 | 0,903 |
| adaptive | fixed2 | fifo | collude | 20% | 0,5 | 0,0593 | 0,0619 | -4,2% [-8,8%, +0,9%] | -0,40 | 0,488 |
| adaptive | fixed2 | fifo | collude | 30% | 0,5 | 0,1116 | 0,1197 | -6,8% [-10,4%, -3,1%] | -0,66 | 0,016 |
| adaptive | fixed2 | fifo | collude | 40% | 1 | 0,3696 | 0,3759 | -1,7% [-3,6%, +0,2%] | -0,34 | 0,875 |
| adaptive | fixed2 | fifo | random | 10% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | fifo | random | 20% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | fifo | random | 30% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | fifo | random | 40% | 1 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | reputation | collude | 10% | 0,5 | 0,0085 | 0,0092 | -8,3% [-22,0%, +6,1%] | -0,28 | 1,000 |
| adaptive | fixed2 | reputation | collude | 20% | 0,5 | 0,0397 | 0,0416 | -4,6% [-11,6%, +3,3%] | -0,27 | 1,000 |
| adaptive | fixed2 | reputation | collude | 30% | 0,5 | 0,0833 | 0,0921 | -9,5% [-14,4%, -4,9%] | -0,69 | 0,015 |
| adaptive | fixed2 | reputation | collude | 40% | 1 | 0,2855 | 0,3194 | -10,6% [-16,2%, -5,2%] | -0,66 | 0,016 |
| adaptive | fixed2 | reputation | random | 10% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | reputation | random | 20% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | reputation | random | 30% | 0,5 | 0,0000 | 0,0000 | — | — | — |
| adaptive | fixed2 | reputation | random | 40% | 1 | 0,0000 | 0,0000 | — | — | — |
