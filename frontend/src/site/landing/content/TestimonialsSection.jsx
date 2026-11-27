import { useEffect, useState } from 'react';
import { Box, IconButton, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ChevronLeft, ChevronRight } from '@mui/icons-material';
import { useSite } from '../../SiteContext';
import { useReducedMotion } from '../../layout/useScrolled';
import Section, { SectionTitle } from '../Section';
import Reveal from '../Reveal';

const ROTATE_MS = 9000;

const Quote = ({ item, spec }) => (
  <Box component="figure" sx={{ m: 0, textAlign: 'center' }}>
    <Typography aria-hidden sx={{ fontFamily: spec.headingFont, fontSize: '5rem', lineHeight: 0.6, color: alpha(spec.accent, 0.5), mb: 2 }}>
      &ldquo;
    </Typography>
    <Typography component="blockquote" sx={{
      m: 0, fontFamily: spec.style === 'minimal' || spec.style === 'neon' ? spec.bodyFont : spec.headingFont,
      fontSize: spec.style === 'cinema' ? { xs: '1.7rem', md: '2.4rem' } : { xs: '1.3rem', md: '1.75rem' },
      fontWeight: spec.style === 'minimal' ? 500 : 400, lineHeight: 1.45, textTransform: 'none', letterSpacing: spec.style === 'cinema' ? '0.02em' : 0,
      fontStyle: spec.style === 'atelier' || spec.style === 'editorial' ? 'italic' : 'normal',
    }}>
      {item.quote}
    </Typography>
    {(item.author || item.context) && (
      <Box component="figcaption" sx={{ mt: 3 }}>
        {item.author && <Typography fontWeight={700}>{item.author}</Typography>}
        {item.context && <Typography variant="body2" color="text.secondary">{item.context}</Typography>}
      </Box>
    )}
  </Box>
);

const useRotation = (count) => {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (count < 2 || paused || reduced) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => clearInterval(timer);
  }, [count, paused, reduced]);
  const step = (delta) => setIndex((i) => (i + delta + count) % count);
  return { index, step, setIndex, setPaused };
};

const Dots = ({ count, index, onSelect }) => (
  <Box sx={{ display: 'flex', gap: 1 }}>
    {Array.from({ length: count }, (_, i) => (
      <Box key={i} component="button" aria-label={`Show testimonial ${i + 1}`} aria-current={i === index} onClick={() => onSelect(i)}
        sx={{ width: i === index ? 24 : 8, height: 8, p: 0, border: 0, borderRadius: 4, cursor: 'pointer', transition: 'width 0.3s ease',
          bgcolor: i === index ? 'primary.main' : 'divider' }} />
    ))}
  </Box>
);

// One quote at a time, rotating slowly, with manual controls.
const TestimonialsSection = () => {
  const spec = useTheme().site;
  const { site } = useSite();
  const items = site.settings.testimonials;
  const { index, step, setIndex, setPaused } = useRotation(items.length);

  return (
    <Section id="testimonials" tone="tint">
      <SectionTitle eyebrow="Kind words" title="Testimonials" align="center" />
      <Reveal sx={{ maxWidth: 880, mx: 'auto' }}>
        <Box onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-live="polite" sx={{ minHeight: { xs: 260, md: 240 } }}>
          <Box key={index} sx={{ animation: 'quoteIn 0.7s ease', '@keyframes quoteIn': { from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'none' } },
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
            <Quote item={items[index]} spec={spec} />
          </Box>
        </Box>
        {items.length > 1 && (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, mt: 4 }}>
            <IconButton onClick={() => step(-1)} aria-label="Previous testimonial"><ChevronLeft /></IconButton>
            <Dots count={items.length} index={index} onSelect={setIndex} />
            <IconButton onClick={() => step(1)} aria-label="Next testimonial"><ChevronRight /></IconButton>
          </Box>
        )}
      </Reveal>
    </Section>
  );
};

export default TestimonialsSection;
