"""Eşleştirilmiş istatistik testleri (vcsim.stats)."""

from __future__ import annotations

import math

import pandas as pd
import pytest

from vcsim.stats import compare, holm, paired_test


def test_holm_known_values_and_nan():
    # Elle: sıralı p 0,01 0,03 0,04 → 3·0,01; 2·0,03; max(0,06; 0,04)
    out = holm([0.04, float("nan"), 0.01, 0.03])
    assert out[[0, 2, 3]] == pytest.approx([0.06, 0.03, 0.06])
    assert math.isnan(out[1])
    assert holm([0.9, 0.8]).max() <= 1.0


def test_paired_test_exact_p_and_effect():
    # n = 6, hepsi aynı yönde: kesin iki yönlü p = 2 / 2^6
    b = [10.0] * 6
    a = [9.0, 8.0, 7.0, 6.0, 5.0, 4.0]
    t = paired_test(a, b)
    assert t["p"] == pytest.approx(2 / 64) and t["r"] == -1.0
    assert t["rel_diff"] == pytest.approx(-0.35) and t["rel_lo"] < -0.35 < t["rel_hi"]


def test_paired_test_all_equal_is_undefined():
    t = paired_test([0.1 + 0.2] * 5, [0.3] * 5)  # kayan nokta artığı fark sayılmaz
    assert math.isnan(t["p"]) and t["n_nonzero"] == 0
    with pytest.raises(ValueError):
        paired_test([1, 2], [1])


def _frame():
    rows = [{"scheduler": "fifo", "verifier": v, "fault_model": "none", "f": 0.0, "s": 1.0, "seed": s, "m": m + s}
            for v, m in (("x", 1), ("y", 5)) for s in range(1, 9)]
    return pd.DataFrame(rows)


def test_compare_pairs_by_seed_not_by_row_order():
    df = _frame()
    r = compare(df.sample(frac=1, random_state=3), "verifier", "x", "y", "m", "aile")
    assert len(r) == 1 and r[0]["median_diff"] == -4.0 and r[0]["n"] == 8
    with pytest.raises(ValueError):  # eksik tohum sessizce atlanmaz
        compare(df.iloc[1:], "verifier", "x", "y", "m", "aile")
