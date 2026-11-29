import React, { useMemo, useRef, useState } from 'react';

export interface PlotSeries {
  id: string;
  label: string;
  color: string;
  points: { x: number; y: number }[];
  showMarkers?: boolean;
  dashed?: boolean;
  highlightPoints?: { x: number; y: number; label?: string }[];
}

export interface HorizontalGuide {
  y: number;
  label: string;
  color?: string;
}

interface ScientificPlotProps {
  title: string;
  xLabel: string;
  yLabel: string;
  series: PlotSeries[];
  horizontalGuide?: HorizontalGuide;
  yDomain?: [number, number];
  xDomain?: [number, number];
  height?: number;
  xFormat?: (x: number) => string;
  yFormat?: (y: number) => string;
}

function niceTicks(min: number, max: number, count: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (max === min) return [min];
  const range = max - min;
  const roughStep = range / Math.max(1, count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  let step: number;
  if (norm <= 1.5) step = 1 * mag;
  else if (norm <= 3.0) step = 2 * mag;
  else if (norm <= 7.0) step = 5 * mag;
  else step = 10 * mag;

  const start = Math.ceil(min / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) {
    const clean = Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(10));
    ticks.push(clean);
  }
  return ticks;
}

function defaultFmt(v: number): string {
  if (Math.abs(v) >= 100 || v === 0) return v.toFixed(0);
  if (Math.abs(v) >= 10) return v.toFixed(1);
  if (Math.abs(v) >= 0.1) return v.toFixed(2);
  return v.toFixed(3);
}

