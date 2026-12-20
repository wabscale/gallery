import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, ButtonBase, Chip, Menu, MenuItem, Skeleton, Switch, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  CheckCircle, EditNote, GavelRounded, OpenInNew, ShieldOutlined, CookieOutlined, ContentCopy, RadioButtonUnchecked,
} from '@mui/icons-material';
import { orgAPI, absoluteUrl } from '../../../services/api';
import { SectionCard, DebouncedTextField } from '../details/fields';
import LegalText from '../../../site/legal/LegalText';

const DOCS = [
  { id: 'privacy', label: 'Privacy policy', path: '/privacy', icon: <ShieldOutlined /> },
  { id: 'terms', label: 'Terms of use', path: '/terms', icon: <GavelRounded /> },
];
const CUSTOM = 'custom';
const PLACEHOLDERS = ['org_name', 'contact_email', 'contact_line', 'site_url'];

const fill = (text, values) => (text || '').replace(/\{(org_name|contact_email|contact_line|site_url)\}/g, (_, key) => values?.[key] ?? '');
const today = () => new Date().toISOString().slice(0, 10);

const useLegalCatalog = () => {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    orgAPI.legalTemplates().then((r) => setCatalog(r.data)).catch(() => setError('Could not load the sample templates'));
  }, []);
  return { catalog, error };
};

const isLive = (entry) => entry.enabled && (entry.template !== CUSTOM || Boolean(entry.custom_body.trim()));

const DocSwitcher = ({ value, onChange, legal }) => (
  <Box role="tablist" aria-label="Legal page" sx={{ display: 'inline-flex', p: 0.5, gap: 0.5, borderRadius: 2.5, bgcolor: (t) => alpha(t.palette.text.primary, 0.05), border: '1px solid', borderColor: 'divider' }}>
    {DOCS.map((doc) => {
      const selected = doc.id === value;
      const live = isLive(legal[doc.id]);
      return (
        <ButtonBase key={doc.id} role="tab" aria-selected={selected} onClick={() => onChange(doc.id)} sx={{
          gap: 1, px: { xs: 1.5, sm: 2 }, py: 1, borderRadius: 2, fontWeight: 600, fontSize: '0.88rem', transition: 'all 0.2s',
          color: selected ? 'text.primary' : 'text.secondary', bgcolor: selected ? 'background.paper' : 'transparent',
          boxShadow: selected ? (t) => `0 1px 3px ${alpha('#000', t.palette.mode === 'dark' ? 0.5 : 0.12)}` : 'none',
          '& svg': { fontSize: 18, color: selected ? 'primary.main' : 'inherit' },
        }}>
          {doc.icon} {doc.label}
          <Box component="span" title={live ? 'Published' : 'Hidden'} sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: live ? 'success.main' : 'text.disabled' }} />
        </ButtonBase>
      );
    })}
  </Box>
);

const TemplateCard = ({ label, description, selected, onSelect, icon }) => (
  <ButtonBase role="radio" aria-checked={selected} onClick={onSelect} sx={{
    display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.75, textAlign: 'left', borderRadius: 2, width: '100%',
    border: '1.5px solid', borderColor: selected ? 'primary.main' : 'divider',
    bgcolor: selected ? (t) => alpha(t.palette.primary.main, 0.06) : 'transparent',
    boxShadow: selected ? (t) => `0 0 0 3px ${alpha(t.palette.primary.main, 0.12)}` : 'none',
    transition: 'border-color 0.2s, background-color 0.2s, box-shadow 0.2s',
    '@media (hover: hover)': { '&:hover': { borderColor: selected ? 'primary.main' : 'text.secondary' } },
  }}>
    <Box sx={{ mt: 0.15, color: selected ? 'primary.main' : 'text.disabled', display: 'flex', '& svg': { fontSize: 20 } }}>
      {selected ? <CheckCircle /> : icon || <RadioButtonUnchecked />}
    </Box>
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" fontWeight={700}>{label}</Typography>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.5, mt: 0.25 }}>{description}</Typography>
    </Box>
  </ButtonBase>
);

const TemplatePicker = ({ templates, value, onSelect }) => (
  <Box role="radiogroup" aria-label="Template" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.25 }}>
    {templates.map((t) => (
      <TemplateCard key={t.id} label={t.label} description={t.description} selected={value === t.id} onSelect={() => onSelect(t.id)} />
    ))}
    <TemplateCard label="Write your own" description="Your own wording, with headings, bullets and placeholders." icon={<EditNote />}
      selected={value === CUSTOM} onSelect={() => onSelect(CUSTOM)} />
  </Box>
);

const SyntaxHints = () => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75, mt: 1.25 }}>
    {['## Heading', '- Bullet', '**bold**', ...PLACEHOLDERS.map((p) => `{${p}}`)].map((hint) => (
      <Chip key={hint} label={hint} size="small" variant="outlined"
        sx={{ height: 22, fontFamily: 'monospace', fontSize: '0.72rem', color: 'text.secondary' }} />
    ))}
  </Box>
);

const StartFrom = ({ templates, onPick }) => {
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <Button size="small" startIcon={<ContentCopy fontSize="small" />} onClick={(e) => setAnchor(e.currentTarget)}>Start from a sample</Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {templates.map((t) => (
          <MenuItem key={t.id} onClick={() => { setAnchor(null); onPick(t.body); }}>{t.label}</MenuItem>
        ))}
      </Menu>
    </>
  );
};

