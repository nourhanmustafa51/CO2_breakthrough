import React from 'react';
import { CheckCircle2, Download, Info, Play, XCircle } from 'lucide-react';
import { type ValidationCheckRow } from '../simulation/checks';
import { buildCsv } from '../simulation/runner';

interface ValidationViewProps {
  checks: ValidationCheckRow[];
  onRerun: () => void;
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

export const ValidationView: React.FC<ValidationViewProps> = ({
  checks,
  onRerun,
}) => {
  const passCount = checks.filter((c) => c.result === 'PASS').length;
  const failCount = checks.filter((c) => c.result === 'FAIL').length;

  const handleDownload = () => {
    const csv = buildCsv(
      ['check', 'material', 'value', 'rule', 'result'],
      checks.map((c) => [c.check, c.material, c.value, c.rule, c.result]),
    );
    downloadCsv('validation_checks.csv', csv);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-800">
            Physics & Numerical Validation Suite (checks.py)
          </h3>
          <p className="text-xs text-slate-500">
            {passCount} PASS · {failCount} FAIL · {checks.length - passCount - failCount} INFO
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRerun}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Re-run Checks
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            validation_checks.csv
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Check</th>
                <th className="px-4 py-2.5 font-semibold">Material</th>
                <th className="px-4 py-2.5 font-semibold">Measured Value</th>
                <th className="px-4 py-2.5 font-semibold">Acceptance Rule</th>
                <th className="px-4 py-2.5 font-semibold">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {checks.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    {row.check}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-700">
                    {row.material}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-800">
                    {row.value}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{row.rule}</td>
                  <td className="px-4 py-2.5">
                    {row.result === 'PASS' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        PASS
                      </span>
                    )}
                    {row.result === 'FAIL' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-700 font-semibold border border-red-200">
                        <XCircle className="w-3.5 h-3.5" />
                        FAIL
                      </span>
                    )}
                    {row.result === 'INFO' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-semibold border border-sky-200">
                        <Info className="w-3.5 h-3.5" />
                        INFO
                      </span>
                    )}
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