export const ScientificPlot: React.FC<ScientificPlotProps> = ({
  title,
  xLabel,
  yLabel,
  series,
  horizontalGuide,
  yDomain,
  xDomain,
  height = 340,
  xFormat = defaultFmt,
  yFormat = defaultFmt,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverX, setHoverX] = useState<number | null>(null);

  const width = 680;
  const margin = { top: 20, right: 24, bottom: 48, left: 62 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;

  const { xMin, xMax, yMin, yMax } = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const s of series) {
      for (const p of s.points) {
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
    }

    if (!Number.isFinite(minX)) {
      minX = 0;
      maxX = 1;
      minY = 0;
      maxY = 1;
    }

    const finalXMin = xDomain ? xDomain[0] : minX;
    const finalXMax = xDomain ? xDomain[1] : maxX === minX ? minX + 1 : maxX;
    const padY = (maxY - minY || 1) * 0.06;
    const finalYMin = yDomain ? yDomain[0] : Math.max(0, minY - padY);
    const finalYMax = yDomain ? yDomain[1] : maxY + padY;

    return {
      xMin: finalXMin,
      xMax: finalXMax,
      yMin: finalYMin,
      yMax: finalYMax,
    };
  }, [series, xDomain, yDomain]);

  const toPxX = (x: number) =>
    margin.left + ((x - xMin) / (xMax - xMin || 1)) * plotW;
  const toPxY = (y: number) =>
    margin.top + plotH - ((y - yMin) / (yMax - yMin || 1)) * plotH;

  const xTicks = useMemo(() => niceTicks(xMin, xMax, 7), [xMin, xMax]);
  const yTicks = useMemo(() => niceTicks(yMin, yMax, 6), [yMin, yMax]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    if (relX < margin.left || relX > width - margin.right) {
      setHoverX(null);
      return;
    }
    const dataX = xMin + ((relX - margin.left) / plotW) * (xMax - xMin);
    setHoverX(dataX);
  };

  const hoverValues = useMemo(() => {
    if (hoverX === null) return null;
    const vals: { label: string; color: string; x: number; y: number }[] = [];
    for (const s of series) {
      if (s.points.length === 0) continue;
      let best = s.points[0];
      let bestDist = Math.abs(best.x - hoverX);
      for (let i = 1; i < s.points.length; i++) {
        const d = Math.abs(s.points[i].x - hoverX);
        if (d < bestDist) {
          bestDist = d;
          best = s.points[i];
        }
      }
      vals.push({ label: s.label, color: s.color, x: best.x, y: best.y });
    }
    return vals;
  }, [hoverX, series]);

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          {series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3.5 h-0.5 rounded-full"
                style={{
                  backgroundColor: s.color,
                  borderBottom: s.dashed ? `2px dashed ${s.color}` : undefined,
                }}
              />
              {s.label}
            </span>
          ))}
          {horizontalGuide && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3.5 h-0 border-t-2 border-dashed"
                style={{ borderColor: horizontalGuide.color ?? '#64748b' }}
              />
              {horizontalGuide.label}
            </span>
          )}
        </div>
      </div>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverX(null)}
        >
          {/* Gridlines */}
          {xTicks.map((t) => {
            const px = toPxX(t);
            return (
              <g key={`xg-${t}`}>
                <line
                  x1={px}
                  y1={margin.top}
                  x2={px}
                  y2={margin.top + plotH}
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />
                <text
                  x={px}
                  y={margin.top + plotH + 16}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#475569"
                >
                  {xFormat(t)}
                </text>
              </g>
            );
          })}
          {yTicks.map((t) => {
            const py = toPxY(t);
            return (
              <g key={`yg-${t}`}>
                <line
                  x1={margin.left}
                  y1={py}
                  x2={margin.left + plotW}
                  y2={py}
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />
                <text
                  x={margin.left - 8}
                  y={py + 4}
                  textAnchor="end"
                  fontSize={11}
                  fill="#475569"
                >
                  {yFormat(t)}
                </text>
              </g>
            );
          })}

          {/* Plot border */}
          <rect
            x={margin.left}
            y={margin.top}
            width={plotW}
            height={plotH}
            fill="none"
            stroke="#94a3b8"
            strokeWidth={1}
          />

          {/* Horizontal threshold guide */}
          {horizontalGuide &&
            horizontalGuide.y >= yMin &&
            horizontalGuide.y <= yMax && (
              <line
                x1={margin.left}
                y1={toPxY(horizontalGuide.y)}
                x2={margin.left + plotW}
                y2={toPxY(horizontalGuide.y)}
                stroke={horizontalGuide.color ?? '#64748b'}
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
            )}

          {/* Data series lines */}
          {series.map((s) => {
            if (s.points.length === 0) return null;
            const d = s.points
              .map(
                (p, i) =>
                  `${i === 0 ? 'M' : 'L'}${toPxX(p.x).toFixed(2)},${toPxY(p.y).toFixed(2)}`,
              )
              .join(' ');
            return (
              <g key={s.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2.2}
                  strokeDasharray={s.dashed ? '5 3' : undefined}
                />
                {s.showMarkers &&
                  s.points.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={toPxX(p.x)}
                      cy={toPxY(p.y)}
                      r={4}
                      fill={s.color}
                      stroke="#ffffff"
                      strokeWidth={1}
                    />
                  ))}
                {s.highlightPoints?.map((hp, idx) => (
                  <circle
                    key={`hp-${idx}`}
                    cx={toPxX(hp.x)}
                    cy={toPxY(hp.y)}
                    r={4.5}
                    fill={s.color}
                    stroke="#0f172a"
                    strokeWidth={1.3}
                  />
                ))}
              </g>
            );
          })}

          {/* Hover crosshair */}
          {hoverX !== null && (
            <line
              x1={toPxX(hoverX)}
              y1={margin.top}
              x2={toPxX(hoverX)}
              y2={margin.top + plotH}
              stroke="#64748b"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          )}

          {/* Axis labels */}
          <text
            x={margin.left + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            fontSize={12}
            fontWeight={500}
            fill="#334155"
          >
            {xLabel}
          </text>
          <text
            x={16}
            y={margin.top + plotH / 2}
            textAnchor="middle"
            fontSize={12}
            fontWeight={500}
            fill="#334155"
            transform={`rotate(-90, 16, ${margin.top + plotH / 2})`}
          >
            {yLabel}
          </text>
        </svg>

        {hoverValues && hoverValues.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded bg-slate-50 px-3 py-1.5 text-xs text-slate-700 border border-slate-200">
            <span className="font-mono font-medium text-slate-500">
              x = {xFormat(hoverValues[0].x)}
            </span>
            {hoverValues.map((hv) => (
              <span key={hv.label} className="inline-flex items-center gap-1.5 font-mono">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: hv.color }}
                />
                <span className="font-sans text-slate-600">{hv.label}:</span>
                <span className="font-semibold">{yFormat(hv.y)}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
