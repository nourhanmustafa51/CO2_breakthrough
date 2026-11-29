import React, { useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import {
  type BedConfig,
  DEFAULT_BED,
  DEFAULT_GAS,
  DEFAULT_MATERIALS,
  DEFAULT_NUMERICS,
  DEFAULT_THRESHOLD,
  type GasConfig,
  inletConcentration,
  type MaterialId,
  type MaterialsMap,
  type NumericsConfig,
} from '../simulation/config';

interface ParametersViewProps {
  bed: BedConfig;
  gas: GasConfig;
  materials: MaterialsMap;
  numerics: NumericsConfig;
  threshold: number;
  onApply: (next: {
    bed: BedConfig;
    gas: GasConfig;
    materials: MaterialsMap;
    numerics: NumericsConfig;
    threshold: number;
  }) => void;
  onReset: () => void;
}

export const ParametersView: React.FC<ParametersViewProps> = ({
  bed,
  gas,
  materials,
  numerics,
  threshold,
  onApply,
  onReset,
}) => {
  const [draftBed, setDraftBed] = useState<BedConfig>(bed);
  const [draftGas, setDraftGas] = useState<GasConfig>(gas);
  const [draftMats, setDraftMats] = useState<MaterialsMap>(materials);
  const [draftNum, setDraftNum] = useState<NumericsConfig>(numerics);
  const [draftThresh, setDraftThresh] = useState<number>(threshold);

  const c0Preview = inletConcentration(draftGas);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply({
      bed: draftBed,
      gas: draftGas,
      materials: draftMats,
      numerics: draftNum,
      threshold: draftThresh,
    });
  };

  const handleReset = () => {
    setDraftBed(DEFAULT_BED);
    setDraftGas(DEFAULT_GAS);
    setDraftMats(DEFAULT_MATERIALS);
    setDraftNum(DEFAULT_NUMERICS);
    setDraftThresh(DEFAULT_THRESHOLD);
    onReset();
  };

  const numField = (
    label: string,
    unit: string,
    value: number,
    onChange: (v: number) => void,
    step = 'any',
    min?: number,
  ) => (
    <label className="block text-xs">
      <span className="flex items-center justify-between text-slate-600 mb-1">
        <span className="font-medium">{label}</span>
        <span className="text-slate-400 font-mono">{unit}</span>
      </span>
      <input
        type="number"
        step={step}
        min={min}
        value={value}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) onChange(parsed);
        }}
        className="w-full px-2.5 py-1.5 font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
      />
    </label>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-900">
        All default values come directly from <code className="font-mono font-semibold">config.py</code>. These material and operating values are illustrative examples showing how the physics-based method works, not measurements of real materials.
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Bed */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
            Fixed-Bed Geometry (BED)
          </h3>
          {numField('Tube length L', 'm', draftBed.L, (L) =>
            setDraftBed({ ...draftBed, L }), '0.01', 0.01)}
          {numField('Void fraction eps', '-', draftBed.eps, (eps) =>
            setDraftBed({ ...draftBed, eps }), '0.01', 0.05)}
          {numField('Bulk density rho_b', 'kg/m³', draftBed.rho_b, (rho_b) =>
            setDraftBed({ ...draftBed, rho_b }), '10', 1)}
        </div>

        {/* Gas */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
            Inlet Gas Properties (GAS)
          </h3>
          {numField('Interstitial speed u', 'm/s', draftGas.u, (u) =>
            setDraftGas({ ...draftGas, u }), '0.005', 0.001)}
          {numField('Temperature T', 'K', draftGas.T, (T) =>
            setDraftGas({ ...draftGas, T }), '1', 100)}
          {numField('Pressure P', 'Pa', draftGas.P, (P) =>
            setDraftGas({ ...draftGas, P }), '1000', 1000)}
          {numField('CO2 mole fraction y_co2', '-', draftGas.y_co2, (y_co2) =>
            setDraftGas({ ...draftGas, y_co2 }), '0.01', 0.01)}
          <div className="pt-1 text-xs text-slate-600 flex justify-between border-t border-slate-100">
            <span>Calculated C0 = y·P / (R·T):</span>
            <span className="font-mono font-semibold text-slate-900">
              {c0Preview.toFixed(2)} mol/m³
            </span>
          </div>
        </div>

        {/* Numerics & Threshold */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
            Numerics & Threshold
          </h3>
          {numField('Axial slices N', '-', draftNum.N, (N) =>
            setDraftNum({ ...draftNum, N: Math.max(10, Math.round(N)) }), '10', 10)}
          {numField('t_end_factor (× t_stoich)', '-', draftNum.t_end_factor, (t_end_factor) =>
            setDraftNum({ ...draftNum, t_end_factor }), '0.1', 0.5)}
          {numField('Breakthrough THRESHOLD', 'C/C0', draftThresh, (v) =>
            setDraftThresh(v), '0.01', 0.01)}
          <div className="pt-1 text-xs text-slate-500 font-mono">
            rtol = {draftNum.rtol} · atol = {draftNum.atol}
          </div>
        </div>
      </div>

      {/* Materials */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['A', 'B', 'C'] as MaterialId[]).map((id) => {
          const mat = draftMats[id];
          return (
            <div
              key={id}
              className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-semibold text-slate-800">
                  Material {id}
                </h3>
                <span className="text-xs text-slate-500">{mat.note}</span>
              </div>
              {numField('Max capacity q_max', 'mol/kg', mat.q_max, (q_max) =>
                setDraftMats({ ...draftMats, [id]: { ...mat, q_max } }), '0.1', 0.1)}
              {numField('Langmuir affinity b', 'm³/mol', mat.b, (b) =>
                setDraftMats({ ...draftMats, [id]: { ...mat, b } }), '0.01', 0.001)}
              {numField('LDF rate constant k', '1/s', mat.k, (k) =>
                setDraftMats({ ...draftMats, [id]: { ...mat, k } }), '0.005', 0.001)}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset to config.py Defaults
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          Apply Parameters & Re-Simulate
        </button>
      </div>
    </form>
  );
};
