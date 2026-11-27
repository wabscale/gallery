import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Container, Box, Button, Typography, TextField, InputAdornment, ToggleButtonGroup, ToggleButton, Alert,
  Card, CardActionArea, IconButton, Tooltip, Skeleton,
} from '@mui/material';
import { Add, Search, OpenInNew, SwapHoriz, Domain, SearchOff, Language, Palette } from '@mui/icons-material';
import { platformAPI, absoluteUrl } from '../../../services/api';
import { useAdminOrg } from '../../../hooks/useAdminOrg';
import { PageHeader, ListShell, EmptyState } from '../common/DataList';
import { Sparkline, formatCount, formatBytes } from '../charts';
import { OrgMark } from '../AdminLayout';
import { OrgStatusChip, orgAddress, themeLabel, MetaItem } from './shared';
import CreateOrgWizard from './CreateOrgWizard';

const useOrganizations = () => {
  const [orgs, setOrgs] = useState(null);
  const [stats, setStats] = useState({});
  const [error, setError] = useState('');
  useEffect(() => {
    platformAPI.listOrgs().then((r) => setOrgs(r.data)).catch(() => setError('Failed to load organizations'));
    // Usage numbers come from the analytics rollup; cards render without them first.
    platformAPI.analytics(30)
      .then((r) => setStats(Object.fromEntries(r.data.organizations.map((o) => [o.id, o]))))
      .catch(() => {});
  }, []);
  return { orgs, stats, error };
};

const Stat = ({ label, value }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="subtitle2" fontWeight={700} noWrap sx={{ fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
    <Typography variant="caption" color="text.secondary" noWrap component="div">{label}</Typography>
  </Box>
);

const CardActions = ({ org, onManage }) => (
  <Box sx={{ position: 'absolute', top: 10, right: 10, display: 'flex', gap: 0.5 }}>
    <Tooltip title="Manage as this organization">
      <IconButton size="small" onClick={(e) => { e.stopPropagation(); onManage(org); }} aria-label={`Manage ${org.name}`}
        sx={{ bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
        <SwapHoriz fontSize="small" />
      </IconButton>
    </Tooltip>
    <Tooltip title="Open public site">
      <IconButton size="small" component="a" href={absoluteUrl(org.site_url)} target="_blank" rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()} aria-label={`Open ${org.name} site`}
        sx={{ bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
        <OpenInNew fontSize="small" />
      </IconButton>
    </Tooltip>
  </Box>
);

const OrgCard = ({ org, stats, onOpen, onManage }) => (
  <Card sx={{ position: 'relative', borderRadius: 2, height: '100%', opacity: org.is_active ? 1 : 0.75 }}>
    <CardActionArea onClick={onOpen} sx={{ p: 2.25, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pr: 9 }}>
        <OrgMark org={org} size={48} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" fontWeight={700} noWrap>{org.name}</Typography>
          <OrgStatusChip org={org} />
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <MetaItem icon={<Language />}>{orgAddress(org)}</MetaItem>
        <MetaItem icon={<Palette />}>{themeLabel(org.theme)} theme</MetaItem>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
        <Stat label="Galleries" value={formatCount(org.galleries.length)} />
        <Stat label="Photos" value={stats ? formatCount(stats.photos) : '-'} />
        <Stat label="Storage" value={stats ? formatBytes(stats.storage_bytes) : '-'} />
        <Stat label="Members" value={formatCount(org.members)} />
      </Box>
      {stats && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="caption" color="text.secondary">{formatCount(stats.totals.page_views)} views in 30 days</Typography>
          <Sparkline values={stats.daily_views} width={110} />
        </Box>
      )}
    </CardActionArea>
    <CardActions org={org} onManage={onManage} />
  </Card>
);

const filterOrgs = (orgs, search, status) => {
  const q = search.trim().toLowerCase();
  return orgs.filter((o) => (status === 'all' || (status === 'active') === o.is_active)
    && (!q || o.name.toLowerCase().includes(q) || o.slug.includes(q) || o.domains.some((d) => d.domain.includes(q))));
};

const Toolbar = ({ search, setSearch, status, setStatus, counts }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2.5 }}>
    <TextField size="small" placeholder="Search name, slug or domain" value={search} onChange={(e) => setSearch(e.target.value)}
      sx={{ flex: '1 1 260px', maxWidth: 420 }}
      slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }} />
    <ToggleButtonGroup size="small" exclusive value={status} onChange={(_, v) => v && setStatus(v)} aria-label="Status filter">
      {['all', 'active', 'suspended'].map((s) => (
        <ToggleButton key={s} value={s} sx={{ px: 1.5, textTransform: 'capitalize', fontWeight: 600 }}>{s} ({counts[s]})</ToggleButton>
      ))}
    </ToggleButtonGroup>
  </Box>
);

const OrgGrid = ({ orgs, visible, stats, onOpen, onManage, onCreate, onClear }) => {
  if (!orgs) {
    return <Box sx={gridSx}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={250} />)}</Box>;
  }
  if (!visible.length) {
    return (
      <ListShell>
        {orgs.length ? (
          <EmptyState icon={<SearchOff />} title="No matching organizations" subtitle="Try a different search or filter." action={<Button variant="outlined" onClick={onClear}>Clear filters</Button>} />
        ) : (
          <EmptyState icon={<Domain />} title="No organizations" subtitle="Create the first organization." action={<Button variant="contained" startIcon={<Add />} onClick={onCreate}>New organization</Button>} />
        )}
      </ListShell>
    );
  }
  return (
    <Box sx={gridSx}>
      {visible.map((o) => <OrgCard key={o.id} org={o} stats={stats[o.id]} onOpen={() => onOpen(o)} onManage={onManage} />)}
    </Box>
  );
};

const gridSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2 };

const OrganizationList = () => {
  const navigate = useNavigate();
  const { switchOrg, refresh } = useAdminOrg();
  const { orgs, stats, error } = useOrganizations();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [creating, setCreating] = useState(false);
  const visible = useMemo(() => (orgs ? filterOrgs(orgs, search, status) : []), [orgs, search, status]);
  const counts = { all: orgs?.length || 0, active: orgs?.filter((o) => o.is_active).length || 0, suspended: orgs?.filter((o) => !o.is_active).length || 0 };

  const create = async (data) => {
    const response = await platformAPI.createOrg(data);
    await refresh();
    navigate(`/admin/platform/organizations/${response.data.id}`);
  };
  const manage = async (org) => {
    await switchOrg(org.id);
    navigate('/admin');
  };

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <PageHeader title="Organizations" subtitle={orgs ? `${counts.all} organizations · ${counts.active} active` : ' '}
        action={<Button variant="contained" startIcon={<Add />} onClick={() => setCreating(true)} sx={{ flexShrink: 0 }}>New organization</Button>} />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {orgs?.length > 0 && <Toolbar search={search} setSearch={setSearch} status={status} setStatus={setStatus} counts={counts} />}
      <OrgGrid orgs={orgs} visible={visible} stats={stats} onOpen={(o) => navigate(`/admin/platform/organizations/${o.id}`)}
        onManage={manage} onCreate={() => setCreating(true)} onClear={() => { setSearch(''); setStatus('all'); }} />
      <CreateOrgWizard open={creating} onClose={() => setCreating(false)} onCreate={create} />
    </Container>
  );
};

export default OrganizationList;
