"""Central configuration for the CO2 fixed-bed breakthrough simulation.

All physical, material, and numerical parameters live in this single file.
Note: The material and operating values below are ILLUSTRATIVE made-up
examples, not measurements of real materials.
"""

import os

# Universal gas constant
R = 8.314  # J / (mol * K)

# Fixed-bed column geometry and packing properties
BED = {
    "L": 0.2,       # m (tube length)
    "eps": 0.4,     # dimensionless (empty-space / void fraction)
    "rho_b": 600.0, # kg / m^3 (adsorbent bulk mass per m^3 of tube)
}

# Inlet gas properties (kept constant along the column)
GAS = {
    "u": 0.05,      # m / s (interstitial gas speed between pieces)
    "T": 298.0,     # K (temperature)
    "P": 1.0e5,     # Pa (pressure)
    "y_co2": 0.15,  # dimensionless (CO2 mole fraction in incoming gas)
}

# Inlet CO2 concentration calculated from ideal gas law (never typed by hand)
C0 = GAS["y_co2"] * GAS["P"] / (R * GAS["T"])  # mol / m^3

# Adsorbent material parameters: ILLUSTRATIVE made-up values, not real materials
MATERIALS = {
    "A": {
        "q_max": 3.0,   # mol / kg (maximum solid capacity)
        "b": 0.33,      # m^3 / mol (Langmuir affinity constant)
        "k": 0.05,      # 1 / s (linear driving force mass-transfer coefficient)
        "note": "balanced",
    },
    "B": {
        "q_max": 5.0,   # mol / kg (maximum solid capacity)
        "b": 0.05,      # m^3 / mol (Langmuir affinity constant)
        "k": 0.05,      # 1 / s (linear driving force mass-transfer coefficient)
        "note": "high capacity, weak grip",
    },
    "C": {
        "q_max": 2.0,   # mol / kg (maximum solid capacity)
        "b": 1.0,       # m^3 / mol (Langmuir affinity constant)
        "k": 0.02,      # 1 / s (linear driving force mass-transfer coefficient)
        "note": "strong grip, low capacity, slow",
    },
}

# Numerical discretization and ODE solver settings
NUMERICS = {
    "N": 100,             # dimensionless (number of axial slices)
    "rtol": 1e-6,         # dimensionless (relative solver tolerance)
    "atol": 1e-9,         # dimensionless (absolute solver tolerance)
    "t_end_factor": 1.5,  # dimensionless (multiplier on stoichiometric time)
}

# Breakthrough definition: outlet CO2 reaches this fraction of inlet CO2
THRESHOLD = 0.05  # dimensionless (5% of inlet concentration)

# Output directories
OUT_FIG = "outputs/figures"  # directory for PNG figures
OUT_TAB = "outputs/tables"   # directory for CSV tables

os.makedirs(OUT_FIG, exist_ok=True)
os.makedirs(OUT_TAB, exist_ok=True)


def print_summary():
    """Print all simulation parameters and their units."""
    print(
        f"Bed: L = {BED['L']} m | eps = {BED['eps']} | rho_b = {BED['rho_b']:.0f} kg/m3"
    )
    print(
        f"Gas: u = {GAS['u']} m/s | T = {GAS['T']:.0f} K | P = {GAS['P']:.0f} Pa | y_CO2 = {GAS['y_co2']}"
    )
    print(f"Inlet CO2 concentration C0 = {C0:.2f} mol/m3")
    for name, props in MATERIALS.items():
        print(
            f"Material {name}: q_max = {props['q_max']} mol/kg | "
            f"b = {props['b']} m3/mol | k = {props['k']} 1/s ({props['note']})"
        )
    print(
        f"Numerics: N = {NUMERICS['N']} slices | rtol = {NUMERICS['rtol']} | "
        f"atol = {NUMERICS['atol']} | t_end_factor = {NUMERICS['t_end_factor']} | "
        f"threshold = {THRESHOLD * 100:.0f} %"
    )


if __name__ == "__main__":
    print_summary()
