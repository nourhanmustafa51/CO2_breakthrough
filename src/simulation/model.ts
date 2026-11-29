/**
 * Core 1-D fixed-bed CO2 adsorption simulation.
 *
 * Solves the plug-flow mass balance with linear driving force (LDF) kinetics
 * and a Langmuir adsorption isotherm using an adaptive L-stable TR-BDF2 solver
 * with exact closed-form slice-by-slice implicit stage resolution in O(N).
 */

import {
  type BedConfig,
  DEFAULT_BED,
  DEFAULT_GAS,
  DEFAULT_NUMERICS,
  type GasConfig,
  inletConcentration,
  type MaterialProps,
  type NumericsConfig,
} from './config';

export interface SimulationResult {
  t: Float64Array;       // s (nPoints)
  z: Float64Array;       // m (N)
  c: Float64Array[];     // mol / m^3 (nPoints rows of length N)
  q: Float64Array[];     // mol / kg (nPoints rows of length N)
  cOut: Float64Array;    // mol / m^3 (nPoints)
  c0: number;            // mol / m^3
  materialName: string;
  material: MaterialProps;
  bed: BedConfig;
  gas: GasConfig;
  N: number;
}

export function langmuir(c: number, qMax: number, b: number): number {
  return (qMax * b * c) / (1.0 + b * c);
}

export function stoichTime(
  material: MaterialProps,
  bed: BedConfig = DEFAULT_BED,
  gas: GasConfig = DEFAULT_GAS,
): number {
  const c0 = inletConcentration(gas);
  const qStarInlet = langmuir(c0, material.q_max, material.b);
  return (
    (bed.L / gas.u) *
    (1.0 + (bed.rho_b * qStarInlet) / (bed.eps * c0))
  );
}

function evalRhs(
  y: Float64Array,
  out: Float64Array,
  N: number,
  uOverDz: number,
  rhoOverEps: number,
  c0: number,
  qMax: number,
  b: number,
  k: number,
): void {
  for (let i = 0; i < N; i++) {
    const ci = y[i];
    const qi = y[N + i];
    const cLeft = i === 0 ? c0 : y[i - 1];
    const qStar = (qMax * b * ci) / (1.0 + b * ci);
    const dqDt = k * (qStar - qi);
    out[N + i] = dqDt;
    out[i] = -uOverDz * (ci - cLeft) - rhoOverEps * dqDt;
  }
}

/**
 * Solve y - alpha * f(y) = rhs analytically slice-by-slice in O(N).
 * Returns false if discriminant < 0 or concentration goes invalid (caller halves h).
 */
function solveImplicitStage(
  rhs: Float64Array,
  out: Float64Array,
  N: number,
  alpha: number,
  uOverDz: number,
  rhoOverEps: number,
  c0: number,
  qMax: number,
  b: number,
  k: number,
  atol: number,
): boolean {
  const A = 1.0 + alpha * uOverDz;
  const alphaU = alpha * uOverDz;
  const denomK = 1.0 + alpha * k;
  const B = (alpha * rhoOverEps * k) / denomK;
  const BqMaxb = B * qMax * b;
  const twoAb = 2.0 * A * b;
  const fourAb = 4.0 * A * b;

  let cLeft = c0;
  for (let i = 0; i < N; i++) {
    const rhsC = rhs[i];
    const rhsQ = rhs[N + i];
    const D = rhsC + alphaU * cLeft + B * rhsQ;

    let ci: number;
    if (b <= 0.0 || BqMaxb <= 0.0) {
      ci = D / A;
    } else if (D === 0.0) {
      ci = 0.0;
    } else {
      const p = A + BqMaxb - b * D;
      const disc = p * p + fourAb * D;
      if (disc < 0.0) {
        return false;
      }
      const sqrtDisc = Math.sqrt(disc);
      if (p >= 0.0) {
        ci = (2.0 * D) / (p + sqrtDisc);
      } else {
        ci = (-p + sqrtDisc) / twoAb;
      }
      if (1.0 + b * ci <= 1e-12 || ci < -10.0 * atol) {
        return false;
      }
    }

    const qStar = (qMax * b * ci) / (1.0 + b * ci);
    const qi = (rhsQ + alpha * k * qStar) / denomK;

    out[i] = ci;
    out[N + i] = qi;
    cLeft = ci;
  }

  return true;
}

