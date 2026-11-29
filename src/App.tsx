import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckSquare,
  FileText,
  Sliders,
  TrendingUp,
} from 'lucide-react';
import { BreakthroughView } from './components/BreakthroughView';
import { ParametersView } from './components/ParametersView';
import { ReportView } from './components/ReportView';
import { SensitivityView } from './components/SensitivityView';
import { ValidationView } from './components/ValidationView';
import { runValidationChecks } from './simulation/checks';
import {
  type BedConfig,
  DEFAULT_BED,
  DEFAULT_GAS,
  DEFAULT_MATERIALS,
  DEFAULT_NUMERICS,
  DEFAULT_THRESHOLD,
  type GasConfig,
  inletConcentration,
  type MaterialsMap,
  type NumericsConfig,
} from './simulation/config';
import { runAllMaterials, runSensitivityStudy } from './simulation/runner';

type TabId = 'breakthrough' | 'sensitivity' | 'validation' | 'parameters' | 'report';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('breakthrough');
  const [bed, setBed] = useState<BedConfig>(DEFAULT_BED);
  const [gas, setGas] = useState<GasConfig>(DEFAULT_GAS);
  const [materials, setMaterials] = useState<MaterialsMap>(DEFAULT_MATERIALS);
  const [numerics, setNumerics] = useState<NumericsConfig>(DEFAULT_NUMERICS);
  const [threshold, setThreshold] = useState<number>(DEFAULT_THRESHOLD);
  const [checkNonce, setCheckNonce] = useState<number>(0);

  const c0 = useMemo(() => inletConcentration(gas), [gas]);

  const runOutput = useMemo(
    () => runAllMaterials(bed, gas, materials, numerics, threshold),
    [bed, gas, materials, numerics, threshold],
  );

  const sensitivityRows = useMemo(
    () => runSensitivityStudy(bed, gas, materials, numerics, threshold),
    [bed, gas, materials, numerics, threshold],
  );

  const validationChecks = useMemo(() => {
    void checkNonce;
    return runValidationChecks(bed, gas, materials, numerics);
  }, [bed, gas, materials, numerics, checkNonce]);

  const handleApplyParams = (next: {
    bed: BedConfig;
    gas: GasConfig;
    materials: MaterialsMap;
    numerics: NumericsConfig;
    threshold: number;
  }) => {
    setBed(next.bed);
    setGas(next.gas);
    setMaterials(next.materials);
    setNumerics(next.numerics);
    setThreshold(next.threshold);
    setActiveTab('breakthrough');
  };

  const handleResetParams = () => {
    setBed(DEFAULT_BED);
    setGas(DEFAULT_GAS);
    setMaterials(DEFAULT_MATERIALS);
    setNumerics(DEFAULT_NUMERICS);
    setThreshold(DEFAULT_THRESHOLD);
  };

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    {
      id: 'breakthrough',
      label: 'Breakthrough & Profiles',
      icon: <Activity className="w-4 h-4" />,
    },
    {
      id: 'sensitivity',
      label: 'Sensitivity Study',
      icon: <TrendingUp className="w-4 h-4" />,
    },
    {
      id: 'validation',
      label: 'Validation Checks',
      icon: <CheckSquare className="w-4 h-4" />,
    },
    {
      id: 'parameters',
      label: 'Parameters (config)',
      icon: <Sliders className="w-4 h-4" />,
    },
    {
      id: 'report',
      label: 'Report',
      icon: <FileText className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              CO2 Fixed-Bed Breakthrough Simulation
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              1-D plug-flow adsorption column · LDF kinetics · Langmuir isotherm (illustrative parameters)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-600 bg-slate-100 px-3 py-1.5 rounded-md border border-slate-200">
            <span>L = {bed.L} m</span>
            <span>·</span>
            <span>u = {gas.u} m/s</span>
            <span>·</span>
            <span>C0 = {c0.toFixed(2)} mol/m³</span>
            <span>·</span>
            <span>N = {numerics.N}</span>
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 sm:px-6 flex overflow-x-auto gap-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'breakthrough' && (
          <BreakthroughView
            output={runOutput}
            materials={materials}
            threshold={threshold}
          />
        )}
        {activeTab === 'sensitivity' && (
          <SensitivityView rows={sensitivityRows} />
        )}
        {activeTab === 'validation' && (
          <ValidationView
            checks={validationChecks}
            onRerun={() => setCheckNonce((n) => n + 1)}
          />
        )}
        {activeTab === 'parameters' && (
          <ParametersView
            bed={bed}
            gas={gas}
            materials={materials}
            numerics={numerics}
            threshold={threshold}
            onApply={handleApplyParams}
            onReset={handleResetParams}
          />
        )}
        {activeTab === 'report' && (
          <ReportView
            bed={bed}
            gas={gas}
            materials={materials}
            numerics={numerics}
            threshold={threshold}
            output={runOutput}
            checks={validationChecks}
          />
        )}
      </main>
    </div>
  );
}
