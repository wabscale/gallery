import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';

const LENGTH = 6;

// Six single-digit boxes: typing advances, backspace goes back, pasting or
// SMS/password-manager autofill fills all of them. Calls onComplete with the
// full code when the last digit lands.
const OtpInput = ({ value, onChange, onComplete, disabled, error, autoFocus = true }) => {
  const refs = useRef([]);
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] || '');

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const setCode = (code, focusIndex) => {
    const clean = code.replace(/\D/g, '').slice(0, LENGTH);
    onChange(clean);
    refs.current[Math.min(focusIndex ?? clean.length, LENGTH - 1)]?.focus();
    if (clean.length === LENGTH) onComplete?.(clean);
  };

  const handleInput = (index, raw) => {
    const typed = raw.replace(/\D/g, '');
    if (!typed) return;
    if (typed.length > 1) {
      setCode(typed);  // paste or autofill into one box
      return;
    }
    const next = digits.slice();
    next[index] = typed;
    setCode(next.join(''), index + 1);
  };

  const handleKey = (index, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = digits.slice();
      if (next[index]) next[index] = '';
      else if (index > 0) next[index - 1] = '';
      setCode(next.join(''), next[index] ? index : Math.max(0, index - 1));
    } else if (e.key === 'ArrowLeft') refs.current[index - 1]?.focus();
    else if (e.key === 'ArrowRight') refs.current[index + 1]?.focus();
  };

  return (
    <Box role="group" aria-label="Verification code" sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: { xs: 1, sm: 1.25 } }}>
      {digits.map((digit, i) => (
        <Box
          key={i}
          component="input"
          ref={(el) => { refs.current[i] = el; }}
          value={digit}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => handleInput(i, e.target.value)}
          onKeyDown={(e) => handleKey(i, e)}
          onPaste={(e) => { e.preventDefault(); setCode(e.clipboardData.getData('text')); }}
          onFocus={(e) => e.target.select()}
          sx={{
            width: '100%', aspectRatio: '4 / 5', minWidth: 0, textAlign: 'center', fontSize: { xs: '1.5rem', sm: '1.75rem' },
            fontWeight: 700, fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums', color: 'text.primary',
            bgcolor: (t) => alpha(t.palette.text.primary, 0.04), borderRadius: 2, outline: 'none',
            border: '1.5px solid', borderColor: error ? 'error.main' : digit ? 'primary.main' : 'divider',
            transition: 'border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease',
            '&:focus': { borderColor: error ? 'error.main' : 'primary.main', boxShadow: (t) => `0 0 0 4px ${alpha(t.palette.primary.main, 0.18)}` },
            animation: error ? 'otpShake 0.4s ease' : 'none',
            '@keyframes otpShake': { '20%, 60%': { transform: 'translateX(-4px)' }, '40%, 80%': { transform: 'translateX(4px)' } },
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
      ))}
    </Box>
  );
};

export default OtpInput;
