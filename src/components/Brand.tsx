import React from 'react';
import { Box, Typography } from '@mui/material';
import { tokens } from '../theme';

/**
 * The ByaparIQ mark: a forest-green "B" that also reads as a bill with a torn
 * bottom edge, three white ledger lines and a marigold total bar.
 */
export function BrandMark({ size = 40, color = tokens.green, onPaper = true }: { size?: number; color?: string; onPaper?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <path
        d="M11 13.5C11 9.9 13.9 7 17.5 7h27.9c10.2 0 18.5 8.3 18.5 18.5 0 6.9-3.8 12.9-9.4 16.1 6.6 3 11.2 9.7 11.2 17.4 0 3.4-1 6.6-2.7 9.3H44.4l-6.8 8-6.9-8H17.5C13.9 68.3 11 65.4 11 61.8V13.5Z"
        fill={color}
      />
      <rect x="20" y="19" width="17" height="5.4" rx="2.7" fill={onPaper ? '#FFFFFF' : '#FAF8F4'} />
      <rect x="20" y="31.5" width="12" height="5.4" rx="2.7" fill={onPaper ? '#FFFFFF' : '#FAF8F4'} />
      <rect x="20" y="44" width="17" height="5.4" rx="2.7" fill={onPaper ? '#FFFFFF' : '#FAF8F4'} />
      <rect x="20" y="54.5" width="8" height="5.4" rx="2.7" fill={onPaper ? '#FFFFFF' : '#FAF8F4'} />
      <rect x="40.5" y="26" width="5.4" height="35" rx="2.7" fill={tokens.marigold} />
    </svg>
  );
}

export function Wordmark({ size = 26, color = tokens.ink }: { size?: number; color?: string }) {
  return (
    <Typography
      component="span"
      sx={{
        fontFamily: "'Manrope', 'Noto Sans Devanagari', sans-serif",
        fontWeight: 700,
        fontSize: size,
        letterSpacing: '-0.025em',
        color,
        lineHeight: 1,
        whiteSpace: 'nowrap',
      }}
    >
      Byapar
      <Box component="span" sx={{ color: tokens.green, fontWeight: 700 }}>
        IQ
      </Box>
    </Typography>
  );
}

export function LogoLockup({ size = 34, wordSize, stacked = false, color = tokens.ink, markColor = tokens.green }: { size?: number; wordSize?: number; stacked?: boolean; color?: string; markColor?: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
      <BrandMark size={size} color={markColor} />
      <Box sx={{ display: 'flex', flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'flex-start' : 'baseline', gap: stacked ? 0 : 0.75 }}>
        <Wordmark size={wordSize ?? size * 0.72} color={color} />
        {stacked && (
          <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.2 }}>Business, in order.</Typography>
        )}
      </Box>
    </Box>
  );
}

export function BrandSeal() {
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        border: `1px solid ${tokens.border}`,
        borderRadius: 6,
        px: 1.25,
        py: 0.75,
      }}
    >
      <BrandMark size={18} />
      <Typography sx={{ fontSize: 14, fontWeight: 600, letterSpacing: '0.02em' }}>ByaparIQ</Typography>
    </Box>
  );
}
