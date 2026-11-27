import { useState } from 'react';
import { Box, useTheme } from '@mui/material';
import { useMeasure } from './useMeasure';
import { gridColor, seriesColor } from './palette';
import { formatCount, niceTicks, shortDate, longDate } from './format';
import ChartTooltip from './ChartTooltip';

const MARGIN = { top: 12, right: 8, bottom: 26, left: 40 };
const MAX_BAR = 24;
const GAP = 2;

// 4px rounded data-end, square at the baseline.
const barPath = (x, y, w, h) => {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

// Daily columns for a single measure (e.g. uploads per day).
const ColumnChart = ({ labels, values, label, height = 200, colorIndex = 0, format = formatCount }) => {
  const theme = useTheme();
  const [ref, width] = useMeasure();
  const [hover, setHover] = useState(null);
  const n = labels.length;
  const ticks = niceTicks(Math.max(1, ...values));
  const top = ticks[ticks.length - 1];
  const innerW = Math.max(1, width - MARGIN.left - MARGIN.right);
  const innerH = height - MARGIN.top - MARGIN.bottom;
  const slot = innerW / Math.max(1, n);
  const barW = Math.max(1, Math.min(MAX_BAR, slot - GAP));
  const color = seriesColor(theme, colorIndex);
  const y = (v) => MARGIN.top + innerH - (v / top) * innerH;
  const labelEvery = Math.ceil(n / 6);

  return (
    <Box ref={ref} sx={{ position: 'relative', height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} style={{ display: 'block' }} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(t)} y2={y(t)} stroke={gridColor(theme)} />
              <text x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={theme.palette.text.secondary}>{formatCount(t)}</text>
            </g>
          ))}
          {values.map((v, i) => {
            const cx = MARGIN.left + slot * i + slot / 2;
            const h = y(0) - y(v);
            return (
              <g key={labels[i]} onPointerEnter={() => setHover(i)}>
                {/* Hit target spans the whole slot so thin bars stay easy to hover */}
                <rect x={MARGIN.left + slot * i} y={MARGIN.top} width={slot} height={innerH} fill="transparent" />
                {v > 0 && <path d={barPath(cx - barW / 2, y(v), barW, h)} fill={color} opacity={hover === null || hover === i ? 1 : 0.55} />}
                {(n - 1 - i) % labelEvery === 0 && (
                  <text x={cx} y={y(0) + 16} textAnchor="middle" fontSize={11} fill={theme.palette.text.secondary}>{shortDate(labels[i])}</text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && (
        <ChartTooltip x={MARGIN.left + slot * hover + slot / 2} y={y(values[hover])} containerWidth={width}
          title={longDate(labels[hover])} rows={[{ label, color, value: format(values[hover]) }]} />
      )}
    </Box>
  );
};

export default ColumnChart;
