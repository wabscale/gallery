import { Box, Typography, Button, IconButton, Tooltip, Divider } from '@mui/material';
import { ArrowBack, Reply, ContentCopy, Archive, Unarchive, DeleteOutline, MarkEmailUnread, Phone, Event, WorkOutline } from '@mui/icons-material';
import { InitialsAvatar } from '../common/DataList';
import { formatDateTime } from '../common/format';

const Fact = ({ icon, label, value, href }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', '& svg': { fontSize: 18 } }}>
    {icon}
    <Typography variant="caption" sx={{ minWidth: 64 }}>{label}</Typography>
    <Typography variant="body2" color="text.primary" component={href ? 'a' : 'span'} href={href} sx={{ textDecoration: 'none' }}>{value}</Typography>
  </Box>
);

const replyHref = (inquiry, orgName) => {
  const subject = encodeURIComponent(`Re: ${inquiry.service || `Your inquiry to ${orgName}`}`);
  const quoted = inquiry.message.split('\n').map((l) => `> ${l}`).join('\n');
  const body = encodeURIComponent(`Hi ${inquiry.name.split(' ')[0]},\n\n\n\n${quoted}`);
  return `mailto:${inquiry.email}?subject=${subject}&body=${body}`;
};

const Toolbar = ({ inquiry, onBack, onToggleRead, onArchive, onDelete }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 1.5, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
    {onBack && <IconButton onClick={onBack} aria-label="Back to list"><ArrowBack /></IconButton>}
    <Box sx={{ flex: 1 }} />
    <Tooltip title="Mark as unread"><IconButton onClick={onToggleRead} aria-label="Mark as unread"><MarkEmailUnread /></IconButton></Tooltip>
    <Tooltip title={inquiry.is_archived ? 'Move to inbox' : 'Archive'}>
      <IconButton onClick={onArchive} aria-label={inquiry.is_archived ? 'Move to inbox' : 'Archive'}>{inquiry.is_archived ? <Unarchive /> : <Archive />}</IconButton>
    </Tooltip>
    <Tooltip title="Delete"><IconButton onClick={onDelete} aria-label="Delete" sx={{ '&:hover': { color: 'error.main' } }}><DeleteOutline /></IconButton></Tooltip>
  </Box>
);

const InquiryDetail = ({ inquiry, orgName, onBack, onToggleRead, onArchive, onDelete, onCopy }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
    <Toolbar inquiry={inquiry} onBack={onBack} onToggleRead={onToggleRead} onArchive={onArchive} onDelete={onDelete} />
    <Box sx={{ p: { xs: 2, sm: 3 }, overflowY: 'auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2.5 }}>
        <InitialsAvatar name={inquiry.name} size={52} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="h6" noWrap>{inquiry.name}</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography variant="body2" color="text.secondary" noWrap>{inquiry.email}</Typography>
            <Tooltip title="Copy email"><IconButton size="small" onClick={onCopy} aria-label="Copy email"><ContentCopy sx={{ fontSize: 15 }} /></IconButton></Tooltip>
          </Box>
          <Typography variant="caption" color="text.secondary">{formatDateTime(inquiry.created_at)}</Typography>
        </Box>
      </Box>
      {(inquiry.service || inquiry.event_date || inquiry.phone) && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, p: 1.5, mb: 2.5, borderRadius: 1.5, bgcolor: 'action.hover' }}>
          {inquiry.service && <Fact icon={<WorkOutline />} label="Service" value={inquiry.service} />}
          {inquiry.event_date && <Fact icon={<Event />} label="Date" value={inquiry.event_date} />}
          {inquiry.phone && <Fact icon={<Phone />} label="Phone" value={inquiry.phone} href={`tel:${inquiry.phone}`} />}
        </Box>
      )}
      <Typography variant="body1" sx={{ whiteSpace: 'pre-line', lineHeight: 1.75 }}>{inquiry.message}</Typography>
      <Divider sx={{ my: 3 }} />
      <Button variant="contained" startIcon={<Reply />} href={replyHref(inquiry, orgName)}>Reply by email</Button>
    </Box>
  </Box>
);

export default InquiryDetail;
