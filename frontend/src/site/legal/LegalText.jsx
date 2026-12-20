import { Fragment, useMemo } from 'react';
import { Box, Link, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { parseInline, parseLegal } from './legalText';

const Inline = ({ text }) => parseInline(text).map((part, i) => {
  const key = `${part.kind}-${i}`;
  if (part.kind === 'bold') return <Box key={key} component="strong" sx={{ fontWeight: 650, color: 'text.primary' }}>{part.value}</Box>;
  if (part.kind === 'url') return <Link key={key} href={part.value} target="_blank" rel="noopener noreferrer">{part.value}</Link>;
  if (part.kind === 'email') return <Link key={key} href={`mailto:${part.value}`}>{part.value}</Link>;
  return <Fragment key={key}>{part.value}</Fragment>;
});

// Headings of a legal document, for a table of contents.
export const useLegalOutline = (body) => useMemo(
  () => parseLegal(body).filter((b) => b.type === 'h2'), [body]);

// Renders a legal document body. Works in both the public site theme and
// the admin theme (for the live preview), so `theme.site` is optional.
const LegalText = ({ body, compact = false }) => {
  const theme = useTheme();
  const spec = theme.site;
  const blocks = useMemo(() => parseLegal(body), [body]);
  const headingFont = spec?.headingFont || theme.typography.fontFamily;
  const accent = spec?.accent || theme.palette.primary.main;

  return (
    <Box sx={{
      color: 'text.secondary', fontSize: compact ? '0.86rem' : { xs: '1rem', md: '1.04rem' }, lineHeight: 1.8,
      '& p': { m: 0, mb: compact ? 1.25 : 2 },
      '& ul': { m: 0, mb: compact ? 1.5 : 2.5, pl: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: compact ? 0.75 : 1.25 },
      '& li': { position: 'relative', pl: 2.5 },
      '& li::before': { content: '""', position: 'absolute', left: 2, top: '0.8em', width: 6, height: 6, borderRadius: '50%', bgcolor: alpha(accent, 0.7) },
      '& a': { color: 'primary.main', textUnderlineOffset: '3px', wordBreak: 'break-word' },
    }}>
      {blocks.map((block, i) => {
        if (block.type === 'h2') {
          return (
            <Typography key={i} id={compact ? undefined : block.id} component="h2" sx={{
              fontFamily: headingFont, fontWeight: spec?.headingWeight || 700, textTransform: spec?.headingTransform || 'none',
              letterSpacing: spec?.headingTracking || '-0.01em', color: 'text.primary', scrollMarginTop: 110,
              fontSize: compact ? '1.05rem' : { xs: '1.35rem', md: spec?.style === 'cinema' ? '2rem' : '1.55rem' },
              lineHeight: 1.25, mt: i === 0 ? 0 : (compact ? 2.5 : 5), mb: compact ? 1 : 1.75,
            }}>
              {block.text}
            </Typography>
          );
        }
        if (block.type === 'h3') {
          return <Typography key={i} component="h3" sx={{ fontWeight: 650, color: 'text.primary', fontSize: compact ? '0.95rem' : '1.1rem', mt: compact ? 2 : 3.5, mb: 1 }}>{block.text}</Typography>;
        }
        if (block.type === 'ul') {
          return <ul key={i}>{block.items.map((item, j) => <li key={j}><Inline text={item} /></li>)}</ul>;
        }
        return <p key={i}><Inline text={block.text} /></p>;
      })}
    </Box>
  );
};

export default LegalText;
