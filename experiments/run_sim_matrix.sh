#!/usr/bin/env bash
# Hafta 12: Kapsam v2 §6 simülasyon matrisinin tamamı (sim/ içinden çalıştırın). 2 çekirdekte ≈ 15 dk.
set -euo pipefail
cd "$(dirname "$0")/../sim"
F7=none,random:0.1,random:0.2,random:0.3,collude:0.1,collude:0.2,collude:0.3
# Ana matris: 3 zamanlama × 3 doğrulama × 7 hata düzeyi × 30 tohum = 1890
python -m vcsim.sweep --name h12-ana --schedulers fifo,fastest,reputation --verifiers fixed2,fixed3,adaptive --faults $F7 --seeds 1-30
# RQ2 ablasyonu: uyarlanabilir + itibar ağırlıklı, colluding, q ∈ {0; 0,05; 0,20} = 270 (q = 0,10 ana matriste)
for q in q0 q005 q02; do
  python -m vcsim.sweep --name h12-ablasyon-$q --config ablation-$q --schedulers reputation --verifiers adaptive \
    --faults collude:0.1,collude:0.2,collude:0.3 --seeds 1-30
done
# Ek tabanlar: BOINC adaptive ve accept_first, FIFO, 7 hata düzeyi = 420
python -m vcsim.sweep --name h12-tabanlar --schedulers fifo --verifiers boinc_adaptive,accept_first --faults $F7 --seeds 1-30
# Duyarlılık: s = 0,5 (rastgele ve colluding, f = %10–30) ve f = %40 (s = 1); sabit 2'li ve uyarlanabilir, 3 zamanlama = 1440
python -m vcsim.sweep --name h12-duyarlilik --schedulers fifo,fastest,reputation --verifiers fixed2,adaptive \
  --faults random:0.1:0.5,random:0.2:0.5,random:0.3:0.5,collude:0.1:0.5,collude:0.2:0.5,collude:0.3:0.5,random:0.4,collude:0.4 --seeds 1-30
