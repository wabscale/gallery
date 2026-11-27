import { useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';

// Tiny trend line: de-emphasized body, accent end dot for the latest value.
const Sparkline = ({ values, width = 96, height = 28, color }) => {
  const theme = useTheme();
  if (!values?.length) return null;
  const stroke = color || theme.palette.primary.main;
  const max = Math.max(1, ...values);
  const pad = 4;
  const x = (i) => pad + (values.length === 1 ? 0 : (i / (values.length - 1)) * (width - pad * 2));
  const y = (v) => height - pad - (v / max) * (height - pad * 2);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const last = values.length - 1;
  return (
    <svg width={width} height={height} aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      <path d={`${d}L${x(last)},${height - pad}L${x(0)},${height - pad}Z`} fill={alpha(stroke, 0.1)} />
      <path d={d} fill="none" stroke={alpha(stroke, 0.55)} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last)} cy={y(values[last])} r={3} fill={stroke} stroke={theme.palette.background.paper} strokeWidth={1.5} />
    </svg>
  );
};

export default Sparkline;
