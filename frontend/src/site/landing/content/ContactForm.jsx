import { useState } from 'react';
import { Alert, Box, Button, MenuItem, TextField } from '@mui/material';
import { SendRounded } from '@mui/icons-material';
import { siteAPI } from '../../../services/api';

const EMPTY = { name: '', email: '', phone: '', service: '', event_date: '', message: '', company_website: '' };

// Off-screen field only bots fill in; the API silently drops those posts.
const Honeypot = ({ value, onChange }) => (
  <Box aria-hidden sx={{ position: 'absolute', left: -10000, width: 1, height: 1, overflow: 'hidden' }}>
    <label htmlFor="company_website">Company website</label>
    <input id="company_website" name="company_website" tabIndex={-1} autoComplete="off" value={value} onChange={onChange} />
  </Box>
);

const useContactForm = (onSent) => {
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      await siteAPI.sendInquiry(form);
      onSent({ name: form.name });
      setForm(EMPTY);
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  };
  return { form, set, submit, sending, error };
};

const ContactForm = ({ services, askEventDate, onSent }) => {
  const { form, set, submit, sending, error } = useContactForm(onSent);
  const titles = services.map((s) => s.title).filter(Boolean);

  return (
    <Box component="form" onSubmit={submit} noValidate={false} sx={{ position: 'relative', display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
      <Honeypot value={form.company_website} onChange={set('company_website')} />
      {error && <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>{error}</Alert>}
      <TextField label="Name" required value={form.name} onChange={set('name')} autoComplete="name" />
      <TextField label="Email" type="email" required value={form.email} onChange={set('email')} autoComplete="email" />
      <TextField label="Phone (optional)" type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" />
      {titles.length > 0 ? (
        <TextField select label="I'm interested in" value={form.service} onChange={set('service')}>
          <MenuItem value="">Not sure yet</MenuItem>
          {titles.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
        </TextField>
      ) : <Box sx={{ display: { xs: 'none', sm: 'block' } }} />}
      {askEventDate && (
        <TextField label="Event date" type="date" value={form.event_date} onChange={set('event_date')}
          slotProps={{ inputLabel: { shrink: true } }} sx={{ gridColumn: { sm: '1 / -1' } }} />
      )}
      <TextField label="Message" required multiline minRows={5} value={form.message} onChange={set('message')} sx={{ gridColumn: '1 / -1' }} />
      <Box sx={{ gridColumn: '1 / -1' }}>
        <Button type="submit" variant="contained" size="large" endIcon={<SendRounded />} disabled={sending} sx={{ px: 4, py: 1.4 }}>
          {sending ? 'Sending...' : 'Send message'}
        </Button>
      </Box>
    </Box>
  );
};

export default ContactForm;
