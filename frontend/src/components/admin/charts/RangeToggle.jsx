import { ToggleButton, ToggleButtonGroup } from '@mui/material';

export const RANGES = [
  { days: 7, label: '7D' },
  { days: 30, label: '30D' },
  { days: 90, label: '90D' },
  { days: 365, label: '1Y' },
];

const RangeToggle = ({ value, onChange }) => (
  <ToggleButtonGroup
    size="small"
    exclusive
    value={value}
    onChange={(_, v) => v && onChange(v)}
    aria-label="Date range"
    sx={{ '& .MuiToggleButton-root': { px: 1.5, py: 0.5, fontWeight: 700, fontSize: '0.75rem', textTransform: 'none' } }}
  >
    {RANGES.map((r) => <ToggleButton key={r.days} value={r.days}>{r.label}</ToggleButton>)}
  </ToggleButtonGroup>
);

export default RangeToggle;
