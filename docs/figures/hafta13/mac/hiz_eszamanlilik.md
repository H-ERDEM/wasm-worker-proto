# Görev hızı ve eşzamanlı kopya sayısı

30 hatasız koşu.

| Modül | Aynı anda çalışan kopya | Kopya sayısı | Medyan hız (işlem/ms) | Tam yüke göre |
|---|---|---|---|---|
| matmul | ≤ 3 | 813 | 1905957 | 2,37× |
| matmul | 3–7 | 49 | 912673 | 1,13× |
| matmul | 7–8,5 | 344 | 864604 | 1,07× |
| matmul | > 8,5 | 2514 | 804577 | 1,00× |
| sha_chain | ≤ 3 | 994 | 7563 | 1,54× |
| sha_chain | 3–7 | 190 | 5755 | 1,18× |
| sha_chain | 7–8,5 | 362 | 5028 | 1,03× |
| sha_chain | > 8,5 | 7736 | 4896 | 1,00× |

Aynı worker ve aynı koşu içinde az yük (≤ 3) / tam yük (> 8,5) hız oranının medyanı:

- matmul: 1,60× (79 worker-koşu)
- sha_chain: 1,50× (88 worker-koşu)
