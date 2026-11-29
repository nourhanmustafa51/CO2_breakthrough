"""Validation checks for the CO2 fixed-bed breakthrough simulation."""

import os
import numpy as np
import pandas as pd

from config import BED, C0, GAS, MATERIALS, NUMERICS, OUT_TAB
from model import langmuir, simulate, stoich_time


def _trapz(y, x):
    """Integrate y(x) using NumPy trapezoidal rule (compatible with NumPy 1.x and 2.x)."""
    if hasattr(np, "trapezoid"):
        return float(np.trapezoid(y, x))
    return float(np.trapz(y, x))


def _first_crossing_time(t, y_norm, level):
    """Return the first time where y_norm reaches level via linear interpolation."""
    idx = np.where(y_norm >= level)[0]
    if len(idx) == 0:
        return float("nan")
    i = int(idx[0])
    if i == 0:
        return float(t[0])
    # Linear interpolation between (t[i-1], y_norm[i-1]) and (t[i], y_norm[i])
    y0, y1 = y_norm[i - 1], y_norm[i]
    t0, t1 = t[i - 1], t[i]
    if y1 == y0:
        return float(t1)
    return float(t0 + (level - y0) * (t1 - t0) / (y1 - y0))


def report(results, check_name, material, value_text, rule, status):
    """Print one check result line and store it in the results list."""
    print(f"{check_name} ({material}): {value_text}")
    print(status)
    results.append(
        {
            "check": check_name,
            "material": material,
            "value": value_text,
            "rule": rule,
            "result": status,
        }
    )


def check_no_adsorption(results):
    """Check 1: With zero adsorption, gas travels at speed u (residence time L/u)."""
    no_ads = {"q_max": 0.0, "b": 0.0, "k": 0.0}
    res = simulate(no_ads, t_end=20.0, n_points=2000)
    t_half = _first_crossing_time(res["t"], res["c_out"] / C0, 0.5)
    expected = BED["L"] / GAS["u"]  # s
    rel_err = abs(t_half - expected) / expected
    passed = rel_err <= 0.05
    report(
        results,
        "Check 1 No adsorption",
        "inert",
        f"50% reached at {t_half:.2f} s (expected {expected:.2f} s, err {rel_err * 100:.2f}%)",
        "within 5% of L/u",
        "PASS" if passed else "FAIL",
    )


def check_mass_balance(results):
    """Check 2: Global CO2 mass balance error must be below 1% for A, B, and C."""
    for name in MATERIALS:
        res = simulate(name, n_points=2000)
        t = res["t"]
        t_end = t[-1]
        dz = res["bed"]["L"] / res["N"]  # m
        eps = res["bed"]["eps"]
        u = res["gas"]["u"]             # m / s
        rho_b = res["bed"]["rho_b"]     # kg / m^3

        # Moles per m^2 of column cross-section [mol / m^2]
        moles_in = eps * u * C0 * t_end
        moles_out = eps * u * _trapz(res["c_out"], t)
        moles_gas = eps * dz * float(np.sum(res["c"][-1]))
        moles_solid = rho_b * dz * float(np.sum(res["q"][-1]))

        rel_err = (moles_in - moles_out - moles_gas - moles_solid) / moles_in
        passed = abs(rel_err) < 0.01
        report(
            results,
            "Check 2 Mass balance",
            name,
            f"error {abs(rel_err) * 100:.3f}%",
            "abs(error) < 1%",
            "PASS" if passed else "FAIL",
        )


def check_full_at_end(results):
    """Check 3: At final time, outlet C/C0 >= 0.99 and solid q is within 1% of q*."""
    for name, mat in MATERIALS.items():
        res = simulate(name, n_points=2000)
        c_ratio_end = float(res["c_out"][-1] / C0)
        q_star = langmuir(C0, mat["q_max"], mat["b"])  # mol / kg
        max_q_err = float(np.max(np.abs(res["q"][-1] - q_star) / q_star))
        passed = (c_ratio_end >= 0.99) and (max_q_err < 0.01)
        report(
            results,
            "Check 3 Full at the end",
            name,
            f"C/C0 = {c_ratio_end:.4f}, max q err = {max_q_err * 100:.3f}%",
            "C/C0 >= 0.99 and q within 1% of q*",
            "PASS" if passed else "FAIL",
        )


def check_ideal_filling_time(results):
    """Check 4: Area above breakthrough curve matches analytical stoichiometric time."""
    for name in MATERIALS:
        res = simulate(name, n_points=2000)
        area = _trapz(1.0 - res["c_out"] / C0, res["t"])  # s
        t_s = stoich_time(name)                            # s
        rel_err = abs(area - t_s) / t_s
        passed = rel_err < 0.01
        report(
            results,
            "Check 4 Ideal filling time",
            name,
            f"stoich {t_s:.1f} s vs area {area:.1f} s ({rel_err * 100:.2f}%)",
            "within 1% of stoich_time",
            "PASS" if passed else "FAIL",
        )


def check_grid_convergence(results):
    """Check 5: Compare N=100 vs N=200 for Material A on the same time points (INFO)."""
    t_end = NUMERICS["t_end_factor"] * stoich_time("A")
    res_100 = simulate("A", N=100, t_end=t_end, n_points=600)
    res_200 = simulate("A", N=200, t_end=t_end, n_points=600)
    max_diff = float(np.max(np.abs(res_100["c_out"] - res_200["c_out"]) / C0))
    report(
        results,
        "Check 5 Grid N=100 vs N=200",
        "A",
        f"largest difference = {max_diff:.4f}",
        "INFO (< 0.05 means N=100 is fine)",
        "INFO",
    )


def main():
    results = []
    check_no_adsorption(results)
    check_mass_balance(results)
    check_full_at_end(results)
    check_ideal_filling_time(results)
    check_grid_convergence(results)

    df = pd.DataFrame(results)
    out_path = os.path.join(OUT_TAB, "validation_checks.csv")
    df.to_csv(out_path, index=False)
    print(f"\nSaved validation results to {out_path}")


if __name__ == "__main__":
    main()
