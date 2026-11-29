/**
 * Validation checks for the CO2 fixed-bed breakthrough simulation.
 * Mirrors checks.py.
 */

import {
  type BedConfig,
  type GasConfig,
  inletConcentration,
  type MaterialId,
  type MaterialsMap,
  type NumericsConfig,
} from './config';
import { timeAtLevel } from './metrics';
import { langmuir, simulate, stoichTime } from './model';

export type CheckStatus = 'PASS' | 'FAIL' | 'INFO';

export interface ValidationCheckRow {
  check: string;
  material: string;
  value: string;
  rule: string;
  result: CheckStatus;
}

function trapz(y: Float64Array, x: Float64Array): number {
  let sum = 0.0;
  for (let i = 1; i < x.length; i++) {
    sum += 0.5 * (y[i] + y[i - 1]) * (x[i] - x[i - 1]);
  }
  return sum;
}

export function runValidationChecks(
  bed: BedConfig,
  gas: GasConfig,
  materials: MaterialsMap,
  numerics: NumericsConfig,
): ValidationCheckRow[] {
  const results: ValidationCheckRow[] = [];
  const c0 = inletConcentration(gas);
  const matKeys: MaterialId[] = ['A', 'B', 'C'];

  // Check 1: No adsorption (inert)
  const noAds = { q_max: 0.0, b: 0.0, k: 0.0, note: 'inert' };
  const expected = bed.L / gas.u;
  const res1 = simulate('inert', noAds, {
    bed,
    gas,
    numerics,
    tEnd: Math.max(20.0, 5.0 * expected),
    nPoints: 2000,
    storeFullProfiles: false,
  });
  const tHalf = timeAtLevel(res1.t, res1.cOut, c0, 0.5);
  const relErr1 = Math.abs(tHalf - expected) / expected;
  results.push({
    check: 'Check 1 No adsorption',
    material: 'inert',
    value: `50% reached at ${tHalf.toFixed(2)} s (expected ${expected.toFixed(2)} s, err ${(relErr1 * 100).toFixed(2)}%)`,
    rule: 'within 5% of L/u',
    result: relErr1 <= 0.05 ? 'PASS' : 'FAIL',
  });

  // Pre-run A, B, C at nPoints=2000 for Checks 2, 3, 4
  const fullRuns = matKeys.map((name) => ({
    name,
    mat: materials[name],
    res: simulate(name, materials[name], {
      bed,
      gas,
      numerics,
      nPoints: 2000,
      storeFullProfiles: true,
    }),
  }));

  // Check 2: Global mass balance
  for (const { name, res } of fullRuns) {
    const tEnd = res.t[res.t.length - 1];
    const dz = res.bed.L / res.N;
    const molesIn = res.bed.eps * res.gas.u * c0 * tEnd;
    const molesOut = res.bed.eps * res.gas.u * trapz(res.cOut, res.t);

    const lastC = res.c[res.c.length - 1];
    const lastQ = res.q[res.q.length - 1];
    let sumC = 0;
    let sumQ = 0;
    for (let i = 0; i < res.N; i++) {
      sumC += lastC[i];
      sumQ += lastQ[i];
    }
    const molesGas = res.bed.eps * dz * sumC;
    const molesSolid = res.bed.rho_b * dz * sumQ;

    const relErr = (molesIn - molesOut - molesGas - molesSolid) / molesIn;
    results.push({
      check: 'Check 2 Mass balance',
      material: name,
      value: `error ${(Math.abs(relErr) * 100).toFixed(3)}%`,
      rule: 'abs(error) < 1%',
      result: Math.abs(relErr) < 0.01 ? 'PASS' : 'FAIL',
    });
  }

  // Check 3: Full at the end
  for (const { name, mat, res } of fullRuns) {
    const cRatioEnd = res.cOut[res.cOut.length - 1] / c0;
    const qStar = langmuir(c0, mat.q_max, mat.b);
    const lastQ = res.q[res.q.length - 1];
    let maxQErr = 0;
    for (let i = 0; i < res.N; i++) {
      const err = Math.abs(lastQ[i] - qStar) / qStar;
      if (err > maxQErr) maxQErr = err;
    }
    const passed = cRatioEnd >= 0.99 && maxQErr < 0.01;
    results.push({
      check: 'Check 3 Full at the end',
      material: name,
      value: `C/C0 = ${cRatioEnd.toFixed(4)}, max q err = ${(maxQErr * 100).toFixed(3)}%`,
      rule: 'C/C0 >= 0.99 and q within 1% of q*',
      result: passed ? 'PASS' : 'FAIL',
    });
  }

  // Check 4: Ideal filling time (area above breakthrough curve vs stoich_time)
  for (const { name, mat, res } of fullRuns) {
    const oneMinusNorm = new Float64Array(res.t.length);
    for (let i = 0; i < res.t.length; i++) {
      oneMinusNorm[i] = 1.0 - res.cOut[i] / c0;
    }
    const area = trapz(oneMinusNorm, res.t);
    const tS = stoichTime(mat, bed, gas);
    const relErr = Math.abs(area - tS) / tS;
    results.push({
      check: 'Check 4 Ideal filling time',
      material: name,
      value: `stoich ${tS.toFixed(1)} s vs area ${area.toFixed(1)} s (${(relErr * 100).toFixed(2)}%)`,
      rule: 'within 1% of stoich_time',
      result: relErr < 0.01 ? 'PASS' : 'FAIL',
    });
  }

  // Check 5: Grid convergence N=100 vs N=200 for Material A
  const tEndA = numerics.t_end_factor * stoichTime(materials.A, bed, gas);
  const res100 = simulate('A', materials.A, {
    bed,
    gas,
    numerics,
    N: 100,
    tEnd: tEndA,
    nPoints: 600,
    storeFullProfiles: false,
  });
  const res200 = simulate('A', materials.A, {
    bed,
    gas,
    numerics,
    N: 200,
    tEnd: tEndA,
    nPoints: 600,
    storeFullProfiles: false,
  });
  let maxDiff = 0;
  for (let i = 0; i < res100.cOut.length; i++) {
    const diff = Math.abs(res100.cOut[i] - res200.cOut[i]) / c0;
    if (diff > maxDiff) maxDiff = diff;
  }
  results.push({
    check: 'Check 5 Grid N=100 vs N=200',
    material: 'A',
    value: `largest difference = ${maxDiff.toFixed(4)}`,
    rule: 'INFO (< 0.05 means N=100 is fine)',
    result: 'INFO',
  });

  return results;
}