const CustomEditor = ({ entry, templates, onChange }) => (
  <Box sx={{ mt: 2.5 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
      <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: '0.08em' }}>Your text</Typography>
      <StartFrom templates={templates} onPick={(body) => onChange({ custom_body: body })} />
    </Box>
    <DebouncedTextField fullWidth multiline minRows={12} maxRows={28} value={entry.custom_body}
      placeholder={'## Who we are\n\nWrite in plain paragraphs. Start a line with ## for a heading or - for a bullet.'}
      onChange={(v) => onChange({ custom_body: v })}
      sx={{ '& textarea': { fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.82rem', lineHeight: 1.65 } }} />
    <SyntaxHints />
    {!entry.custom_body.trim() && (
      <Alert severity="warning" variant="outlined" sx={{ mt: 2 }}>The page stays hidden until you add some text.</Alert>
    )}
  </Box>
);

const PreviewFrame = ({ url, title, updated, body, live }) => (
  <Box sx={{ borderRadius: 3, overflow: 'hidden', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper',
    boxShadow: (t) => `0 18px 50px ${alpha('#000', t.palette.mode === 'dark' ? 0.45 : 0.1)}` }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1.75, py: 1.1, borderBottom: '1px solid', borderColor: 'divider', bgcolor: (t) => alpha(t.palette.text.primary, 0.03) }}>
      <Box sx={{ display: 'flex', gap: 0.6 }}>{['#ff5f57', '#febc2e', '#28c840'].map((c) => <Box key={c} sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: c, opacity: 0.85 }} />)}</Box>
      <Typography noWrap sx={{ flex: 1, textAlign: 'center', fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace', px: 1.5, py: 0.4, borderRadius: 1.5, bgcolor: (t) => alpha(t.palette.text.primary, 0.05) }}>
        {url}
      </Typography>
      <Chip size="small" label={live ? 'Published' : 'Hidden'} color={live ? 'success' : 'default'} variant="outlined" sx={{ height: 22, fontWeight: 600 }} />
    </Box>
    <Box sx={{ maxHeight: { lg: 'calc(100vh - 260px)' }, minHeight: 320, overflowY: 'auto', px: { xs: 2.5, sm: 4 }, py: { xs: 3, sm: 4 }, opacity: live ? 1 : 0.55, transition: 'opacity 0.3s' }}>
      <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'primary.main', mb: 1 }}>Legal</Typography>
      <Typography variant="h4" sx={{ fontWeight: 700, fontSize: '1.8rem', mb: 0.75 }}>{title}</Typography>
      {updated && <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 3 }}>Last updated {new Date(`${updated}T00:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</Typography>}
      {body.trim() ? <LegalText body={body} compact /> : <Typography color="text.secondary" variant="body2">Nothing to show yet.</Typography>}
    </Box>
  </Box>
);

const DocEditor = ({ doc, entry, templates, onChange }) => (
  <SectionCard icon={doc.icon} title={doc.label} subtitle={`Shown at ${doc.path} and linked in your site's footer`}
    action={<Switch checked={entry.enabled} onChange={(e) => onChange({ enabled: e.target.checked })} inputProps={{ 'aria-label': `Publish ${doc.label}` }} />}>
    <Typography variant="overline" color="text.secondary" component="div" sx={{ letterSpacing: '0.08em', mb: 1 }}>Start from</Typography>
    <TemplatePicker templates={templates} value={entry.template} onSelect={(template) => onChange({ template })} />
    {entry.template === CUSTOM && <CustomEditor entry={entry} templates={templates} onChange={onChange} />}
  </SectionCard>
);

const Intro = () => (
  <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', p: 2, mb: 2.5, borderRadius: 2.5, border: '1px solid', borderColor: 'divider',
    bgcolor: (t) => alpha(t.palette.info.main, 0.05) }}>
    <CookieOutlined color="info" sx={{ mt: 0.25 }} />
    <Typography variant="body2" color="text.secondary">
      Every sample is filled in with your organization's name and contact email. Your site sets only essential cookies and counts visitors
      without cookies, so it needs no cookie banner: the privacy samples explain this to visitors. Samples are a starting point, not legal advice.
    </Typography>
  </Box>
);

// Privacy policy and terms pages: pick a sample or write custom text, with a live preview.
const LegalTab = ({ org, editor }) => {
  const { catalog, error } = useLegalCatalog();
  const [docId, setDocId] = useState('privacy');
  const doc = DOCS.find((d) => d.id === docId);
  const legal = org.settings.legal;
  const entry = legal[docId];
  const templates = useMemo(() => catalog?.templates[docId] || [], [catalog, docId]);
  const body = entry.template === CUSTOM ? fill(entry.custom_body, catalog?.placeholders)
    : templates.find((t) => t.id === entry.template)?.body || '';
  const update = (patch) => editor.patchSetting('legal', { [docId]: { ...entry, ...patch, updated: today() } });

  return (
    <Box>
      <Intro />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 2.5 }}>
        <DocSwitcher value={docId} onChange={setDocId} legal={legal} />
        <Button size="small" endIcon={<OpenInNew fontSize="small" />} href={`${absoluteUrl(org.site_url)}${doc.path}`} target="_blank"
          rel="noopener noreferrer" disabled={!isLive(entry)}>View on site</Button>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: 3, alignItems: 'start' }}>
        {catalog ? <DocEditor doc={doc} entry={entry} templates={templates} onChange={update} />
          : <Skeleton variant="rounded" height={420} />}
        <Box sx={{ position: { lg: 'sticky' }, top: { lg: 24 } }}>
          {catalog ? <PreviewFrame url={`${org.primary_domain || absoluteUrl(org.site_url).replace(/^https?:\/\//, '')}${doc.path}`}
            title={catalog.titles[docId]} updated={entry.updated} body={body} live={isLive(entry)} />
            : <Skeleton variant="rounded" height={420} />}
        </Box>
      </Box>
    </Box>
  );
};

export default LegalTab;
