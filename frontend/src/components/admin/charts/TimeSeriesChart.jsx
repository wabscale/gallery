import { useState } from 'react';
import { Box, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useMeasure } from './useMeasure';
import { gridColor, seriesColor } from './palette';
import { formatCount, niceTicks, shortDate, longDate } from './format';
import ChartTooltip from './ChartTooltip';
import Legend from './Legend';

const MARGIN = { top: 12, right: 12, bottom: 26, left: 40 };
const X_LABELS = 5;

const linePath = (values, x, y) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');

const xLabelIndexes = (n) => {
  if (n <= X_LABELS) return [...Array(n).keys()];
  const step = (n - 1) / (X_LABELS - 1);
  return Array.from({ length: X_LABELS }, (_, i) => Math.round(i * step));
};

const Axes = ({ ticks, y, width, labels, x, theme }) => (
  <g>
    {ticks.map((t) => (
      <g key={t}>
        <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(t)} y2={y(t)} stroke={gridColor(theme)} strokeWidth={1} />
        <text x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={theme.palette.text.secondary}>
          {formatCount(t)}
        </text>
      </g>
    ))}
    {xLabelIndexes(labels.length).map((i, k, all) => (
      <text key={i} x={x(i)} y={y(0) + 18} fontSize={11} fill={theme.palette.text.secondary}
        textAnchor={k === 0 ? 'start' : k === all.length - 1 ? 'end' : 'middle'}>
        {shortDate(labels[i])}
      </text>
    ))}
  </g>
);

// Lines over days, one per series, with a crosshair tooltip. A single
// series gets a soft area wash and needs no legend (the card title names it).
const TimeSeriesChart = ({ labels, series, height = 220, format = formatCount, area }) => {
  const theme = useTheme();
  const [ref, width] = useMeasure();
  const [hover, setHover] = useState(null);
  const n = labels.length;
  const colored = series.map((s, i) => ({ ...s, color: s.color || seriesColor(theme, i) }));
  const max = Math.max(1, ...colored.flatMap((s) => s.values));
  const ticks = niceTicks(max);
  const innerW = Math.max(1, width - MARGIN.left - MARGIN.right);
  const innerH = height - MARGIN.top - MARGIN.bottom;
  const x = (i) => MARGIN.left + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v) => MARGIN.top + innerH - (v / ticks[ticks.length - 1]) * innerH;
  const showArea = area ?? colored.length === 1;

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left - MARGIN.left) / innerW) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  return (
    <Box>
      {colored.length > 1 && <Legend items={colored.map((s) => ({ label: s.label, color: s.color, line: true }))} sx={{ mb: 1 }} />}
      <Box ref={ref} sx={{ position: 'relative', height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={colored.map((s) => s.label).join(', ')}
            onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ display: 'block', touchAction: 'pan-y' }}>
            <Axes ticks={ticks} y={y} width={width} labels={labels} x={x} theme={theme} />
            {showArea && colored.map((s) => (
              <path key={`a-${s.key}`} d={`${linePath(s.values, x, y)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={alpha(s.color, 0.1)} />
            ))}
            {colored.map((s) => (
              <path key={s.key} d={linePath(s.values, x, y)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {hover !== null && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={MARGIN.top} y2={y(0)} stroke={theme.palette.text.secondary} strokeWidth={1} strokeOpacity={0.5} />
                {colored.map((s) => (
                  <circle key={s.key} cx={x(hover)} cy={y(s.values[hover])} r={4.5} fill={s.color} stroke={theme.palette.background.paper} strokeWidth={2} />
                ))}
              </g>
            )}
          </svg>
        )}
        {hover !== null && (
          <ChartTooltip x={x(hover)} y={y(Math.max(...colored.map((s) => s.values[hover])))} containerWidth={width}
            title={longDate(labels[hover])}
            rows={colored.map((s) => ({ label: s.label, color: s.color, value: format(s.values[hover]) }))} />
        )}
      </Box>
    </Box>
  );
};

export default TimeSeriesChart;
