import React, { useState } from 'react';
import { formatCurrency } from '../../utils/formatters';

export interface BarSeriesPoint {
  label: string;
  primary: number; // e.g. Faturamento / Receita
  secondary: number; // e.g. Recebido / Investimento
  tertiary?: number; // e.g. Despesas
}

interface BarChartProps {
  data: BarSeriesPoint[];
  primaryLabel: string;
  secondaryLabel: string;
  tertiaryLabel?: string;
  emptyMessage?: string;
}

export const PurpleGoldBarChart: React.FC<BarChartProps> = ({
  data,
  primaryLabel,
  secondaryLabel,
  tertiaryLabel,
  emptyMessage = 'Sem dados suficientes para exibir o gráfico.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-[#9587B8]">
        {emptyMessage}
      </div>
    );
  }

  const maxVal = Math.max(
    100,
    ...data.map((d) => Math.max(d.primary, d.secondary, d.tertiary ?? 0))
  );

  const width = 640;
  const height = 240;
  const padLeft = 14;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const groupW = chartW / data.length;
  const barsPerGroup = tertiaryLabel ? 3 : 2;
  const barW = Math.min(22, Math.max(8, (groupW * 0.62) / barsPerGroup));
  const barGap = 4;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-5 text-xs text-[#D8D0EC]">
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#8B5CF6]" />
            <span>{primaryLabel}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#D4AF37]" />
            <span>{secondaryLabel}</span>
          </span>
          {tertiaryLabel && (
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#4C1D95] border border-[#A78BFA]/50" />
              <span>{tertiaryLabel}</span>
            </span>
          )}
        </div>

        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="text-xs font-mono tabular-nums text-[#F5D061]">
            {data[hoveredIdx].label}: {primaryLabel} {formatCurrency(data[hoveredIdx].primary)} ·{' '}
            {secondaryLabel} {formatCurrency(data[hoveredIdx].secondary)}
            {tertiaryLabel && data[hoveredIdx].tertiary !== undefined
              ? ` · ${tertiaryLabel} ${formatCurrency(data[hoveredIdx].tertiary!)}`
              : ''}
          </div>
        )}
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-60 min-w-[360px]"
          role="img"
          aria-label="Gráfico comparativo de barras"
        >
          {/* Horizontal gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((step) => {
            const y = padTop + chartH * (1 - step);
            return (
              <line
                key={step}
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="rgba(167,139,250,0.1)"
                strokeDasharray={step === 0 ? undefined : '4 4'}
              />
            );
          })}

          {data.map((d, idx) => {
            const groupCenter = padLeft + groupW * idx + groupW / 2;
            const totalBarsW = barsPerGroup * barW + (barsPerGroup - 1) * barGap;
            const startX = groupCenter - totalBarsW / 2;

            const h1 = (d.primary / maxVal) * chartH;
            const h2 = (d.secondary / maxVal) * chartH;
            const h3 = tertiaryLabel ? ((d.tertiary ?? 0) / maxVal) * chartH : 0;

            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={d.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <rect
                    x={padLeft + groupW * idx + 2}
                    y={padTop}
                    width={groupW - 4}
                    height={chartH}
                    rx={8}
                    fill="rgba(139, 92, 246, 0.08)"
                  />
                )}

                <rect
                  x={startX}
                  y={padTop + chartH - h1}
                  width={barW}
                  height={Math.max(2, h1)}
                  rx={4}
                  fill={isHovered ? '#A78BFA' : '#7C3AED'}
                />

                <rect
                  x={startX + barW + barGap}
                  y={padTop + chartH - h2}
                  width={barW}
                  height={Math.max(2, h2)}
                  rx={4}
                  fill={isHovered ? '#F5D061' : '#D4AF37'}
                />

                {tertiaryLabel && (
                  <rect
                    x={startX + (barW + barGap) * 2}
                    y={padTop + chartH - h3}
                    width={barW}
                    height={Math.max(2, h3)}
                    rx={4}
                    fill="#3B1D73"
                    stroke="rgba(167,139,250,0.45)"
                    strokeWidth={1}
                  />
                )}

                <text
                  x={groupCenter}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-[#A99DC9] text-[11px]"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export interface LineSeriesPoint {
  label: string;
  primary: number; // e.g. Lucro Bruto
  secondary: number; // e.g. Lucro Líquido
}

interface LineChartProps {
  data: LineSeriesPoint[];
  primaryLabel: string;
  secondaryLabel: string;
  emptyMessage?: string;
}

export const PurpleGoldLineChart: React.FC<LineChartProps> = ({
  data,
  primaryLabel,
  secondaryLabel,
  emptyMessage = 'Sem dados suficientes para exibir a evolução.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-[#9587B8]">
        {emptyMessage}
      </div>
    );
  }

  const allVals = data.flatMap((d) => [d.primary, d.secondary, 0]);
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(100, ...allVals);
  const range = Math.max(1, maxVal - minVal);

  const width = 640;
  const height = 240;
  const padX = 28;
  const padTop = 20;
  const padBottom = 34;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const getPoint = (idx: number, val: number) => {
    const x = data.length === 1 ? padX + chartW / 2 : padX + (idx / (data.length - 1)) * chartW;
    const y = padTop + chartH - ((val - minVal) / range) * chartH;
    return { x, y };
  };

  const primaryPoints = data.map((d, i) => getPoint(i, d.primary));
  const secondaryPoints = data.map((d, i) => getPoint(i, d.secondary));

  const toPath = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  const zeroY = padTop + chartH - ((0 - minVal) / range) * chartH;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-5 text-xs text-[#D8D0EC]">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 bg-[#A78BFA] inline-block" />
            <span>{primaryLabel}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 bg-[#F5D061] inline-block" />
            <span>{secondaryLabel}</span>
          </span>
        </div>

        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="text-xs font-mono tabular-nums text-[#F5D061]">
            {data[hoveredIdx].label}: {primaryLabel} {formatCurrency(data[hoveredIdx].primary)} ·{' '}
            {secondaryLabel} {formatCurrency(data[hoveredIdx].secondary)}
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-60 min-w-[360px]"
          role="img"
          aria-label="Gráfico de evolução em linha"
        >
          <defs>
            <linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((step) => {
            const y = padTop + chartH * (1 - step);
            return (
              <line
                key={step}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="rgba(167,139,250,0.1)"
                strokeDasharray="4 4"
              />
            );
          })}

          {minVal < 0 && (
            <line
              x1={padX}
              x2={width - padX}
              y1={zeroY}
              y2={zeroY}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={1}
            />
          )}

          {secondaryPoints.length > 1 && (
            <path
              d={`${toPath(secondaryPoints)} L ${secondaryPoints[secondaryPoints.length - 1].x} ${zeroY} L ${secondaryPoints[0].x} ${zeroY} Z`}
              fill="url(#goldAreaGrad)"
            />
          )}

          {primaryPoints.length > 1 && (
            <path
              d={toPath(primaryPoints)}
              fill="none"
              stroke="#A78BFA"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {secondaryPoints.length > 1 && (
            <path
              d={toPath(secondaryPoints)}
              fill="none"
              stroke="#F5D061"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {data.map((d, idx) => {
            const p1 = primaryPoints[idx];
            const p2 = secondaryPoints[idx];
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={d.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <line
                    x1={p1.x}
                    x2={p1.x}
                    y1={padTop}
                    y2={padTop + chartH}
                    stroke="rgba(212,175,55,0.35)"
                    strokeWidth={1}
                  />
                )}
                <circle
                  cx={p1.x}
                  cy={p1.y}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#A78BFA"
                  stroke="#0B0714"
                  strokeWidth={2}
                />
                <circle
                  cx={p2.x}
                  cy={p2.y}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#F5D061"
                  stroke="#0B0714"
                  strokeWidth={2}
                />
                <text
                  x={p1.x}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-[#A99DC9] text-[11px]"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  slices: DonutSlice[];
  centerLabel: string;
  emptyMessage?: string;
}

export const DONUT_PALETTE = [
  '#8B5CF6',
  '#D4AF37',
  '#6D28D9',
  '#F5D061',
  '#A78BFA',
  '#B48A1E',
  '#4C1D95',
];

export const PurpleGoldDonutChart: React.FC<DonutChartProps> = ({
  slices,
  centerLabel,
  emptyMessage = 'Sem valores registrados para distribuição.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const validSlices = slices.filter((s) => s.value > 0);
  const total = validSlices.reduce((acc, s) => acc + s.value, 0);

  if (validSlices.length === 0 || total <= 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-[#9587B8]">
        {emptyMessage}
      </div>
    );
  }

  const size = 180;
  const stroke = 24;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-[180px] h-[180px] shrink-0">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(167,139,250,0.08)"
            strokeWidth={stroke}
          />
          {validSlices.map((slice, idx) => {
            const pct = slice.value / total;
            const dashLength = pct * circumference;
            const dashOffset = -cumulativePercent * circumference;
            cumulativePercent += pct;
            const isHovered = hoveredIdx === idx;

            return (
              <circle
                key={slice.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={isHovered ? stroke + 4 : stroke}
                strokeDasharray={`${Math.max(1, dashLength - 2)} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-150 cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          <span className="text-[11px] text-[#A99DC9]">
            {hoveredIdx !== null && validSlices[hoveredIdx]
              ? validSlices[hoveredIdx].label
              : centerLabel}
          </span>
          <span className="mt-0.5 text-sm font-bold font-mono tabular-nums text-white">
            {hoveredIdx !== null && validSlices[hoveredIdx]
              ? formatCurrency(validSlices[hoveredIdx].value)
              : formatCurrency(total)}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {validSlices.map((slice, idx) => {
          const pct = (slice.value / total) * 100;
          return (
            <div
              key={slice.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg transition-colors cursor-default ${
                hoveredIdx === idx ? 'bg-[#22173A]' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-sm text-[#E6E0F5] truncate">{slice.label}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-xs">
                <span className="text-[#A99DC9]">{pct.toFixed(1).replace('.', ',')}%</span>
                <span className="text-white font-medium">{formatCurrency(slice.value)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
