import { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { useReducedMotion } from '../layout/useScrolled';

// Fades and lifts its children into view the first time they scroll on
// screen. Renders statically when the visitor prefers reduced motion.
const Reveal = ({ children, delay = 0, sx, component = 'div' }) => {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (reduced || !ref.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShown(true);
        observer.disconnect();
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [reduced]);

  const visible = reduced || shown;
  return (
    <Box ref={ref} component={component} sx={{
      opacity: visible ? 1 : 0,
      transform: visible ? 'none' : 'translateY(28px)',
      transition: reduced ? 'none' : `opacity 0.9s cubic-bezier(.2,.7,.2,1) ${delay}ms, transform 0.9s cubic-bezier(.2,.7,.2,1) ${delay}ms`,
      ...sx,
    }}>
      {children}
    </Box>
  );
};

export default Reveal;