const GAMMA = 2.0 - Math.SQRT2;
const D_FACTOR = GAMMA / 2.0;
const C1_BDF = 1.0 / (GAMMA * (2.0 - GAMMA));
const C0_BDF = -((1.0 - GAMMA) * (1.0 - GAMMA)) / (GAMMA * (2.0 - GAMMA));

const B1 = 1.0 / (2.0 * (2.0 - GAMMA));
const B2 = B1;
const B3 = D_FACTOR;

const BH2 = 1.0 / (6.0 * GAMMA * (1.0 - GAMMA));
const BH3 = 0.5 - GAMMA * BH2;
const BH1 = 1.0 - BH2 - BH3;

const E1 = B1 - BH1;
const E2 = B2 - BH2;
const E3 = B3 - BH3;

export interface SimulateOptions {
  bed?: BedConfig;
  gas?: GasConfig;
  N?: number;
  tEnd?: number;
  nPoints?: number;
  numerics?: NumericsConfig;
  storeFullProfiles?: boolean;
}

export function simulate(
  materialName: string,
  material: MaterialProps,
  options: SimulateOptions = {},
): SimulationResult {
  const bed = options.bed ?? DEFAULT_BED;
  const gas = options.gas ?? DEFAULT_GAS;
  const numerics = options.numerics ?? DEFAULT_NUMERICS;
  const N = options.N ?? numerics.N;
  const nPoints = options.nPoints ?? 600;
  const storeFullProfiles = options.storeFullProfiles ?? true;

  const tEnd =
    options.tEnd ?? numerics.t_end_factor * stoichTime(material, bed, gas);

  const c0 = inletConcentration(gas);
  const dz = bed.L / N;
  const uOverDz = gas.u / dz;
  const rhoOverEps = bed.rho_b / bed.eps;
  const { q_max: qMax, b, k } = material;
  const { rtol, atol } = numerics;

  const size = 2 * N;
  const tEval = new Float64Array(nPoints);
  for (let idx = 0; idx < nPoints; idx++) {
    tEval[idx] = nPoints > 1 ? (idx * tEnd) / (nPoints - 1) : 0.0;
  }

  const z = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    z[i] = (i + 0.5) * dz;
  }

  const cOut = new Float64Array(nPoints);
  const cHist: Float64Array[] = storeFullProfiles ? new Array(nPoints) : [];
  const qHist: Float64Array[] = storeFullProfiles ? new Array(nPoints) : [];

  // Record t = 0 initial condition (clean tube c = 0, q = 0)
  if (storeFullProfiles) {
    cHist[0] = new Float64Array(N);
    qHist[0] = new Float64Array(N);
  }
  cOut[0] = 0.0;

  let evalIdx = 1;
  while (evalIdx < nPoints && tEval[evalIdx] <= 0.0) {
    if (storeFullProfiles) {
      cHist[evalIdx] = new Float64Array(N);
      qHist[evalIdx] = new Float64Array(N);
    }
    cOut[evalIdx] = 0.0;
    evalIdx++;
  }

  const y = new Float64Array(size);
  const k1 = new Float64Array(size);
  const rhs1 = new Float64Array(size);
  const y1 = new Float64Array(size);
  const k2 = new Float64Array(size);
  const rhs2 = new Float64Array(size);
  const y2 = new Float64Array(size);
  const k3 = new Float64Array(size);

  evalRhs(y, k1, N, uOverDz, rhoOverEps, c0, qMax, b, k);

  let t = 0.0;
  // Conservative initial step capturing initial convective transient
  let h = Math.min(tEnd * 1e-4, 0.05 / Math.max(uOverDz, 1.0), 0.05);
  if (h <= 0 || !Number.isFinite(h)) {
    h = 1e-4;
  }
  const hMin = 1e-12;
  const hMax = Math.max(tEnd / 20.0, 1e-3);

  let steps = 0;
  const maxSteps = 200000;

  while (t < tEnd && evalIdx < nPoints && steps < maxSteps) {
    steps++;
    if (t + h > tEnd) {
      h = tEnd - t;
    }

    const alpha = D_FACTOR * h;

    // Stage 1: Trapezoidal step to t + gamma*h
    for (let i = 0; i < size; i++) {
      rhs1[i] = y[i] + alpha * k1[i];
    }
    if (
      !solveImplicitStage(
        rhs1,
        y1,
        N,
        alpha,
        uOverDz,
        rhoOverEps,
        c0,
        qMax,
        b,
        k,
        atol,
      )
    ) {
      h = Math.max(hMin, h * 0.5);
      continue;
    }
    evalRhs(y1, k2, N, uOverDz, rhoOverEps, c0, qMax, b, k);

    // Stage 2: BDF2 step to t + h
    for (let i = 0; i < size; i++) {
      rhs2[i] = C1_BDF * y1[i] + C0_BDF * y[i];
    }
    if (
      !solveImplicitStage(
        rhs2,
        y2,
        N,
        alpha,
        uOverDz,
        rhoOverEps,
        c0,
        qMax,
        b,
        k,
        atol,
      )
    ) {
      h = Math.max(hMin, h * 0.5);
      continue;
    }
    evalRhs(y2, k3, N, uOverDz, rhoOverEps, c0, qMax, b, k);

    // Embedded 3rd-order error norm
    let errSqSum = 0.0;
    for (let i = 0; i < size; i++) {
      const err = h * (E1 * k1[i] + E2 * k2[i] + E3 * k3[i]);
      const scale = atol + rtol * Math.max(Math.abs(y[i]), Math.abs(y2[i]));
      const ratio = err / scale;
      errSqSum += ratio * ratio;
    }
    const errNorm = Math.sqrt(errSqSum / size);

    if (errNorm <= 1.0 || h <= hMin * 1.01) {
      const tNext = t + h;

      // Dense output via cubic Hermite interpolation on [t, tNext]
      while (evalIdx < nPoints && tEval[evalIdx] <= tNext + 1e-12) {
        const s = Math.min(1.0, Math.max(0.0, (tEval[evalIdx] - t) / h));
        const s2 = s * s;
        const s3 = s2 * s;
        const h00 = 2.0 * s3 - 3.0 * s2 + 1.0;
        const h10 = s3 - 2.0 * s2 + s;
        const h01 = -2.0 * s3 + 3.0 * s2;
        const h11 = s3 - s2;

        if (storeFullProfiles) {
          const cRow = new Float64Array(N);
          const qRow = new Float64Array(N);
          for (let i = 0; i < N; i++) {
            const cVal = h00 * y[i] + h10 * h * k1[i] + h01 * y2[i] + h11 * h * k3[i];
            const qVal =
              h00 * y[N + i] +
              h10 * h * k1[N + i] +
              h01 * y2[N + i] +
              h11 * h * k3[N + i];
            cRow[i] = cVal < 0 ? 0 : cVal;
            qRow[i] = qVal < 0 ? 0 : qVal;
          }
          cHist[evalIdx] = cRow;
          qHist[evalIdx] = qRow;
          cOut[evalIdx] = cRow[N - 1];
        } else {
          const idxOut = N - 1;
          const cVal =
            h00 * y[idxOut] +
            h10 * h * k1[idxOut] +
            h01 * y2[idxOut] +
            h11 * h * k3[idxOut];
          cOut[evalIdx] = cVal < 0 ? 0 : cVal;
        }
        evalIdx++;
      }

      // Advance state (FSAL: k1 <- k3)
      t = tNext;
      y.set(y2);
      k1.set(k3);

      const factor =
        errNorm > 0
          ? Math.min(5.0, Math.max(0.2, 0.9 * Math.pow(errNorm, -1.0 / 3.0)))
          : 5.0;
      h = Math.min(hMax, Math.max(hMin, h * factor));
    } else {
      const factor = Math.max(0.1, 0.9 * Math.pow(errNorm, -1.0 / 3.0));
      h = Math.max(hMin, h * factor);
    }
  }

  return {
    t: tEval,
    z,
    c: cHist,
    q: qHist,
    cOut,
    c0,
    materialName,
    material,
    bed,
    gas,
    N,
  };
}
