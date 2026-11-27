import { Grid, Box } from '@mui/material';
import {
  Person, Sell, FormatQuote, MailOutline, Share, Notes, Event,
  AlternateEmail, ToggleOn, Image as ImageIcon, MarkEmailRead, Reply, Favorite,
} from '@mui/icons-material';
import { SectionCard, SwitchRow, DebouncedTextField } from '../details/fields';
import ItemListEditor from './ItemListEditor';

const SERVICE_FIELDS = [
  { key: 'title', label: 'Title', placeholder: 'Wedding coverage' },
  { key: 'price', label: 'Price', placeholder: 'From $2,400' },
  { key: 'description', label: 'Description', multiline: true, wide: true },
];
const TESTIMONIAL_FIELDS = [
  { key: 'author', label: 'Name', placeholder: 'Sam and Alex' },
  { key: 'context', label: 'Context', placeholder: 'Wedding, June 2026' },
  { key: 'quote', label: 'Quote', multiline: true, wide: true },
];
const SOCIAL_FIELDS = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'x', label: 'X' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'vimeo', label: 'Vimeo' },
  { key: 'website', label: 'Website' },
];

const AboutCard = ({ about, editor }) => (
  <SectionCard icon={<Person />} title="About" subtitle="Your story, shown with your portrait (upload it under Brand)">
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <DebouncedTextField fullWidth label="Heading" value={about.heading} onChange={(v) => editor.patchSetting('about', { heading: v })} />
      <DebouncedTextField fullWidth multiline minRows={5} maxRows={16} label="Bio" value={about.body}
        onChange={(v) => editor.patchSetting('about', { body: v })} helperText="Leave a blank line between paragraphs. The first paragraph is shown larger." />
      <DebouncedTextField fullWidth label="Location" placeholder="Boston, MA" value={about.location}
        onChange={(v) => editor.patchSetting('about', { location: v })} />
    </Box>
    <SwitchRow icon={<ImageIcon />} label="Show portrait" description="Display your portrait beside the bio"
      checked={about.show_portrait} onChange={(v) => editor.patchSetting('about', { show_portrait: v })} />
  </SectionCard>
);

const ContactCard = ({ contact, editor }) => (
  <SectionCard icon={<MailOutline />} title="Contact form" subtitle="Messages arrive in your Inquiries inbox" flush>
    <SwitchRow icon={<ToggleOn />} label="Enable contact form" description="Adds the contact section to your landing page"
      checked={contact.enabled} onChange={(v) => editor.patchSetting('contact', { enabled: v })} />
    {contact.enabled && (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <DebouncedTextField fullWidth size="small" label="Heading" value={contact.heading} onChange={(v) => editor.patchSetting('contact', { heading: v })} />
        <DebouncedTextField fullWidth size="small" multiline minRows={2} label="Intro text" value={contact.blurb}
          placeholder="Tell me about your plans and I'll get back to you within two days."
          onChange={(v) => editor.patchSetting('contact', { blurb: v })} />
      </Box>
    )}
    <SwitchRow icon={<AlternateEmail />} label="Show contact email" description="Display the organization's contact email publicly"
      checked={contact.show_email} onChange={(v) => editor.patchSetting('contact', { show_email: v })} />
    <SwitchRow icon={<Event />} label="Ask for an event date" description="Useful for weddings and sessions"
      checked={contact.ask_event_date} onChange={(v) => editor.patchSetting('contact', { ask_event_date: v })} />
  </SectionCard>
);

const VisitorEmailsCard = ({ emails, editor }) => (
  <SectionCard icon={<MarkEmailRead />} title="Emails to visitors" subtitle="Sent in your site's theme, with replies coming back to you" flush>
    <SwitchRow icon={<Reply />} label="Auto-reply to inquiries" description="Confirm to the sender that their message arrived"
      checked={emails.contact_auto_reply} onChange={(v) => editor.patchSetting('emails', { contact_auto_reply: v })} />
    <SwitchRow icon={<Favorite />} label="Proofing receipts" description="Confirm to clients that their photo selection was received"
      checked={emails.proofing_receipt} onChange={(v) => editor.patchSetting('emails', { proofing_receipt: v })} />
  </SectionCard>
);

const SocialCard = ({ social, footer, editor }) => (
  <SectionCard icon={<Share />} title="Social & footer" subtitle="Handles or full links; shown in the footer and contact section">
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
      {SOCIAL_FIELDS.map((f) => (
        <DebouncedTextField key={f.key} size="small" label={f.label} value={social[f.key] || ''}
          onChange={(v) => editor.patchSetting('social', { [f.key]: v })} />
      ))}
    </Box>
    <DebouncedTextField fullWidth size="small" label="Footer text" value={footer} sx={{ mt: 2.5 }}
      slotProps={{ input: { startAdornment: <Notes fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} /> } }}
      onChange={(v) => editor.setSetting('footer_text', v)} />
  </SectionCard>
);

// Portfolio content for the landing page sections.
const PortfolioTab = ({ org, editor }) => {
  const { settings } = org;
  return (
    <Grid container spacing={{ xs: 2, sm: 2.5 }}>
      <Grid size={{ xs: 12, md: 7 }} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
        <AboutCard about={settings.about} editor={editor} />
        <SectionCard icon={<Sell />} title="Services" subtitle="Packages and pricing">
          <ItemListEditor items={settings.services} onChange={(v) => editor.setSetting('services', v)} fields={SERVICE_FIELDS}
            noun="service" max={12} emptyText="No services yet. Add your packages so visitors know what you offer." />
        </SectionCard>
        <SectionCard icon={<FormatQuote />} title="Testimonials" subtitle="Quotes from happy clients">
          <ItemListEditor items={settings.testimonials} onChange={(v) => editor.setSetting('testimonials', v)} fields={TESTIMONIAL_FIELDS}
            noun="testimonial" max={12} emptyText="No testimonials yet." />
        </SectionCard>
      </Grid>
      <Grid size={{ xs: 12, md: 5 }} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>
        <ContactCard contact={settings.contact} editor={editor} />
        <VisitorEmailsCard emails={settings.emails} editor={editor} />
        <SocialCard social={settings.social} footer={settings.footer_text} editor={editor} />
      </Grid>
    </Grid>
  );
};

export default PortfolioTab;
