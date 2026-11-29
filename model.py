"""Core 1-D fixed-bed CO2 adsorption simulation using SciPy solve_ivp.

Solves the plug-flow mass balance with linear driving force (LDF) kinetics
and a Langmuir adsorption isotherm. Plain functions only (no classes).
"""

import os
import numpy as np
from scipy.integrate import solve_ivp

from config import BED, C0, GAS, MATERIALS, NUMERICS, OUT_FIG, R


def _resolve_material(material):
    """Return a material parameter dictionary from a name or dict."""
    if isinstance(material, str):
        return MATERIALS[material]
    return material


def _inlet_concentration(gas):
    """Calculate inlet CO2 concentration C0 (mol/m^3) from gas properties."""
    # Ideal gas law: C0 = y_co2 * P / (R * T) [mol / m^3]
    return gas["y_co2"] * gas["P"] / (R * gas["T"])


def langmuir(c, q_max, b):
    """Return equilibrium solid loading q* (mol/kg) from Langmuir isotherm.

    Works for both scalar floats and NumPy arrays.
    c: gas-phase CO2 concentration [mol / m^3]
    q_max: maximum solid capacity [mol / kg]
    b: Langmuir affinity constant [m^3 / mol]
    """
    return q_max * b * c / (1.0 + b * c)


def stoich_time(material, bed=BED, gas=GAS):
    """Return ideal stoichiometric filling time (s) for a sharp front."""
    mat = _resolve_material(material)
    c0 = _inlet_concentration(gas)  # mol / m^3
    q_star_inlet = langmuir(c0, mat["q_max"], mat["b"])  # mol / kg

    # Ideal filling time: (L / u) * (1 + rho_b * q*_inlet / (eps * C0)) [s]
    return (bed["L"] / gas["u"]) * (
        1.0 + bed["rho_b"] * q_star_inlet / (bed["eps"] * c0)
    )


def make_rhs(material, bed, gas, N):
    """Build and return the ODE right-hand-side function rhs(t, y)."""
    mat = _resolve_material(material)
    L = bed["L"]          # m
    eps = bed["eps"]      # dimensionless
    rho_b = bed["rho_b"]  # kg / m^3
    u = gas["u"]          # m / s
    c0 = _inlet_concentration(gas)  # mol / m^3

    q_max = mat["q_max"]  # mol / kg
    b = mat["b"]          # m^3 / mol
    k = mat["k"]          # 1 / s

    dz = L / N  # m (axial slice length)

    def rhs(t, y):
        """Time derivative of state vector y = [c_0..c_{N-1}, q_0..q_{N-1}]."""
        # Split state vector into gas concentration c (mol/m^3) and solid loading q (mol/kg)
        c = y[:N]
        q = y[N:]

        # First-order upwind scheme: slice 0 receives inlet C0; slice i receives c[i-1]
        c_left = np.concatenate(([c0], c[:-1]))

        # Linear driving force (LDF) solid uptake rate [mol / (kg * s)]
        dq_dt = k * (langmuir(c, q_max, b) - q)

        # Gas-phase CO2 mass balance [mol / (m^3 * s)]
        dc_dt = -u * (c - c_left) / dz - (rho_b / eps) * dq_dt

        return np.concatenate((dc_dt, dq_dt))

    return rhs


def simulate(
    material_name,
    bed=BED,
    gas=GAS,
    N=NUMERICS["N"],
    t_end=None,
    n_points=600,
):
    """Solve the 1-D fixed-bed breakthrough model and return results dictionary."""
    # Clean tube at t = 0: c = 0 (mol/m^3) and q = 0 (mol/kg)
    y0 = np.zeros(2 * N, dtype=float)

    # Default end time based on stoichiometric filling time [s]
    if t_end is None:
        t_end = NUMERICS["t_end_factor"] * stoich_time(material_name, bed, gas)

    # Time evaluation grid [s]
    t_eval = np.linspace(0.0, t_end, n_points)

    # Build ODE system and solve with stiff-capable LSODA method
    rhs = make_rhs(material_name, bed, gas, N)
    sol = solve_ivp(
        rhs,
        (0.0, t_end),
        y0,
        method="LSODA",
        t_eval=t_eval,
        rtol=NUMERICS["rtol"],
        atol=NUMERICS["atol"],
    )

    if not sol.success:
        raise RuntimeError(f"ODE solver failed for {material_name}: {sol.message}")

    # Reshape solution into (n_points, N) arrays
    c = sol.y[:N].T  # mol / m^3
    q = sol.y[N:].T  # mol / kg

    # Slice centre positions along the tube [m]
    dz = bed["L"] / N
    z = (np.arange(N) + 0.5) * dz

    return {
        "t": sol.t,           # s
        "z": z,               # m
        "c": c,               # mol / m^3 (n_points x N)
        "q": q,               # mol / kg (n_points x N)
        "c_out": c[:, -1],    # mol / m^3 (outlet slice over time)
        "material": material_name,
        "bed": bed,
        "gas": gas,
        "N": N,
    }


if __name__ == "__main__":
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    t_s = stoich_time("A")
    res = simulate("A")
    t_end_val = res["t"][-1]
    c_norm = res["c_out"] / C0

    print(f"Material A: stoich_time = {t_s:.0f} s | t_end = {t_end_val:.0f} s")
    print(f"Solver finished: True | time points = {len(res['t'])}")
    print(f"Outlet C/C0 at t = 0 s: {c_norm[0]:.2f}")
    print(f"Outlet C/C0 at t = t_end: {c_norm[-1]:.2f}")

    # Quick self-test plot
    fig, ax = plt.subplots(figsize=(7, 4.5))
    ax.plot(res["t"] / 60.0, c_norm, linewidth=2, label="Material A")
    ax.set_title("Quick Self-Test: Breakthrough Curve for Material A")
    ax.set_xlabel("Time (minutes)")
    ax.set_ylabel("Outlet CO2 Concentration (C / C0)")
    ax.set_ylim(-0.02, 1.05)
    ax.grid(True, alpha=0.3)
    ax.legend()
    out_path = os.path.join(OUT_FIG, "model_test.png")
    fig.savefig(out_path, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"Saved quick plot to {out_path}")
