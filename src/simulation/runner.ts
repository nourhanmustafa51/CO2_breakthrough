/**
 * Runner orchestrating material comparison, breakthrough curves,
 * axial front profiles, and parameter sensitivity studies.
 * Mirrors run_all.py and plots.py computations.
 */

import {
  type BedConfig,
  type GasConfig,
  type MaterialId,
  type MaterialsMap,
  type NumericsConfig,
} from './config';
import { breakthroughTime, type MaterialSummary, summarize } from './metrics';
import { simulate, type SimulationResult, stoichTime } from './model';

export interface BreakthroughPoint {
  time_s: number;
  time_min: number;
  A: number;
  B: number;
  C: number;
}

export interface RunAllOutput {
  curves: BreakthroughPoint[];
  comparisons: MaterialSummary[];
  individualResults: Record<MaterialId, SimulationResult>;
}

export interface SensitivityRow {
  study: 'gas_speed_m_s' | 'tube_length_m';
  value: number;
  material: MaterialId;
  t_break_min: number;
}

export function runAllMaterials(
  bed: BedConfig,
  gas: GasConfig,
  materials: MaterialsMap,
  numerics: NumericsConfig,
  threshold: number,
): RunAllOutput {
  const matKeys: MaterialId[] = ['A', 'B', 'C'];

  const maxStoich = Math.max(
    ...matKeys.map((name) => stoichTime(materials[name], bed, gas)),
  );
  const commonTEnd = numerics.t_end_factor * maxStoich;

  const commonRuns = {} as Record<MaterialId, SimulationResult>;
  const individualResults = {} as Record<MaterialId, SimulationResult>;
  const rawSummaries: Omit<MaterialSummary, 'rank'>[] = [];

  for (const name of matKeys) {
    const resCommon = simulate(name, materials[name], {
      bed,
      gas,
      numerics,
      tEnd: commonTEnd,
      nPoints: 1000,
      storeFullProfiles: true,
    });
    commonRuns[name] = resCommon;
    rawSummaries.push(summarize(resCommon, threshold));

    // Also run individual tEnd for Figure 2 front profiles (matches plots.py simulate("A"))
    individualResults[name] = simulate(name, materials[name], {
      bed,
      gas,
      numerics,
      nPoints: 600,
      storeFullProfiles: true,
    });
  }

  // Rank by longest breakthrough time (1 = best)
  const sortedByBreak = [...rawSummaries].sort((a, b) => {
    const aVal = Number.isNaN(a.t_break_min) ? -Infinity : a.t_break_min;
    const bVal = Number.isNaN(b.t_break_min) ? -Infinity : b.t_break_min;
    return bVal - aVal;
  });

  const comparisons: MaterialSummary[] = sortedByBreak.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));

  const tAxis = commonRuns.A.t;
  const c0 = commonRuns.A.c0;
  const curves: BreakthroughPoint[] = new Array(tAxis.length);
  for (let i = 0; i < tAxis.length; i++) {
    curves[i] = {
      time_s: tAxis[i],
      time_min: tAxis[i] / 60.0,
      A: commonRuns.A.cOut[i] / c0,
      B: commonRuns.B.cOut[i] / c0,
      C: commonRuns.C.cOut[i] / c0,
    };
  }

  return {
    curves,
    comparisons,
    individualResults,
  };
}

export function runSensitivityStudy(
  bed: BedConfig,
  gas: GasConfig,
  materials: MaterialsMap,
  numerics: NumericsConfig,
  threshold: number,
): SensitivityRow[] {
  const matKeys: MaterialId[] = ['A', 'B', 'C'];
  const rows: SensitivityRow[] = [];

  // 1. Gas speed study (m/s)
  const uValues = [0.025, 0.05, 0.1];
  for (const uVal of uValues) {
    const gasMod: GasConfig = { ...gas, u: uVal };
    for (const name of matKeys) {
      const res = simulate(name, materials[name], {
        bed,
        gas: gasMod,
        numerics,
        nPoints: 600,
        storeFullProfiles: false,
      });
      const tBreakMin = breakthroughTime(res, threshold) / 60.0;
      rows.push({
        study: 'gas_speed_m_s',
        value: uVal,
        material: name,
        t_break_min: tBreakMin,
      });
    }
  }

  // 2. Tube length study (m)
  const lValues = [0.1, 0.2, 0.4];
  for (const lVal of lValues) {
    const bedMod: BedConfig = { ...bed, L: lVal };
    for (const name of matKeys) {
      const res = simulate(name, materials[name], {
        bed: bedMod,
        gas,
        numerics,
        nPoints: 600,
        storeFullProfiles: false,
      });
      const tBreakMin = breakthroughTime(res, threshold) / 60.0;
      rows.push({
        study: 'tube_length_m',
        value: lVal,
        material: name,
        t_break_min: tBreakMin,
      });
    }
  }

  return rows;
}

export function buildCsv(
  headers: string[],
  rows: (string | number)[][],
): string {
  const escape = (val: string | number): string => {
    const s = String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  return [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');
}
