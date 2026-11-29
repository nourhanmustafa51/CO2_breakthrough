"""Metrics and summary calculations for CO2 breakthrough curves."""

import numpy as np

from config import C0, MATERIALS, THRESHOLD
from model import _inlet_concentration, langmuir, stoich_time


def time_at_level(t, c_out, c0, level):
    """Return the first time (s) when c_out / c0 reaches level via linear interpolation.

    Returns np.nan if the level is never reached.
    """
    y_norm = np.asarray(c_out, dtype=float) / float(c0)
    t_arr = np.asarray(t, dtype=float)

    idx = np.where(y_norm >= level)[0]
    if len(idx) == 0:
        return float("nan")

    i = int(idx[0])
    if i == 0:
        return float(t_arr[0])

    # Linear interpolation between (t[i-1], y_norm[i-1]) and (t[i], y_norm[i])
    y0, y1 = y_norm[i - 1], y_norm[i]
    t0, t1 = t_arr[i - 1], t_arr[i]
    if y1 == y0:
        return float(t1)
    return float(t0 + (level - y0) * (t1 - t0) / (y1 - y0))


def breakthrough_time(result, threshold=THRESHOLD):
    """Return breakthrough time (s) at the given outlet concentration threshold."""
    c0 = _inlet_concentration(result["gas"])  # mol / m^3
    return time_at_level(result["t"], result["c_out"], c0, threshold)


def mean_loading(result, t_target):
    """Return bed-averaged solid CO2 loading (mol/kg) at time t_target (s)."""
    if np.isnan(t_target):
        return float("nan")
    q_mean = result["q"].mean(axis=1)  # mol / kg
    return float(np.interp(t_target, result["t"], q_mean))


def summarize(result):
    """Summarize a single material simulation into key performance metrics."""
    name = result["material"]
    mat = MATERIALS[name] if isinstance(name, str) else name
    c0 = _inlet_concentration(result["gas"])  # mol / m^3

    t_break_s = breakthrough_time(result, THRESHOLD)        # s
    t_95_s = time_at_level(result["t"], result["c_out"], c0, 0.95)  # s

    t_break_min = t_break_s / 60.0                          # min
    t_95_min = t_95_s / 60.0                                # min
    front_spread_min = t_95_min - t_break_min               # min

    q_at_break = mean_loading(result, t_break_s)            # mol / kg
    q_full = float(langmuir(c0, mat["q_max"], mat["b"]))    # mol / kg
    utilization_pct = 100.0 * q_at_break / q_full           # %

    t_stoich_min = stoich_time(name, result["bed"], result["gas"]) / 60.0  # min

    return {
        "material": name,
        "t_break_min": t_break_min,
        "t_95_min": t_95_min,
        "front_spread_min": front_spread_min,
        "q_at_break": q_at_break,
        "q_full": q_full,
        "utilization_pct": utilization_pct,
        "t_stoich_min": t_stoich_min,
    }


if __name__ == "__main__":
    # Tiny self-test for time_at_level
    t_test = np.array([0.0, 1.0, 2.0])
    c_test = np.array([0.0, 0.1, 0.9]) * C0
    t_cross = time_at_level(t_test, c_test, C0, 0.5)
    print(f"time_at_level self-test: expected 1.5, got {t_cross:.4f}")
    assert abs(t_cross - 1.5) < 1e-12
