/**
 * Central configuration for the CO2 fixed-bed breakthrough simulation.
 *
 * Mirrors config.py: all physical, material, and numerical parameters live here.
 * Note: The material and operating values below are ILLUSTRATIVE made-up
 * examples, not measurements of real materials.
 */

export const R = 8.314; // J / (mol * K)

export interface BedConfig {
  L: number;     // m (tube length)
  eps: number;   // dimensionless (empty-space / void fraction)
  rho_b: number; // kg / m^3 (adsorbent bulk mass per m^3 of tube)
}

export interface GasConfig {
  u: number;     // m / s (interstitial gas speed between pieces)
  T: number;     // K (temperature)
  P: number;     // Pa (pressure)
  y_co2: number; // dimensionless (CO2 mole fraction in incoming gas)
}

export interface MaterialProps {
  q_max: number; // mol / kg (maximum solid capacity)
  b: number;     // m^3 / mol (Langmuir affinity constant)
  k: number;     // 1 / s (linear driving force mass-transfer coefficient)
  note: string;
}

export type MaterialId = 'A' | 'B' | 'C';

export type MaterialsMap = Record<MaterialId, MaterialProps>;

export interface NumericsConfig {
  N: number;            // dimensionless (number of axial slices)
  rtol: number;         // dimensionless (relative solver tolerance)
  atol: number;         // dimensionless (absolute solver tolerance)
  t_end_factor: number; // dimensionless (multiplier on stoichiometric time)
}

export const DEFAULT_BED: BedConfig = {
  L: 0.2,
  eps: 0.4,
  rho_b: 600.0,
};

export const DEFAULT_GAS: GasConfig = {
  u: 0.05,
  T: 298.0,
  P: 1.0e5,
  y_co2: 0.15,
};

export const DEFAULT_MATERIALS: MaterialsMap = {
  A: {
    q_max: 3.0,
    b: 0.33,
    k: 0.05,
    note: 'balanced',
  },
  B: {
    q_max: 5.0,
    b: 0.05,
    k: 0.05,
    note: 'high capacity, weak grip',
  },
  C: {
    q_max: 2.0,
    b: 1.0,
    k: 0.02,
    note: 'strong grip, low capacity, slow',
  },
};

export const DEFAULT_NUMERICS: NumericsConfig = {
  N: 100,
  rtol: 1e-6,
  atol: 1e-9,
  t_end_factor: 1.5,
};

export const DEFAULT_THRESHOLD = 0.05; // 5% of inlet concentration

export const MATERIAL_COLORS: Record<MaterialId, string> = {
  A: '#1f77b4',
  B: '#ff7f0e',
  C: '#2ca02c',
};

export function inletConcentration(gas: GasConfig): number {
  return (gas.y_co2 * gas.P) / (R * gas.T);
}
