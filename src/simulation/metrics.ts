/**
 * Metrics and summary calculations for CO2 breakthrough curves.
 * Mirrors metrics.py.
 */

import { DEFAULT_THRESHOLD } from './config';
import { langmuir, type SimulationResult, stoichTime } from './model';

export interface MaterialSummary {
  material: string;
  t_break_min: number;
  t_95_min: number;
  front_spread_min: number;
  q_at_break: number;
  q_full: number;
  utilization_pct: number;
  t_stoich_min: number;
  rank: number;
}

export function timeAtLevel(
  t: Float64Array,
  cOut: Float64Array,
  c0: number,
  level: number,
): number {
  const n = t.length;
  for (let i = 0; i < n; i++) {
    const yNorm = cOut[i] / c0;
    if (yNorm >= level) {
      if (i === 0) return t[0];
      const y0 = cOut[i - 1] / c0;
      const y1 = yNorm;
      const t0 = t[i - 1];
      const t1 = t[i];
      if (y1 === y0) return t1;
      return t0 + ((level - y0) * (t1 - t0)) / (y1 - y0);
    }
  }
  return Number.NaN;
}

export function breakthroughTime(
  result: SimulationResult,
  threshold: number = DEFAULT_THRESHOLD,
): number {
  return timeAtLevel(result.t, result.cOut, result.c0, threshold);
}

export function meanLoading(result: SimulationResult, tTarget: number): number {
  if (Number.isNaN(tTarget) || result.q.length === 0) {
    return Number.NaN;
  }
  const n = result.t.length;
  const N = result.N;

  const rowMean = (rowIdx: number): number => {
    const row = result.q[rowIdx];
    let sum = 0;
    for (let j = 0; j < N; j++) sum += row[j];
    return sum / N;
  };

  if (tTarget <= result.t[0]) return rowMean(0);
  if (tTarget >= result.t[n - 1]) return rowMean(n - 1);

  // Binary search for bracketing interval
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (result.t[mid] <= tTarget) lo = mid;
    else hi = mid;
  }

  const t0 = result.t[lo];
  const t1 = result.t[hi];
  const m0 = rowMean(lo);
  const m1 = rowMean(hi);
  if (t1 === t0) return m0;
  return m0 + ((tTarget - t0) * (m1 - m0)) / (t1 - t0);
}

export function summarize(
  result: SimulationResult,
  threshold: number = DEFAULT_THRESHOLD,
): Omit<MaterialSummary, 'rank'> {
  const tBreakS = breakthroughTime(result, threshold);
  const t95S = timeAtLevel(result.t, result.cOut, result.c0, 0.95);

  const tBreakMin = tBreakS / 60.0;
  const t95Min = t95S / 60.0;
  const frontSpreadMin = t95Min - tBreakMin;

  const qAtBreak = meanLoading(result, tBreakS);
  const qFull = langmuir(result.c0, result.material.q_max, result.material.b);
  const utilizationPct = (100.0 * qAtBreak) / qFull;
  const tStoichMin = stoichTime(result.material, result.bed, result.gas) / 60.0;

  return {
    material: result.materialName,
    t_break_min: tBreakMin,
    t_95_min: t95Min,
    front_spread_min: frontSpreadMin,
    q_at_break: qAtBreak,
    q_full: qFull,
    utilization_pct: utilizationPct,
    t_stoich_min: tStoichMin,
  };
}
