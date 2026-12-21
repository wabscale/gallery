import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router';
import {
  Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Typography,
  IconButton, AppBar, Toolbar, useMediaQuery, Menu, MenuItem, Avatar, Tooltip, Chip, Divider,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  SpaceDashboard, PhotoLibrary, Groups, Palette, Logout, LightMode, DarkMode, Menu as MenuIcon,
  Inbox, Domain, ManageAccounts, History, UnfoldMore, Check, OpenInNew, Insights, Bolt, Dns, AddToDrive, ViewQuilt,
} from '@mui/icons-material';
import { useAuth } from '../../hooks/useAuth';
import { useAdminOrg } from '../../hooks/useAdminOrg';
import { useThemeMode } from '../../App';
import { absoluteUrl } from '../../services/api';

const DRAWER_WIDTH = 264;

const ORG_NAV = [
  { label: 'Dashboard', path: '/admin', icon: <SpaceDashboard /> },
  { label: 'Galleries', path: '/admin/galleries', icon: <PhotoLibrary /> },
  { label: 'Drive sync', path: '/admin/drive-sync', icon: <AddToDrive /> },
  { label: 'Inquiries', path: '/admin/inquiries', icon: <Inbox /> },
  { label: 'Site & branding', path: '/admin/site', icon: <Palette />, orgAdmin: true },
  { label: 'Landing order', path: '/admin/landing-order', icon: <ViewQuilt />, orgAdmin: true },
  { label: 'Team', path: '/admin/team', icon: <Groups /> },
  { label: 'Activity', path: '/admin/activity', icon: <Bolt /> },
];

const PLATFORM_NAV = [
  { label: 'Overview', path: '/admin/platform', icon: <Insights /> },
  { label: 'Organizations', path: '/admin/platform/organizations', icon: <Domain /> },
  { label: 'All users', path: '/admin/platform/users', icon: <ManageAccounts /> },
  { label: 'System', path: '/admin/platform/system', icon: <Dns /> },
  { label: 'Audit log', path: '/admin/platform/audit', icon: <History /> },
];

const isActivePath = (pathname, path) => {
  if (path === '/admin' || path === '/admin/platform') return pathname === path;
  return pathname.startsWith(path);
};

export const OrgMark = ({ org, size = 36 }) => (
  <Avatar
    variant="rounded"
    src={org?.logo_url || undefined}
    alt={org?.name}
    sx={{
      width: size, height: size, fontSize: size * 0.42, fontWeight: 700, borderRadius: 1.5,
      color: 'primary.main',
      bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
      border: '1px solid', borderColor: (theme) => alpha(theme.palette.primary.main, 0.3),
      '& img': { objectFit: 'contain', p: 0.5, bgcolor: 'background.paper' },
    }}
  >
    {(org?.name || '?').slice(0, 1).toUpperCase()}
  </Avatar>
);

