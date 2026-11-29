"""Run all three materials on a common time axis and save comparison tables."""

import os
import pandas as pd

from config import C0, MATERIALS, NUMERICS, OUT_TAB
from metrics import summarize
from model import simulate, stoich_time


def main():
    # One common end time so all three curves share the exact same time axis [s]
    t_end = NUMERICS["t_end_factor"] * max(stoich_time(name) for name in MATERIALS)

    curves_data = {}
    summaries = []

    for name in MATERIALS:
        res = simulate(name, t_end=t_end, n_points=1000)
        if "time_s" not in curves_data:
            curves_data["time_s"] = res["t"]
        curves_data[f"C_C0_{name}"] = res["c_out"] / C0
        summaries.append(summarize(res))

    # Save breakthrough curves table
    curves_df = pd.DataFrame(curves_data)
    curves_path = os.path.join(OUT_TAB, "breakthrough_curves.csv")
    curves_df.to_csv(curves_path, index=False)

    # Build comparison table and rank by longest breakthrough time (1 = best)
    comp_df = pd.DataFrame(summaries)
    comp_df["rank"] = comp_df["t_break_min"].rank(ascending=False, method="min").astype(int)
    comp_df = comp_df.sort_values("rank").reset_index(drop=True)

    comp_path = os.path.join(OUT_TAB, "material_comparison.csv")
    comp_df.to_csv(comp_path, index=False)

    print("Material Comparison Table (sorted by rank):")
    print(comp_df.to_string(index=False, float_format=lambda x: f"{x:.2f}"))
    print(f"\nSaved curves to {curves_path}")
    print(f"Saved comparison table to {comp_path}")


if __name__ == "__main__":
    main()
