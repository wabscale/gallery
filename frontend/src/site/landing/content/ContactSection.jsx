import { useState } from 'react';
import { Box, Button, Link, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CheckCircleRounded, MailOutlineRounded } from '@mui/icons-material';
import { useSite } from '../../SiteContext';
import { socialLinks } from '../../layout/socialLinks';
import Section, { SectionTitle } from '../Section';
import Reveal from '../Reveal';
import { printShadow } from '../../themes';
import ContactForm from './ContactForm';

const panelSx = (spec) => ({
  p: { xs: 3, md: 5 },
  borderRadius: `${Math.min(spec.radius, 24)}px`,
  bgcolor: spec.mode === 'dark' ? alpha('#ffffff', 0.03) : spec.paper,
  border: '1px solid',
  borderColor: spec.style === 'neon' ? alpha(spec.accent, 0.2) : 'divider',
  boxShadow: spec.style === 'atelier' ? printShadow(spec, 0.4) : 'none',
});

const Sent = ({ onReset }) => (
  <Box role="status" sx={{ textAlign: 'center', py: 6 }}>
    <CheckCircleRounded color="primary" sx={{ fontSize: 56, mb: 2 }} />
    <Typography variant="h4" sx={{ fontSize: '1.8rem', mb: 1 }}>Message sent</Typography>
    <Typography color="text.secondary" sx={{ mb: 3 }}>Thank you for reaching out. You will hear back soon.</Typography>
    <Button onClick={onReset}>Send another message</Button>
  </Box>
);

const Details = ({ site }) => {
  const links = socialLinks(site.settings.social);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {site.contact_email && (
        <Link href={`mailto:${site.contact_email}`} underline="hover" color="text.primary"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25, fontWeight: 600, wordBreak: 'break-all' }}>
          <MailOutlineRounded color="primary" /> {site.contact_email}
        </Link>
      )}
      {links.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {links.map(({ key, label, href, Icon }) => (
            <Link key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} color="text.secondary"
              sx={{ display: 'inline-flex', p: 1, borderRadius: '50%', border: '1px solid', borderColor: 'divider', '&:hover': { color: 'primary.main', borderColor: 'primary.main' } }}>
              <Icon fontSize="small" />
            </Link>
          ))}
        </Box>
      )}
    </Box>
  );
};

const ContactSection = () => {
  const spec = useTheme().site;
  const { site } = useSite();
  const contact = site.settings.contact;
  const [sent, setSent] = useState(false);

  return (
    <Section id="contact">
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '5fr 7fr' }, gap: { xs: 4, md: 8 }, alignItems: 'start' }}>
        <Box>
          <SectionTitle eyebrow="Contact" title={contact.heading || 'Get in touch'} subtitle={contact.blurb || undefined} />
          <Reveal delay={100}><Details site={site} /></Reveal>
        </Box>
        <Reveal delay={150} sx={panelSx(spec)}>
          {sent ? <Sent onReset={() => setSent(false)} />
            : <ContactForm services={site.settings.services} askEventDate={contact.ask_event_date} onSent={() => setSent(true)} />}
        </Reveal>
      </Box>
    </Section>
  );
};

export default ContactSection;
