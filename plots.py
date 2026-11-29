"""Generate all figures and run the gas-speed / tube-length sensitivity study."""

import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from config import BED, C0, GAS, MATERIALS, OUT_FIG, OUT_TAB, THRESHOLD
from metrics import breakthrough_time
from model import langmuir, simulate, stoich_time


def save_fig(fig, name):
    """Save figure as 150-dpi PNG into OUT_FIG and close it."""
    path = os.path.join(OUT_FIG, name)
    fig.savefig(path, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"Saved {path}")


def plot_breakthrough_curves():
    """Figure 1: C/C0 vs time (minutes) for A, B, C with 5% threshold and markers."""
    curves_path = os.path.join(OUT_TAB, "breakthrough_curves.csv")
    df = pd.read_csv(curves_path)
    time_min = df["time_s"].to_numpy() / 60.0

    fig, ax = plt.subplots(figsize=(8, 5))
    colors = {"A": "#1f77b4", "B": "#ff7f0e", "C": "#2ca02c"}

    for name in MATERIALS:
        y = df[f"C_C0_{name}"].to_numpy()
        ax.plot(time_min, y, label=f"Material {name}", color=colors[name], linewidth=2)

        # Find breakthrough crossing time in minutes for marker
        idx = np.where(y >= THRESHOLD)[0]
        if len(idx) > 0:
            i = int(idx[0])
            if i > 0 and y[i] != y[i - 1]:
                t_cross = time_min[i - 1] + (THRESHOLD - y[i - 1]) * (
                    time_min[i] - time_min[i - 1]
                ) / (y[i] - y[i - 1])
            else:
                t_cross = time_min[i]
            ax.plot(
                t_cross,
                THRESHOLD,
                marker="o",
                markersize=7,
                color=colors[name],
                markeredgecolor="black",
                zorder=5,
            )

    ax.axhline(
        THRESHOLD,
        color="gray",
        linestyle="--",
        linewidth=1.2,
        label=f"Breakthrough threshold ({THRESHOLD * 100:.0f}%)",
    )
    ax.set_title("CO2 Breakthrough Curves for Illustrative Materials A, B, and C")
    ax.set_xlabel("Time (minutes)")
    ax.set_ylabel("Outlet Concentration Ratio (C / C0)")
    ax.set_ylim(-0.02, 1.05)
    ax.grid(True, alpha=0.3)
    ax.legend()
    save_fig(fig, "fig1_breakthrough_curves.png")


def plot_front_profiles_A():
    """Figure 2: Gas and solid profiles along the tube for Material A at 4 times."""
    res = simulate("A")
    t_s = stoich_time("A")  # s
    mat_a = MATERIALS["A"]
    q_full = langmuir(C0, mat_a["q_max"], mat_a["b"])  # mol / kg

    fractions = [0.25, 0.50, 0.75, 1.00]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 4.5), sharey=True)

    for frac in fractions:
        t_target = frac * t_s
        row = int(np.argmin(np.abs(res["t"] - t_target)))
        t_actual_min = res["t"][row] / 60.0
        label = f"{int(frac * 100)}% t_stoich ({t_actual_min:.1f} min)"

        ax1.plot(res["z"], res["c"][row] / C0, linewidth=2, label=label)
        ax2.plot(res["z"], res["q"][row] / q_full, linewidth=2, label=label)

    ax1.set_title("Gas Phase CO2 Profile (Material A)")
    ax1.set_xlabel("Axial Position z (m)")
    ax1.set_ylabel("Normalized Gas Concentration (c / C0)")
    ax1.set_ylim(-0.02, 1.05)
    ax1.grid(True, alpha=0.3)
    ax1.legend(fontsize=8)

    ax2.set_title("Solid Loading Profile (Material A)")
    ax2.set_xlabel("Axial Position z (m)")
    ax2.set_ylabel("Normalized Solid Loading (q / q_full)")
    ax2.grid(True, alpha=0.3)
    ax2.legend(fontsize=8)

    fig.suptitle("CO2 Adsorption Front Moving Through the Tube (Material A)", y=1.02)
    fig.tight_layout()
    save_fig(fig, "fig2_front_profiles_A.png")


def run_sensitivity_study():
    """Vary gas speed u and tube length L one at a time; save sensitivity_study.csv."""
    rows = []

    # 1. Gas speed study (m/s)
    u_values = [0.025, 0.05, 0.10]
    for u_val in u_values:
        gas_mod = {**GAS, "u": u_val}
        for name in MATERIALS:
            res = simulate(name, bed=BED, gas=gas_mod, t_end=None)
            t_break_min = breakthrough_time(res, THRESHOLD) / 60.0
            rows.append(
                {
                    "study": "gas_speed_m_s",
                    "value": u_val,
                    "material": name,
                    "t_break_min": t_break_min,
                }
            )

    # 2. Tube length study (m)
    l_values = [0.1, 0.2, 0.4]
    for l_val in l_values:
        bed_mod = {**BED, "L": l_val}
        for name in MATERIALS:
            res = simulate(name, bed=bed_mod, gas=GAS, t_end=None)
            t_break_min = breakthrough_time(res, THRESHOLD) / 60.0
            rows.append(
                {
                    "study": "tube_length_m",
                    "value": l_val,
                    "material": name,
                    "t_break_min": t_break_min,
                }
            )

    df = pd.DataFrame(rows)
    out_path = os.path.join(OUT_TAB, "sensitivity_study.csv")
    df.to_csv(out_path, index=False)
    print(f"Saved sensitivity study ({len(df)} rows) to {out_path}")
    return df


def plot_sensitivity_studies(df):
    """Figures 3 & 4: Breakthrough time vs gas speed and vs tube length."""
    colors = {"A": "#1f77b4", "B": "#ff7f0e", "C": "#2ca02c"}

    # Figure 3: Gas speed study
    fig3, ax3 = plt.subplots(figsize=(7, 4.5))
    sub_u = df[df["study"] == "gas_speed_m_s"]
    for name in MATERIALS:
        mat_df = sub_u[sub_u["material"] == name].sort_values("value")
        ax3.plot(
            mat_df["value"],
            mat_df["t_break_min"],
            marker="o",
            linewidth=2,
            color=colors[name],
            label=f"Material {name}",
        )
    ax3.set_title("Effect of Gas Speed on Breakthrough Time")
    ax3.set_xlabel("Interstitial Gas Speed u (m/s)")
    ax3.set_ylabel("Breakthrough Time (minutes)")
    ax3.grid(True, alpha=0.3)
    ax3.legend()
    save_fig(fig3, "fig3_gas_speed_study.png")

    # Figure 4: Tube length study
    fig4, ax4 = plt.subplots(figsize=(7, 4.5))
    sub_l = df[df["study"] == "tube_length_m"]
    for name in MATERIALS:
        mat_df = sub_l[sub_l["material"] == name].sort_values("value")
        ax4.plot(
            mat_df["value"],
            mat_df["t_break_min"],
            marker="o",
            linewidth=2,
            color=colors[name],
            label=f"Material {name}",
        )
    ax4.set_title("Effect of Tube Length on Breakthrough Time")
    ax4.set_xlabel("Tube Length L (m)")
    ax4.set_ylabel("Breakthrough Time (minutes)")
    ax4.grid(True, alpha=0.3)
    ax4.legend()
    save_fig(fig4, "fig4_tube_length_study.png")


def main():
    plot_breakthrough_curves()
    plot_front_profiles_A()
    sens_df = run_sensitivity_study()
    plot_sensitivity_studies(sens_df)


if __name__ == "__main__":
    main()
