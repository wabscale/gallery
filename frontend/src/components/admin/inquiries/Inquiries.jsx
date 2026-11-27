import { useState } from 'react';
import {
  Container, Box, Tabs, Tab, Alert, Snackbar, Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, useMediaQuery,
} from '@mui/material';
import { Inbox as InboxIcon, Archive, MarkEmailRead } from '@mui/icons-material';
import { useAdminOrg } from '../../../hooks/useAdminOrg';
import { ListShell, PageHeader, SkeletonRows, EmptyState } from '../common/DataList';
import { useInquiries } from './useInquiries';
import InquiryList from './InquiryList';
import InquiryDetail from './InquiryDetail';

const PANE_HEIGHT = 'calc(100vh - 220px)';

const DeleteDialog = ({ inquiry, onClose, onConfirm }) => (
  <Dialog open={!!inquiry} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle>Delete inquiry</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">Delete the message from {inquiry?.name}? This cannot be undone.</Typography>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Cancel</Button>
      <Button color="error" variant="contained" onClick={() => onConfirm(inquiry)}>Delete</Button>
    </DialogActions>
  </Dialog>
);

const EmptyPane = ({ status }) => (
  <EmptyState
    icon={status === 'archived' ? <Archive /> : <InboxIcon />}
    title={status === 'archived' ? 'Nothing archived' : 'No inquiries yet'}
    subtitle={status === 'archived' ? 'Archived messages appear here.' : 'Messages from the contact form on your site will land here. Turn the form on under Site & branding > Portfolio.'}
  />
);

const useInboxActions = (inbox, setSelectedId, setToast) => {
  const select = async (inquiry) => {
    setSelectedId(inquiry.id);
    if (!inquiry.is_read) await inbox.update(inquiry, { is_read: true });
  };
  const safe = (fn) => async (...args) => {
    try {
      await fn(...args);
    } catch (err) {
      inbox.setError(err.response?.data?.error || 'Action failed');
    }
  };
  return {
    select: safe(select),
    markUnread: safe(async (i) => { await inbox.update(i, { is_read: false }); setSelectedId(null); setToast('Marked as unread'); }),
    archive: safe(async (i) => { await inbox.update(i, { is_archived: !i.is_archived }); setSelectedId(null); setToast(i.is_archived ? 'Moved to inbox' : 'Archived'); }),
    remove: safe(async (i) => { await inbox.remove(i); setSelectedId(null); setToast('Inquiry deleted'); }),
  };
};

const Inquiries = () => {
  const { org } = useAdminOrg();
  const isDesktop = useMediaQuery((theme) => theme.breakpoints.up('md'), { noSsr: true });
  const [status, setStatus] = useState('inbox');
  const [selectedId, setSelectedId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState('');
  const inbox = useInquiries(status);
  const actions = useInboxActions(inbox, setSelectedId, setToast);
  const selected = inbox.items.find((i) => i.id === selectedId);
  const showList = isDesktop || !selected;

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader title="Inquiries" subtitle={inbox.unread ? `${inbox.unread} unread` : 'All caught up'} />
      {inbox.error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => inbox.setError('')}>{inbox.error}</Alert>}
      <Tabs value={status} onChange={(_, v) => { setStatus(v); setSelectedId(null); }} sx={{ mb: 2, minHeight: 40, '& .MuiTab-root': { minHeight: 40, textTransform: 'none', fontWeight: 600 } }}>
        <Tab value="inbox" icon={<InboxIcon fontSize="small" />} iconPosition="start" label={`Inbox${inbox.unread && status === 'inbox' ? ` (${inbox.unread})` : ''}`} />
        <Tab value="archived" icon={<Archive fontSize="small" />} iconPosition="start" label="Archived" />
      </Tabs>
      <ListShell sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(300px, 380px) 1fr' }, height: { md: PANE_HEIGHT }, minHeight: 420 }}>
        {showList && (
          <Box sx={{ overflowY: 'auto', borderRight: { md: '1px solid' }, borderColor: { md: 'divider' } }}>
            {inbox.loading && <SkeletonRows count={4} />}
            {!inbox.loading && !inbox.items.length && <EmptyPane status={status} />}
            <InquiryList items={inbox.items} selectedId={selectedId} onSelect={actions.select} />
          </Box>
        )}
        {(isDesktop || selected) && (
          <Box sx={{ minWidth: 0, overflow: 'hidden' }}>
            {selected ? (
              <InquiryDetail inquiry={selected} orgName={org.name} onBack={isDesktop ? null : () => setSelectedId(null)}
                onToggleRead={() => actions.markUnread(selected)} onArchive={() => actions.archive(selected)}
                onDelete={() => setDeleteTarget(selected)}
                onCopy={async () => { await navigator.clipboard.writeText(selected.email); setToast('Email copied'); }} />
            ) : (
              <EmptyState icon={<MarkEmailRead />} title="Select a message" subtitle="Pick an inquiry on the left to read it." />
            )}
          </Box>
        )}
      </ListShell>
      <DeleteDialog inquiry={deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={(i) => { setDeleteTarget(null); actions.remove(i); }} />
      <Snackbar open={!!toast} autoHideDuration={2500} onClose={() => setToast('')} message={toast} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
    </Container>
  );
};

export default Inquiries;
