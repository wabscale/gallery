import { Box, Checkbox, FormControlLabel, InputAdornment, MenuItem, TextField, Typography } from '@mui/material';
import { AdminPanelSettings, Edit, MailOutline } from '@mui/icons-material';
import { OptionTiles } from '../details/fields';

export const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin', visual: <AdminPanelSettings /> },
  { value: 'editor', label: 'Editor', visual: <Edit /> },
];
const ROLE_HINT = {
  admin: 'Everything, including site branding and the team',
  editor: 'Galleries, uploads and inquiries only',
};
export const SUPER = 'super';

const EmailField = ({ value, onChange }) => (
  <TextField fullWidth autoFocus type="email" label="Their email" value={value} onChange={(e) => onChange(e.target.value)}
    autoComplete="off" helperText="They sign in with this email or the username they choose"
    slotProps={{ input: { startAdornment: <InputAdornment position="start"><MailOutline fontSize="small" /></InputAdornment> } }} />
);

// Platform only: which organization they join, or super admin for all of them.
const AccessSelect = ({ value, orgs, onChange }) => (
  <TextField select fullWidth label="Access" value={value} onChange={(e) => onChange(e.target.value)}>
    {orgs.map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
    <MenuItem value={SUPER}><Box component="span" sx={{ fontWeight: 600 }}>Super admin</Box>&nbsp;(every organization and the platform)</MenuItem>
  </TextField>
);

const RolePicker = ({ value, onChange }) => (
  <Box>
    <OptionTiles ariaLabel="Role" options={ROLE_OPTIONS} value={value} onChange={onChange} />
    <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>{ROLE_HINT[value]}</Typography>
  </Box>
);

const InviteFields = ({ form, set, orgs, showAccess }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, pt: 1 }}>
    <EmailField value={form.email} onChange={(email) => set({ email })} />
    {showAccess && <AccessSelect value={form.access} orgs={orgs} onChange={(access) => set({ access })} />}
    {form.access !== SUPER && <RolePicker value={form.role} onChange={(role) => set({ role })} />}
    <FormControlLabel label="Email the link to them"
      control={<Checkbox checked={form.sendEmail} onChange={(e) => set({ sendEmail: e.target.checked })} />} />
  </Box>
);

export default InviteFields;
