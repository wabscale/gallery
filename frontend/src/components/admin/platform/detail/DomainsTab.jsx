import { useState } from 'react';
import {
  Box, Typography, TextField, Button, IconButton, Tooltip, Chip, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import { Add, DeleteOutline, Star, StarBorder, Language, OpenInNew } from '@mui/icons-material';
import { platformAPI } from '../../../../services/api';
import { SectionCard } from '../../details/fields';
import { ListShell, ListRow, Cell, EmptyState } from '../../common/DataList';
import { DnsHint } from '../CreateOrgWizard';
import { errorText } from '../shared';

const TEMPLATE = { xs: 'minmax(0, 1fr) auto' };

const DomainRow = ({ domain, onPrimary, onRemove }) => (
  <ListRow template={TEMPLATE}>
    <Cell>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap sx={{ fontFamily: 'monospace' }}>{domain.domain}</Typography>
        {domain.is_primary && <Chip label="Primary" size="small" color="primary" sx={{ height: 20, fontSize: '0.68rem' }} />}
      </Box>
    </Cell>
    <Cell align="right" sx={{ whiteSpace: 'nowrap' }}>
      <Tooltip title="Open"><IconButton size="small" component="a" href={`https://${domain.domain}`} target="_blank" rel="noopener noreferrer"><OpenInNew fontSize="small" /></IconButton></Tooltip>
      <Tooltip title={domain.is_primary ? 'Primary domain' : 'Make primary'}>
        <span>
          <IconButton size="small" onClick={() => onPrimary(domain)} disabled={domain.is_primary} aria-label={`Make ${domain.domain} primary`}>
            {domain.is_primary ? <Star fontSize="small" color="primary" /> : <StarBorder fontSize="small" />}
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Remove"><IconButton size="small" onClick={() => onRemove(domain)} aria-label={`Remove ${domain.domain}`}><DeleteOutline fontSize="small" /></IconButton></Tooltip>
    </Cell>
  </ListRow>
);

const AddDomain = ({ onAdd }) => {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      if (await onAdd(value.trim())) setValue('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box component="form" onSubmit={(e) => { e.preventDefault(); if (value.trim()) submit(); }} sx={{ display: 'flex', gap: 1 }}>
      <TextField fullWidth size="small" label="Add a domain" placeholder="photos.example.com" value={value} onChange={(e) => setValue(e.target.value)} />
      <Button type="submit" variant="contained" startIcon={<Add />} disabled={!value.trim() || busy} sx={{ flexShrink: 0 }}>Add</Button>
    </Box>
  );
};

const RemoveDialog = ({ domain, onClose, onConfirm }) => (
  <Dialog open={!!domain} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle>Remove {domain?.domain}?</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary">
        Visitors to this domain will no longer reach the organization's site, and existing share links using it will break.
      </Typography>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Cancel</Button>
      <Button color="error" variant="contained" onClick={onConfirm}>Remove</Button>
    </DialogActions>
  </Dialog>
);

const DomainsTab = ({ org, onReplace }) => {
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(null);
  const run = async (request) => {
    setError('');
    try {
      const response = await request();
      onReplace(response.data);
      return true;
    } catch (err) {
      setError(errorText(err, 'Domain update failed'));
      return false;
    }
  };
  return (
    <Box sx={{ maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
      <SectionCard icon={<Language />} title="Domains" subtitle={`Without a domain the site lives at /o/${org.slug}`}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <ListShell>
            {org.domains.length === 0 && <EmptyState icon={<Language />} title="No custom domains" subtitle="Add one below to give this organization its own address." />}
            {org.domains.map((d) => (
              <DomainRow key={d.id} domain={d} onRemove={setRemoving}
                onPrimary={(dom) => run(() => platformAPI.makePrimaryDomain(org.id, dom.id))} />
            ))}
          </ListShell>
          <AddDomain onAdd={(domain) => run(() => platformAPI.addDomain(org.id, domain, org.domains.length === 0))} />
          <DnsHint />
        </Box>
      </SectionCard>
      <RemoveDialog domain={removing} onClose={() => setRemoving(null)}
        onConfirm={() => { const d = removing; setRemoving(null); run(() => platformAPI.removeDomain(org.id, d.id)); }} />
    </Box>
  );
};

export default DomainsTab;
