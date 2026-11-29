import React from 'react';
import {
  type BedConfig,
  type GasConfig,
  inletConcentration,
  type MaterialsMap,
  type NumericsConfig,
} from '../simulation/config';
import { type ValidationCheckRow } from '../simulation/checks';
import { type RunAllOutput } from '../simulation/runner';

interface ReportViewProps {
  bed: BedConfig;
  gas: GasConfig;
  materials: MaterialsMap;
  numerics: NumericsConfig;
  threshold: number;
  output: RunAllOutput;
  checks: ValidationCheckRow[];
}

export const ReportView: React.FC<ReportViewProps> = ({
  bed,
  gas,
  materials,
  numerics,
  threshold,
  output,
  checks,
}) => {
  const c0 = inletConcentration(gas);
  const winner = output.comparisons[0];

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-xs space-y-6 text-sm text-slate-700 leading-relaxed max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          CO2 Fixed-Bed Breakthrough Simulation Report
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Live summary synchronized with current simulation parameters and outputs
        </p>
      </div>

      <section className="space-y-2">
        <h3 className="text-base font-semibold text-slate-900">1. Goal</h3>
        <p>
          This simulation models a 1-D fixed-bed adsorption column to determine how long an adsorbent-filled tube captures CO2 before outlet concentration reaches the {(threshold * 100).toFixed(0)}% breakthrough threshold. By solving the governing mass-balance and uptake equations numerically, it generates breakthrough curves and ranks candidate materials (A, B, and C) on breakthrough time and bed utilization.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold text-slate-900">
          2. Model and Assumptions
        </h3>
        <p>
          The simulation tracks two quantities across <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">N = {numerics.N}</code> axial slices over time: gas-phase CO2 concentration <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">c</code> (mol/m³) and solid-phase CO2 loading <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">q</code> (mol/kg).
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Gas balance:</strong> Convective plug-flow transport using first-order upwind finite differences coupled with solid uptake rate.
          </li>
          <li>
            <strong>Solid uptake (LDF):</strong> <code className="font-mono text-xs">dq/dt = k · (q* - q)</code> with mass-transfer coefficient <code className="font-mono text-xs">k</code> (1/s).
          </li>
          <li>
            <strong>Isotherm (Langmuir):</strong> <code className="font-mono text-xs">q*(c) = q_max · b · c / (1 + b · c)</code>.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold text-slate-900">3. Current Parameters</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono bg-slate-50 p-3 rounded border border-slate-200">
          <div>
            Bed: L = {bed.L} m | eps = {bed.eps} | rho_b = {bed.rho_b} kg/m³
          </div>
          <div>
            Gas: u = {gas.u} m/s | T = {gas.T} K | P = {gas.P} Pa | y_CO2 = {gas.y_co2} (C0 = {c0.toFixed(2)} mol/m³)
          </div>
          <div>
            Material A: q_max={materials.A.q_max}, b={materials.A.b}, k={materials.A.k}
          </div>
          <div>
            Material B: q_max={materials.B.q_max}, b={materials.B.b}, k={materials.B.k}
          </div>
          <div>
            Material C: q_max={materials.C.q_max}, b={materials.C.b}, k={materials.C.k}
          </div>
          <div>
            Numerics: N={numerics.N}, rtol={numerics.rtol}, atol={numerics.atol}
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold text-slate-900">
          4. Validation & Results
        </h3>
        <p>
          All {checks.filter((c) => c.result === 'PASS').length} pass/fail validation checks succeeded ({checks.filter((c) => c.result === 'FAIL').length} failures). Under current conditions, <strong>Material {winner.material}</strong> ranks #1 with a breakthrough time of <strong>{winner.t_break_min.toFixed(2)} min</strong>, bed utilization of <strong>{winner.utilization_pct.toFixed(2)}%</strong>, and front spread of <strong>{winner.front_spread_min.toFixed(2)} min</strong>.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold text-slate-900">
          5. What Is Not Included (Model Limitations)
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>Heat of adsorption and temperature changes (non-isothermal effects).</li>
          <li>Pressure drop along the column.</li>
          <li>Competitive adsorption from N2 or H2O.</li>
          <li>Real measured material parameters (values are illustrative examples).</li>
          <li>Bed regeneration and cyclic operation.</li>
        </ul>
      </section>
    </div>
  );
};
