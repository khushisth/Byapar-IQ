import React from 'react';
import { Box, Typography } from '@mui/material';
import { tokens } from '../theme';

const W = 720;
const FONT = "'Manrope', 'Noto Sans Devanagari', sans-serif";

const niceMax = (value: number) => {
  if (!value || value <= 0) return 10;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
};

type Point = { label: string; value: number };

export function LineChart({
  data,
  height = 220,
  color = tokens.green,
  format = (v: number) => String(Math.round(v)),
  markIndex,
  emptyLabel = 'Nothing recorded yet.',
}: {
  data: Point[];
  height?: number;
  color?: string;
  format?: (v: number) => string;
  markIndex?: number;
  emptyLabel?: string;
}) {
  const pad = { l: 6, r: 74, t: 24, b: 30 };
  const innerW = W - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0) * 1.12);
  const stepX = data.length > 1 ? innerW / (data.length - 1) : 0;
  const x = (i: number) => pad.l + i * stepX;
  const y = (v: number) => pad.t + innerH * (1 - v / max);

  if (!data.length) {
    return <Box sx={{ height, display: 'grid', placeItems: 'center', color: tokens.muted, fontSize: 14 }}>{emptyLabel}</Box>;
  }

  const path = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const last = data[data.length - 1];
  const labelIdx = new Set<number>([0, Math.floor((data.length - 1) / 2), data.length - 1]);

  return (
    <Box sx={{ width: '100%' }}>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label="Sales line chart" style={{ display: 'block', overflow: 'visible' }}>
        {[0, 0.5, 1].map((f) => (
          <line key={f} x1={pad.l} x2={pad.l + innerW} y1={pad.t + innerH * f} y2={pad.t + innerH * f} stroke={tokens.gridline} strokeWidth={1} />
        ))}
        <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) =>
          i === data.length - 1 || i === markIndex ? (
            <circle key={i} cx={x(i)} cy={y(d.value)} r={i === markIndex ? 5 : 4} fill={i === markIndex ? tokens.clay : color} stroke="#fff" strokeWidth={2} />
          ) : null,
        )}
        <text x={x(data.length - 1) + 10} y={y(last.value) + 5} fontSize={14} fontWeight={600} fill={color} fontFamily={FONT}>
          {format(last.value)}
        </text>
        {typeof markIndex === 'number' && data[markIndex] && (
          <text
            x={Math.min(x(markIndex), W - pad.r - 20)}
            y={Math.max(14, y(data[markIndex].value) - 14)}
            fontSize={14}
            fill={tokens.clay}
            fontFamily={FONT}
            textAnchor={markIndex > data.length / 2 ? 'end' : 'start'}
          >
            Unusual day
          </text>
        )}
        {data.map((d, i) => (
          <g key={d.label}>
            <circle cx={x(i)} cy={y(d.value)} r={2} fill={color} opacity={i === data.length - 1 ? 0 : 0.35} />
            {labelIdx.has(i) && (
              <text
                x={x(i)}
                y={height - 6}
                fontSize={14}
                fill={tokens.muted}
                fontFamily={FONT}
                textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
              >
                {d.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </Box>
  );
}

export function BarChart({
  data,
  height = 200,
  format = (v: number) => String(Math.round(v)),
  highlight,
}: {
  data: Point[];
  height?: number;
  format?: (v: number) => string;
  highlight?: number;
}) {
  const pad = { l: 6, r: 6, t: 28, b: 28 };
  const innerW = W - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const slot = innerW / Math.max(1, data.length);
  const barW = Math.min(46, slot * 0.52);
  const bestIdx = highlight ?? data.reduce((best, d, i) => (d.value > data[best]?.value ? i : best), 0);

  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label="Bar chart" style={{ display: 'block' }}>
      <line x1={pad.l} x2={W - pad.r} y1={pad.t + innerH} y2={pad.t + innerH} stroke={tokens.border} />
      {data.map((d, i) => {
        const barH = max ? (d.value / max) * innerH : 0;
        const cx = pad.l + slot * i + slot / 2;
        const isBest = i === bestIdx;
        return (
          <g key={d.label}>
            <rect x={cx - barW / 2} y={pad.t + innerH - barH} width={barW} height={Math.max(2, barH)} rx={3} fill={isBest ? tokens.marigold : tokens.green} opacity={isBest ? 1 : 0.82} />
            {isBest && (
              <text x={cx} y={pad.t + innerH - barH - 8} fontSize={14} textAnchor="middle" fill={tokens.marigoldDark} fontFamily={FONT} fontWeight={600}>
                {format(d.value)}
              </text>
            )}
            <text x={cx} y={height - 6} fontSize={14} textAnchor="middle" fill={tokens.muted} fontFamily={FONT}>
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

type ForecastPoint = { date: string; actual: number | null; forecast: number | null; lo: number | null; hi: number | null };

export function ForecastChart({ data, height = 280, unit = 'units' }: { data: ForecastPoint[]; height?: number; unit?: string }) {
  const pad = { l: 8, r: 92, t: 28, b: 32 };
  const innerW = W - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const allValues = data.flatMap((d) => [d.actual ?? 0, d.forecast ?? 0, d.hi ?? 0]);
  const max = niceMax(Math.max(...allValues, 1) * 1.1);
  const stepX = innerW / Math.max(1, data.length - 1);
  const x = (i: number) => pad.l + i * stepX;
  const y = (v: number) => pad.t + innerH * (1 - v / max);
  const actualPoints = data.map((d, i) => ({ ...d, i })).filter((d) => d.actual !== null);
  const forecastPoints = data.map((d, i) => ({ ...d, i })).filter((d) => d.forecast !== null);
  const bandPoints = data.map((d, i) => ({ ...d, i })).filter((d) => d.lo !== null && d.hi !== null);

  const actualPath = actualPoints.map((d, k) => `${k === 0 ? 'M' : 'L'}${x(d.i)},${y(d.actual as number)}`).join(' ');
  const forecastPath = forecastPoints.length
    ? `M${x(actualPoints.length ? actualPoints[actualPoints.length - 1].i : forecastPoints[0].i)},${y(
        (actualPoints[actualPoints.length - 1]?.actual ?? forecastPoints[0].forecast) as number,
      )} ` + forecastPoints.map((d) => `L${x(d.i)},${y(d.forecast as number)}`).join(' ')
    : '';
  const bandPath =
    bandPoints.length > 1
      ? `M${bandPoints.map((d) => `${x(d.i)},${y(d.hi as number)}`).join(' L')} L${bandPoints
          .slice()
          .reverse()
          .map((d) => `${x(d.i)},${y(d.lo as number)}`)
          .join(' L')} Z`
      : '';
  const last = forecastPoints[forecastPoints.length - 1] ?? actualPoints[actualPoints.length - 1];
  const boundary = actualPoints.length;

  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label="Forecast chart" style={{ display: 'block' }}>
      {[0, 0.5, 1].map((f) => (
        <line key={f} x1={pad.l} x2={pad.l + innerW} y1={pad.t + innerH * f} y2={pad.t + innerH * f} stroke={tokens.gridline} />
      ))}
      {bandPath && <path d={bandPath} fill={tokens.marigold} opacity={0.16} />}
      {boundary > 0 && <line x1={x(boundary - 1)} x2={x(boundary - 1)} y1={pad.t - 6} y2={pad.t + innerH} stroke={tokens.borderStrong} strokeDasharray="3 4" />}
      {actualPath && <path d={actualPath} fill="none" stroke={tokens.green} strokeWidth={2} strokeLinejoin="round" />}
      {forecastPath && <path d={forecastPath} fill="none" stroke={tokens.marigold} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />}
      {boundary > 0 && (
        <text x={x(0)} y={pad.t - 10} fontSize={14} fill={tokens.green} fontFamily={FONT} fontWeight={600}>
          Sold
        </text>
      )}
      {boundary > 0 && (
        <text x={x(boundary - 1) + 8} y={pad.t - 10} fontSize={14} fill={tokens.marigoldDark} fontFamily={FONT} fontWeight={600}>
          Forecast
        </text>
      )}
      {last && (
        <text x={x(last.i) + 10} y={y((last.forecast ?? last.actual) as number) + 5} fontSize={14} fill={tokens.ink} fontFamily={FONT} fontWeight={600}>
          {Math.round((last.forecast ?? last.actual) as number)} {unit}
        </text>
      )}
      {[0, Math.floor(data.length / 2), data.length - 1].map((i) => (
        <text
          key={i}
          x={x(i)}
          y={height - 6}
          fontSize={14}
          fill={tokens.muted}
          fontFamily={FONT}
          textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
        >
          {data[i] ? new Date(`${data[i].date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}
        </text>
      ))}
    </svg>
  );
}

export function BarList({
  data,
  format = (v: number) => String(v),
  max,
}: {
  data: { label: string; value: number; note?: string }[];
  format?: (v: number) => string;
  max?: number;
}) {
  const top = max ?? Math.max(...data.map((d) => d.value), 1);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
      {data.map((d) => (
        <Box key={d.label}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 0.75 }}>
            <Typography sx={{ fontSize: 15 }} noWrap>
              {d.label}
            </Typography>
            <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap' }}>
              {format(d.value)}
            </Typography>
          </Box>
          <Box sx={{ height: 5, backgroundColor: tokens.paper, borderRadius: 3 }}>
            <Box sx={{ height: 5, width: `${Math.max(2, (d.value / top) * 100)}%`, backgroundColor: tokens.green, borderRadius: 3 }} />
          </Box>
          {d.note && <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.5 }}>{d.note}</Typography>}
        </Box>
      ))}
      {!data.length && <Typography sx={{ fontSize: 14, color: tokens.muted }}>No data in this period.</Typography>}
    </Box>
  );
}

export function Sparkline({ data, height = 34, color = tokens.green }: { data: number[]; height?: number; color?: string }) {
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const points = data
    .map((v, i) => `${(i / Math.max(1, data.length - 1)) * 100},${height - ((v - min) / Math.max(1, max - min)) * (height - 6) - 3}`)
    .join(' ');
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" width="100%" height={height} aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
