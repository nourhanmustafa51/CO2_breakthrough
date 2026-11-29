import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { MATERIAL_COLORS, type MaterialId } from '../simulation/config';
import { buildCsv, type SensitivityRow } from '../simulation/runner';
import { type PlotSeries, ScientificPlot } from './ScientificPlot';

interface SensitivityViewProps {
  rows: SensitivityRow[];
}

function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const SensitivityView: React.FC<SensitivityViewProps> = ({ rows }) => {
  const { gasSpeedSeries, tubeLengthSeries } = useMemo(() => {
    const matIds: MaterialId[] = ['A', 'B', 'C'];

    const buildStudy = (study: 'gas_speed_m_s' | 'tube_length_m'): PlotSeries[] =>
      matIds.map((id) => ({
        id,
        label: `Material ${id}`,
        color: MATERIAL_COLORS[id],
        showMarkers: true,
        points: rows
          .filter((r) => r.study === study && r.material === id)
          .sort((a, b) => a.value - b.value)
          .map((r) => ({ x: r.value, y: r.t_break_min })),
      }));

    return {
      gasSpeedSeries: buildStudy('gas_speed_m_s'),
      tubeLengthSeries: buildStudy('tube_length_m'),
    };
  }, [rows]);

  const handleDownload = () => {
    const csv = buildCsv(
      ['study', 'value', 'material', 't_break_min'],
      rows.map((r) => [r.study, r.value, r.material, r.t_break_min]),
    );
    downloadCsv('sensitivity_study.csv', csv);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ScientificPlot
          title="Figure 3: Effect of Gas Speed on Breakthrough Time"
          xLabel="Interstitial Gas Speed u (m/s)"
          yLabel="Breakthrough Time (minutes)"
          series={gasSpeedSeries}
          xFormat={(x) => x.toFixed(3)}
          yFormat={(y) => y.toFixed(1)}
        />
        <ScientificPlot
          title="Figure 4: Effect of Tube Length on Breakthrough Time"
          xLabel="Tube Length L (m)"
          yLabel="Breakthrough Time (minutes)"
          series={tubeLengthSeries}
          xFormat={(x) => x.toFixed(2)}
          yFormat={(y) => y.toFixed(1)}
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              One-at-a-Time Sensitivity Study ({rows.length} runs)
            </h3>
            <p className="text-xs text-slate-500">
              Sweeps gas speed u ∈ {'{0.025, 0.05, 0.10}'} m/s and tube length L ∈ {'{0.1, 0.2, 0.4}'} m
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            sensitivity_study.csv
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Study Parameter</th>
                <th className="px-4 py-2.5 font-semibold text-right">Value</th>
                <th className="px-4 py-2.5 font-semibold">Material</th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  Breakthrough Time (min)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono text-slate-700">{r.study}</td>
                  <td className="px-4 py-2 font-mono text-right text-slate-900">
                    {r.value}
                  </td>
                  <td className="px-4 py-2 font-medium text-slate-900">
                    Material {r.material}
                  </td>
                  <td className="px-4 py-2 font-mono text-right text-slate-900">
                    {Number.isFinite(r.t_break_min)
                      ? r.t_break_min.toFixed(2)
                      : 'N/A'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
