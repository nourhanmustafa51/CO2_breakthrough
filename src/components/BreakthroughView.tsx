import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  MATERIAL_COLORS,
  type MaterialId,
  type MaterialsMap,
} from '../simulation/config';
import { langmuir, stoichTime } from '../simulation/model';
import { buildCsv, type RunAllOutput } from '../simulation/runner';
import { type PlotSeries, ScientificPlot } from './ScientificPlot';

interface BreakthroughViewProps {
  output: RunAllOutput;
  materials: MaterialsMap;
  threshold: number;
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

const FRACTION_COLORS = ['#2563eb', '#d97706', '#059669', '#dc2626'];

export const BreakthroughView: React.FC<BreakthroughViewProps> = ({
  output,
  materials,
  threshold,
}) => {
  const [profileMaterial, setProfileMaterial] = useState<MaterialId>('A');
  const [customPct, setCustomPct] = useState<number>(50);

  const fig1Series: PlotSeries[] = useMemo(() => {
    const matIds: MaterialId[] = ['A', 'B', 'C'];
    // Downsample to ~334 points for crisp fast SVG rendering while keeping exact markers
    const step = Math.max(1, Math.floor(output.curves.length / 334));

    return matIds.map((id) => {
      const pts = output.curves
        .filter((_, idx) => idx % step === 0 || idx === output.curves.length - 1)
        .map((pt) => ({ x: pt.time_min, y: pt[id] }));

      const summary = output.comparisons.find((c) => c.material === id);
      const highlightPoints =
        summary && Number.isFinite(summary.t_break_min)
          ? [{ x: summary.t_break_min, y: threshold }]
          : [];

      return {
        id,
        label: `Material ${id}`,
        color: MATERIAL_COLORS[id],
        points: pts,
        highlightPoints,
      };
    });
  }, [output, threshold]);

  const { gasSeries, solidSeries, customTimeMin } = useMemo(() => {
    const res = output.individualResults[profileMaterial];
    const tStoich = stoichTime(materials[profileMaterial], res.bed, res.gas);
    const qFull = langmuir(
      res.c0,
      materials[profileMaterial].q_max,
      materials[profileMaterial].b,
    );

    const fractions = [0.25, 0.5, 0.75, 1.0];
    const gas: PlotSeries[] = [];
    const solid: PlotSeries[] = [];

    const findNearestRow = (tTarget: number): number => {
      let bestRow = 0;
      let bestDist = Math.abs(res.t[0] - tTarget);
      for (let r = 1; r < res.t.length; r++) {
        const d = Math.abs(res.t[r] - tTarget);
        if (d < bestDist) {
          bestDist = d;
          bestRow = r;
        }
      }
      return bestRow;
    };

    fractions.forEach((frac, idx) => {
      const row = findNearestRow(frac * tStoich);
      const tActualMin = res.t[row] / 60.0;
      const label = `${Math.round(frac * 100)}% t_stoich (${tActualMin.toFixed(1)} min)`;
      const cRow = res.c[row];
      const qRow = res.q[row];

      gas.push({
        id: `gas-${frac}`,
        label,
        color: FRACTION_COLORS[idx],
        points: Array.from(res.z).map((zVal, zi) => ({
          x: zVal,
          y: cRow[zi] / res.c0,
        })),
      });

      solid.push({
        id: `solid-${frac}`,
        label,
        color: FRACTION_COLORS[idx],
        points: Array.from(res.z).map((zVal, zi) => ({
          x: zVal,
          y: qFull > 0 ? qRow[zi] / qFull : 0,
        })),
      });
    });

    // Optional live scrubbed time overlay
    const customRow = findNearestRow((customPct / 100.0) * tStoich);
    const customMin = res.t[customRow] / 60.0;
    const cCustom = res.c[customRow];
    const qCustom = res.q[customRow];

    gas.push({
      id: 'gas-custom',
      label: `Scrubber ${customPct}% (${customMin.toFixed(1)} min)`,
      color: '#0f172a',
      dashed: true,
      points: Array.from(res.z).map((zVal, zi) => ({
        x: zVal,
        y: cCustom[zi] / res.c0,
      })),
    });

    solid.push({
      id: 'solid-custom',
      label: `Scrubber ${customPct}% (${customMin.toFixed(1)} min)`,
      color: '#0f172a',
      dashed: true,
      points: Array.from(res.z).map((zVal, zi) => ({
        x: zVal,
        y: qFull > 0 ? qCustom[zi] / qFull : 0,
      })),
    });

    return { gasSeries: gas, solidSeries: solid, customTimeMin: customMin };
  }, [output.individualResults, profileMaterial, materials, customPct]);

  const handleDownloadComparison = () => {
    const csv = buildCsv(
      [
        'material',
        't_break_min',
        't_95_min',
        'front_spread_min',
        'q_at_break',
        'q_full',
        'utilization_pct',
        't_stoich_min',
        'rank',
      ],
      output.comparisons.map((r) => [
        r.material,
        r.t_break_min,
        r.t_95_min,
        r.front_spread_min,
        r.q_at_break,
        r.q_full,
        r.utilization_pct,
        r.t_stoich_min,
        r.rank,
      ]),
    );
    downloadCsv('material_comparison.csv', csv);
  };

  const handleDownloadCurves = () => {
    const csv = buildCsv(
      ['time_s', 'C_C0_A', 'C_C0_B', 'C_C0_C'],
      output.curves.map((pt) => [pt.time_s, pt.A, pt.B, pt.C]),
    );
    downloadCsv('breakthrough_curves.csv', csv);
  };

  return (
    <div className="space-y-6">
      {/* Material Comparison Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {output.comparisons.map((row) => {
          const matId = row.material as MaterialId;
          const color = MATERIAL_COLORS[matId];
          const note = materials[matId]?.note ?? '';
          return (
            <div
              key={row.material}
              className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-semibold text-slate-900">
                    Material {row.material}
                  </span>
                  <span className="text-xs text-slate-500">({note})</span>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  Rank #{row.rank}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div>
                  <div className="text-slate-500">Breakthrough</div>
                  <div className="text-base font-semibold font-mono text-slate-900">
                    {Number.isFinite(row.t_break_min)
                      ? `${row.t_break_min.toFixed(2)} m`
                      : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Utilization</div>
                  <div className="text-base font-semibold font-mono text-slate-900">
                    {Number.isFinite(row.utilization_pct)
                      ? `${row.utilization_pct.toFixed(1)}%`
                      : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Front Spread</div>
                  <div className="text-base font-semibold font-mono text-slate-900">
                    {Number.isFinite(row.front_spread_min)
                      ? `${row.front_spread_min.toFixed(2)} m`
                      : 'N/A'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Figure 1: Breakthrough Curves */}
      <div className="space-y-2">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleDownloadCurves}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            breakthrough_curves.csv
          </button>
        </div>
        <ScientificPlot
          title="Figure 1: CO2 Breakthrough Curves for Illustrative Materials A, B, and C"
          xLabel="Time (minutes)"
          yLabel="Outlet Concentration Ratio (C / C0)"
          series={fig1Series}
          horizontalGuide={{
            y: threshold,
            label: `Breakthrough threshold (${(threshold * 100).toFixed(0)}%)`,
            color: '#64748b',
          }}
          yDomain={[-0.02, 1.05]}
          xFormat={(x) => x.toFixed(1)}
          yFormat={(y) => y.toFixed(2)}
        />
      </div>

      {/* Material Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Material Comparison Table
            </h3>
            <p className="text-xs text-slate-500">
              Ranked by longest breakthrough time at {(threshold * 100).toFixed(0)}% C/C0
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadComparison}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            material_comparison.csv
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Rank</th>
                <th className="px-4 py-2.5 font-semibold">Material</th>
                <th className="px-4 py-2.5 font-semibold text-right">t_break (min)</th>
                <th className="px-4 py-2.5 font-semibold text-right">t_95 (min)</th>
                <th className="px-4 py-2.5 font-semibold text-right">Spread (min)</th>
                <th className="px-4 py-2.5 font-semibold text-right">q_break (mol/kg)</th>
                <th className="px-4 py-2.5 font-semibold text-right">q_full (mol/kg)</th>
                <th className="px-4 py-2.5 font-semibold text-right">Utilization (%)</th>
                <th className="px-4 py-2.5 font-semibold text-right">t_stoich (min)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {output.comparisons.map((row) => (
                <tr key={row.material} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-sans font-semibold text-slate-800">
                    {row.rank}
                  </td>
                  <td className="px-4 py-2.5 font-sans font-medium text-slate-900">
                    Material {row.material}
                  </td>
                  <td className="px-4 py-2.5 text-right">{row.t_break_min.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right">{row.t_95_min.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right">{row.front_spread_min.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right">{row.q_at_break.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right">{row.q_full.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right">{row.utilization_pct.toFixed(2)}%</td>
                  <td className="px-4 py-2.5 text-right">{row.t_stoich_min.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Figure 2: Axial Front Profiles */}
      <div className="space-y-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Figure 2: CO2 Adsorption Front Moving Through the Tube
            </h3>
            <p className="text-xs text-slate-500">
              Axial gas and solid profiles at 25%, 50%, 75%, and 100% of stoichiometric time
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-600 font-medium">Material:</span>
              {(['A', 'B', 'C'] as MaterialId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setProfileMaterial(id)}
                  className={`px-2.5 py-1 rounded border text-xs font-medium cursor-pointer ${
                    profileMaterial === id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {id}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <span className="font-medium">Scrubber:</span>
              <input
                type="range"
                min={5}
                max={145}
                step={5}
                value={customPct}
                onChange={(e) => setCustomPct(Number(e.target.value))}
                className="w-28 accent-slate-900 cursor-pointer"
              />
              <span className="font-mono w-28">
                {customPct}% ({customTimeMin.toFixed(1)} min)
              </span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ScientificPlot
            title={`Gas Phase CO2 Profile (Material ${profileMaterial})`}
            xLabel="Axial Position z (m)"
            yLabel="Normalized Gas Concentration (c / C0)"
            series={gasSeries}
            yDomain={[-0.02, 1.05]}
            xFormat={(x) => x.toFixed(2)}
            yFormat={(y) => y.toFixed(2)}
          />
          <ScientificPlot
            title={`Solid Loading Profile (Material ${profileMaterial})`}
            xLabel="Axial Position z (m)"
            yLabel="Normalized Solid Loading (q / q_full)"
            series={solidSeries}
            yDomain={[-0.02, 1.05]}
            xFormat={(x) => x.toFixed(2)}
            yFormat={(y) => y.toFixed(2)}
          />
        </div>
      </div>
    </div>
  );
};
