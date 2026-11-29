# CO2 Fixed-Bed Breakthrough Simulation

This project simulates a 1-D fixed-bed adsorption column in Python to predict when CO2 breaks through the outlet of an adsorbent-filled tube over time. It compares three illustrative adsorbent materials using physics-based mass-balance equations solved with SciPy, without any machine learning.

> **Note:** The results show how the method works; they are not measurements of real materials. All parameters are stored in `config.py` and can be replaced with published values without editing the simulation code.

## How to Run

From the project root (`co2_breakthrough/`):

```bash
pip install -r requirements.txt
python config.py
python model.py
python checks.py
python run_all.py
python plots.py
```

## Grid Resolution Decision

Validation Check 5 compared `N = 100` and `N = 200` axial slices for Material A and found a maximum normalized outlet difference of `0.0443` (below the `0.05` rule-of-thumb threshold), so `N = 100` is used for the main results.

## Outputs

- **Tables (`outputs/tables/`)**
  - `validation_checks.csv` — Results of all 5 validation checks (`PASS`/`FAIL`/`INFO`).
  - `breakthrough_curves.csv` — Outlet `C/C0` over a common time axis (1000 points) for Materials A, B, and C.
  - `material_comparison.csv` — Performance metrics and ranking (`1` = longest breakthrough time).
  - `sensitivity_study.csv` — Breakthrough times across 3 gas speeds and 3 tube lengths for all 3 materials (18 rows).
- **Figures (`outputs/figures/`)**
  - `model_test.png` — Quick self-test breakthrough curve for Material A.
  - `fig1_breakthrough_curves.png` — Breakthrough curves for A, B, and C with the 5% threshold.
  - `fig2_front_profiles_A.png` — Axial gas and solid profiles for Material A at 25%, 50%, 75%, and 100% of stoichiometric time.
  - `fig3_gas_speed_study.png` — Breakthrough time vs. gas speed `u`.
  - `fig4_tube_length_study.png` — Breakthrough time vs. tube length `L`.
- **Report (`report/report.md`)** — Short summary report covering model, validation, results, sensitivity, and limitations.

## Model Assumptions

- Plug-flow gas transport with no explicit axial dispersion (first-order upwind discretization introduces minor numerical smearing).
- Constant temperature and constant pressure along the tube.
- Only CO2 is adsorbed; the remainder of the gas is inert carrier gas.
- Constant interstitial gas speed `u`.
- Clean tube at `t = 0` (`c = 0`, `q = 0`) with a step change to inlet concentration `C0` for `t > 0`.
- Equilibrium follows the Langmuir isotherm and uptake kinetics follow the Linear Driving Force (LDF) model.

## What Is Not Included

- Heat of adsorption and temperature changes (non-isothermal effects).
- Pressure drop along the column.
- Competitive adsorption from N2 or H2O.
- Real measured material parameters.
- Bed regeneration and cyclic operation.
