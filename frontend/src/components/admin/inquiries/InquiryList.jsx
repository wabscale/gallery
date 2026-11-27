import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { InitialsAvatar } from '../common/DataList';
import { formatRelative } from '../common/format';

const InquiryRow = ({ inquiry, selected, onSelect }) => (
  <Box
    component="button"
    onClick={() => onSelect(inquiry)}
    aria-current={selected ? 'true' : undefined}
    sx={{
      all: 'unset', boxSizing: 'border-box', display: 'flex', gap: 1.5, width: '100%', px: 2, py: 1.75, cursor: 'pointer',
      borderBottom: '1px solid', borderColor: 'divider',
      bgcolor: (t) => (selected ? alpha(t.palette.primary.main, 0.1) : 'transparent'),
      boxShadow: (t) => (selected ? `inset 3px 0 0 ${t.palette.primary.main}` : 'none'),
      '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, selected ? 0.12 : 0.05) },
      '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
    }}
  >
    <Box sx={{ position: 'relative' }}>
      <InitialsAvatar name={inquiry.name} size={38} />
      {!inquiry.is_read && (
        <Box aria-label="Unread" sx={{ position: 'absolute', top: -2, right: -2, width: 10, height: 10, borderRadius: '50%', bgcolor: 'primary.main', border: '2px solid', borderColor: 'background.paper' }} />
      )}
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
        <Typography variant="body2" fontWeight={inquiry.is_read ? 500 : 800} noWrap sx={{ flex: 1 }}>{inquiry.name}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{formatRelative(inquiry.created_at)}</Typography>
      </Box>
      {inquiry.service && <Typography variant="caption" color="primary.main" fontWeight={600} noWrap component="div">{inquiry.service}</Typography>}
      <Typography variant="body2" color="text.secondary" sx={{ overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {inquiry.message}
      </Typography>
    </Box>
  </Box>
);

const InquiryList = ({ items, selectedId, onSelect }) => (
  <Box role="list">
    {items.map((i) => <InquiryRow key={i.id} inquiry={i} selected={i.id === selectedId} onSelect={onSelect} />)}
  </Box>
);

export default InquiryList;