const OrgSwitcher = ({ onNavigate }) => {
  const { org, available, switchOrg } = useAdminOrg();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState(null);
  const canSwitch = available.length > 1;

  const choose = async (id) => {
    setAnchor(null);
    if (id !== org?.id) {
      await switchOrg(id);
      navigate('/admin');
      onNavigate();
    }
  };

  return (
    <>
      <Box
        component={canSwitch ? 'button' : 'div'}
        onClick={canSwitch ? (e) => setAnchor(e.currentTarget) : undefined}
        aria-label={canSwitch ? 'Switch organization' : undefined}
        sx={{
          display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', p: 1.25, m: 0, textAlign: 'left',
          border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: 'transparent', color: 'inherit',
          font: 'inherit', cursor: canSwitch ? 'pointer' : 'default', transition: 'border-color 0.2s, background-color 0.2s',
          '@media (hover: hover)': canSwitch ? { '&:hover': { borderColor: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.05) } } : {},
        }}
      >
        <OrgMark org={org} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" fontWeight={700} noWrap>{org?.name || 'Loading...'}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {org?.primary_domain || (org ? `/o/${org.slug}` : '')}
          </Typography>
        </Box>
        {canSwitch && <UnfoldMore fontSize="small" sx={{ color: 'text.secondary' }} />}
      </Box>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { width: DRAWER_WIDTH - 24, maxHeight: 420 } } }}>
        <ListSubheader sx={{ lineHeight: '32px', bgcolor: 'background.paper' }}>{user?.is_super_admin ? 'Work in organization' : 'Your organizations'}</ListSubheader>
        {available.map((o) => (
          <MenuItem key={o.id} onClick={() => choose(o.id)} selected={o.id === org?.id} sx={{ gap: 1.5 }}>
            <OrgMark org={o} size={28} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600} noWrap>{o.name}</Typography>
              {!o.is_active ? <Typography variant="caption" color="error.main">Suspended</Typography>
                : !user?.is_super_admin && <Typography variant="caption" color="text.secondary">{o.role === 'editor' ? 'Editor' : 'Admin'}</Typography>}
            </Box>
            {o.id === org?.id && <Check fontSize="small" color="primary" />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

const NavList = ({ title, items, onNavigate }) => {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <List
      dense
      subheader={title && (
        <ListSubheader disableSticky sx={{ bgcolor: 'transparent', lineHeight: '28px', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
          {title}
        </ListSubheader>
      )}
      sx={{ px: 1.5 }}
    >
      {items.map((item) => {
        const active = isActivePath(location.pathname, item.path);
        return (
          <ListItemButton
            key={item.path}
            selected={active}
            onClick={() => { navigate(item.path); onNavigate(); }}
            sx={{
              borderRadius: 1.5, mb: 0.25, py: 0.85,
              '&.Mui-selected': {
                bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
                color: 'primary.main',
                '& .MuiListItemIcon-root': { color: 'primary.main' },
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 34, '& svg': { fontSize: 20 } }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} slotProps={{ primary: { fontWeight: active ? 700 : 500, fontSize: '0.875rem' } }} />
          </ListItemButton>
        );
      })}
    </List>
  );
};

const UserFooter = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const { org } = useAdminOrg();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <Box sx={{ p: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 0.5 }}>
        <Tooltip title="Account and security">
        <Box component="button" onClick={() => navigate('/admin/account')} aria-label="Account and security"
          sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0, p: 0.5, ml: -0.5, border: 0, borderRadius: 1.5,
            bgcolor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer',
            '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } } }}>
        <Avatar sx={{ width: 32, height: 32, fontSize: '0.85rem', fontWeight: 700, bgcolor: (t) => alpha(t.palette.secondary.main, 0.15), color: 'secondary.main' }}>
          {user?.username?.slice(0, 1).toUpperCase()}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={600} noWrap>{user?.username}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {user?.is_super_admin ? 'Super admin' : user?.role === 'editor' ? 'Editor' : 'Admin'}
          </Typography>
        </Box>
        </Box>
        </Tooltip>
        {org?.primary_domain !== undefined && (
          <Tooltip title="View public site">
            <IconButton size="small" component="a" target="_blank" rel="noopener noreferrer"
              href={absoluteUrl(org.primary_domain ? `https://${org.primary_domain}` : `/o/${org.slug}`)}>
              <OpenInNew fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={mode === 'dark' ? 'Light mode' : 'Dark mode'}>
          <IconButton size="small" onClick={toggleMode}>{mode === 'dark' ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}</IconButton>
        </Tooltip>
        <Tooltip title="Log out">
          <IconButton size="small" onClick={handleLogout}><Logout fontSize="small" /></IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
};

const DrawerContents = ({ onNavigate }) => {
  const { user } = useAuth();
  const orgNav = ORG_NAV.filter((item) => !item.orgAdmin || user?.is_org_admin);
  return (
    <>
      <Box sx={{ px: 2, pt: 2, pb: 1 }}>
        <OrgSwitcher onNavigate={onNavigate} />
      </Box>
      <Box sx={{ flex: 1, overflowY: 'auto', pb: 1 }}>
        <NavList title="Organization" items={orgNav} onNavigate={onNavigate} />
        {user?.is_super_admin && (
          <>
            <Divider sx={{ mx: 2, my: 1 }} />
            <NavList
              title={<Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>Platform <Chip label="Super" size="small" color="secondary" sx={{ height: 16, fontSize: '0.6rem' }} /></Box>}
              items={PLATFORM_NAV}
              onNavigate={onNavigate}
            />
          </>
        )}
      </Box>
      <UserFooter />
    </>
  );
};

const drawerPaperSx = {
  '& .MuiDrawer-paper': {
    width: DRAWER_WIDTH,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    borderRight: '1px solid',
    borderColor: 'divider',
  },
};

const currentLabel = (pathname) => [...ORG_NAV, ...PLATFORM_NAV]
  .filter((item) => isActivePath(pathname, item.path))
  .sort((a, b) => b.path.length - a.path.length)[0]?.label || 'Admin';

const AdminLayout = ({ children }) => {
  const isDesktop = useMediaQuery((theme) => theme.breakpoints.up('md'), { noSsr: true });
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { epoch, org } = useAdminOrg();

  return (
    <Box sx={{ display: 'flex', flexDirection: isDesktop ? 'row' : 'column', minHeight: '100vh' }}>
      {isDesktop ? (
        <Drawer variant="permanent" sx={{ width: DRAWER_WIDTH, flexShrink: 0, ...drawerPaperSx }}>
          <DrawerContents onNavigate={() => {}} />
        </Drawer>
      ) : (
        <>
          <Drawer variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }} sx={drawerPaperSx}>
            <DrawerContents onNavigate={() => setMobileOpen(false)} />
          </Drawer>
          <AppBar position="sticky">
            <Toolbar variant="dense">
              <IconButton edge="start" color="inherit" onClick={() => setMobileOpen(true)} aria-label="Open menu">
                <MenuIcon />
              </IconButton>
              <Typography variant="subtitle1" noWrap sx={{ ml: 1, flex: 1 }}>{currentLabel(location.pathname)}</Typography>
              <OrgMark org={org} size={28} />
            </Toolbar>
          </AppBar>
        </>
      )}
      {/* clip (not auto) so main isn't a scroll container, which would break position: sticky */}
      <Box component="main" key={epoch} sx={{ flexGrow: 1, minWidth: 0, overflowX: 'clip' }}>
        {org ? children : null}
      </Box>
    </Box>
  );
};

export default AdminLayout;
