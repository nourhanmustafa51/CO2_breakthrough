# CO2 Fixed-Bed Breakthrough Simulation Report

## 1. Goal

This project simulates a 1-D fixed-bed adsorption column in Python to determine how long an adsorbent-filled tube captures CO2 before outlet concentration reaches the 5% breakthrough threshold. By solving the governing mass-balance and uptake equations numerically, the simulation generates breakthrough curves and ranks three candidate materials (A, B, and C) on breakthrough time and bed utilization.

## 2. Model and Assumptions

The simulation tracks two quantities across `N = 100` axial slices over time: gas-phase CO2 concentration `c` (mol/m³) and solid-phase CO2 loading `q` (mol/kg). Three coupled equations govern the column:

1. **Gas balance:** CO2 concentration in each slice changes due to convective inflow from the upstream slice, outflow to the downstream slice, and mass transfer onto the solid adsorbent.
2. **Solid uptake (LDF):** The solid loading approaches equilibrium at a rate proportional to the driving force `(q* - q)` with rate constant `k` (1/s).
3. **Isotherm (Langmuir):** The equilibrium loading `q*` at a given gas concentration `c` is given by `q_max * b * c / (1 + b * c)`.

**Assumptions:**
- Plug flow with no explicit axial dispersion (the first-order upwind scheme introduces minor numerical dispersion).
- Isothermal and isobaric operation along the entire column.
- Single-component adsorption of CO2 from an inert carrier gas at constant interstitial speed `u`.
- Clean initial bed (`c = 0`, `q = 0` at `t = 0`) with constant inlet concentration `C0` for `t > 0`.

## 3. Parameters

All parameters are stored in `config.py`. **The results show how the method works; they are not measurements of real materials.**

| Group | Symbol | Meaning | Unit | Value |
| :--- | :--- | :--- | :--- | :--- |
| Bed | `L` | Tube length | m | 0.2 |
| Bed | `eps` | Void fraction | - | 0.4 |
| Bed | `rho_b` | Adsorbent bulk density | kg/m³ | 600.0 |
| Gas | `u` | Interstitial gas speed | m/s | 0.05 |
| Gas | `T` | Temperature | K | 298.0 |
| Gas | `P` | Pressure | Pa | 100000 |
| Gas | `y_co2` | Inlet CO2 mole fraction | - | 0.15 |
| Gas | `C0` | Inlet CO2 concentration (calculated) | mol/m³ | 6.05 |
| Material A | `q_max`, `b`, `k` | Balanced | mol/kg, m³/mol, 1/s | 3.0, 0.33, 0.05 |
| Material B | `q_max`, `b`, `k` | High capacity, weak grip | mol/kg, m³/mol, 1/s | 5.0, 0.05, 0.05 |
| Material C | `q_max`, `b`, `k` | Strong grip, low capacity, slow | mol/kg, m³/mol, 1/s | 2.0, 1.0, 0.02 |
| Numerics | `N`, `rtol`, `atol` | Axial slices & solver tolerances | - | 100, 1e-6, 1e-9 |
| Results | `THRESHOLD` | Breakthrough criterion (`C/C0`) | - | 0.05 (5%) |

## 4. Validation

Five validation checks were run in `checks.py` and saved to `outputs/tables/validation_checks.csv`:

| Check | Material | Result | Measured Value | What It Proves |
| :--- | :--- | :--- | :--- | :--- |
| 1. No adsorption | Inert | PASS | 50% at 3.99 s (expected 4.00 s, err 0.33%) | Convective gas transport travels at the correct speed `u`. |
| 2. Mass balance | A, B, C | PASS | Error 0.000% for all three | CO2 entering equals CO2 leaving plus CO2 accumulated; no mass is lost or created. |
| 3. Full at the end | A, B, C | PASS | `C/C0 >= 0.9991`, `q` err `<= 0.089%` | The bed reaches the exact Langmuir equilibrium predicted at `C0`. |
| 4. Ideal filling time | A, B, C | PASS | Error `<= 0.01%` vs. `stoich_time` | The integral area above the breakthrough curve matches the analytical stoichiometric time. |
| 5. Grid check | A | INFO | Max diff `0.0443` (`N=100` vs `N=200`) | Difference is below `0.05`, confirming `N = 100` is sufficient. |

## 5. Results

The comparison table (`outputs/tables/material_comparison.csv`) ranks the materials by breakthrough time (`t_break_min` at the 5% threshold):

| Rank | Material | `t_break_min` (min) | `t_95_min` (min) | `front_spread_min` (min) | `q_at_break` (mol/kg) | `q_full` (mol/kg) | `utilization_pct` (%) | `t_stoich_min` (min) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | A | 31.80 | 34.60 | 2.79 | 1.92 | 2.00 | 96.06 | 33.09 |
| 2 | C | 27.01 | 30.61 | 3.60 | 1.63 | 1.72 | 94.98 | 28.42 |
| 3 | B | 15.40 | 23.41 | 8.00 | 0.93 | 1.16 | 79.70 | 19.26 |

See `outputs/figures/fig1_breakthrough_curves.png` and `outputs/figures/fig2_front_profiles_A.png`.

In the model, Material A kept CO2 inside the tube the longest (breakthrough at 31.80 minutes, with 96.06% of its equilibrium capacity utilized and the sharpest front spread of 2.79 minutes). Material C ranked second (27.01 minutes): although it has a strong grip (`b = 1.0`), its lower maximum capacity (`q_max = 2.0`) and slower uptake (`k = 0.02`) caused earlier breakthrough than A. Material B leaked first (15.40 minutes, 79.70% utilization, wide 8.00-minute front spread) because despite its high theoretical `q_max = 5.0`, its weak affinity (`b = 0.05`) limits its actual loading at `C0 = 6.05 mol/m³` to only `1.16 mol/kg`. These materials are illustrative examples, so the result shows how the method works and is not a measurement of real materials.

## 6. Sensitivity Study

One-at-a-time parameter sweeps were saved to `outputs/tables/sensitivity_study.csv` and plotted in `fig3_gas_speed_study.png` and `fig4_tube_length_study.png`:

- **Gas speed (`u = 0.025, 0.05, 0.10 m/s`):** Doubling `u` roughly halves breakthrough time across all materials (e.g., Material A drops from `64.42 min` at `0.025 m/s`, to `31.80 min` at `0.05 m/s`, to `15.50 min` at `0.10 m/s`), because faster gas reduces residence time.
- **Tube length (`L = 0.1, 0.2, 0.4 m`):** Doubling `L` roughly doubles breakthrough time (e.g., Material A increases from `15.50 min` at `0.1 m`, to `31.80 min` at `0.2 m`, to `64.42 min` at `0.4 m`), because more adsorbent mass is available in the column.

## 7. Limitations

- **Not included in the physics:** Heat of adsorption and temperature changes, pressure drop along the tube, competitive adsorption from N2 or water, real measured adsorbent parameters, and regeneration/cyclic operation.
- **Unspecified project/course items:** Any specific instructor rubric, required report/slide formatting, or reference paper wording was not provided and should be confirmed before final submission.

## 8. Conclusion

The 1-D fixed-bed CO2 breakthrough simulation passed all mass-balance, transport, equilibrium, and grid-convergence checks. Among the three illustrative materials, Material A achieved the longest breakthrough time (31.80 min) and highest bed utilization (96.06%) due to its balanced capacity, affinity, and kinetics. Sensitivity runs confirmed physically consistent scaling: breakthrough time increases roughly linearly with tube length and inversely with gas speed.
