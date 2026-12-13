import React, { useState } from 'react';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider,
  IconButton, Paper, Skeleton, Stack, Typography,
} from '@mui/material';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutlineOutlined';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import { tokens } from '../theme';
import { navText, useApp } from '../lib/app-context';

export function Page({
  title,
  eyebrow,
  subtitle,
  actions,
  children,
  wide = false,
}: {
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
          <Box className="bq-page" sx={{ width: '100%', maxWidth: wide ? 1480 : 1360, mx: 'auto', px: { xs: 1.5, sm: 2.5, md: 3.5 }, pt: { xs: 2.25, sm: 3, md: 4 }, pb: { xs: 12, md: 6 }, overflowX: 'clip' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: { xs: 'stretch', sm: 'flex-end' }, justifyContent: 'space-between', gap: 1.5, mb: { xs: 2, md: 3 } }}>
        <Box>
          {eyebrow && <Typography sx={{ fontSize: 14, fontWeight: 600, color: tokens.muted, letterSpacing: '0.04em', mb: 0.75 }}>{eyebrow}</Typography>}
          <Typography variant="h1" sx={{ fontSize: { xs: 27, md: 36 }, fontWeight: 750, letterSpacing: '-0.045em', color: tokens.ink }}>{title}</Typography>
          {subtitle && <Typography sx={{ color: tokens.muted, fontSize: 14.5, mt: 0.8, maxWidth: 760, lineHeight: 1.65 }}>{subtitle}</Typography>}
        </Box>
        {actions && <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' }, '& > button': { maxWidth: '100%' } }}>{actions}</Box>}
      </Box>
      {children}
    </Box>
  );
}

export function Panel({ children, sx, pad = 3, className }: { children: React.ReactNode; sx?: any; pad?: number; className?: string }) {
  return (
    <Paper
      elevation={0}
      className={className}
      sx={{ position: 'relative', overflow: 'hidden', border: '1px solid rgba(255,255,255,.82)', borderRadius: { xs: 3, md: 3.5 }, background: 'linear-gradient(145deg,rgba(255,255,255,.78),rgba(249,249,255,.52))', backdropFilter: 'blur(24px) saturate(155%)', boxShadow: '0 18px 48px rgba(40,43,83,.065), inset 0 1px 0 rgba(255,255,255,.96), 0 0 0 1px rgba(123,128,177,.045)', p: { xs: 1.75, sm: 2.25, md: pad }, ...sx }}
    >
      {children}
    </Paper>
  );
}


export function SmartButtonRow({ items }: { items: { label: string; value: React.ReactNode; note?: string; onClick: () => void }[] }) {
  return (
    <Box className="bq-smart-row" sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', sm: `repeat(${Math.min(items.length, 4)},minmax(0,1fr))` }, gap: { xs: 1, sm: 1.25 }, mb: 2.5 }}>
      {items.map((item) => (
        <Box key={item.label} component="button" onClick={item.onClick} sx={{ minWidth: 0, minHeight: { xs: 88, sm: 94 }, px: { xs: 1.4, sm: 1.9 }, py: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 0.45, border: `1px solid ${tokens.border}`, borderRadius: 2.25, background: 'linear-gradient(135deg,rgba(255,255,255,.82),rgba(244,243,255,.62))', backdropFilter: 'blur(18px) saturate(145%)', color: tokens.ink, textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', boxShadow: '0 8px 22px rgba(40,43,83,.055), inset 0 1px 0 rgba(255,255,255,.94)', transition: 'border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease', '&:hover': { borderColor: tokens.green, transform: 'translateY(-2px)', boxShadow: '0 14px 28px rgba(98,88,217,.14)' }, '&:focus-visible': { outline: `2px solid ${tokens.green}`, outlineOffset: 2 } }}>
          <Typography sx={{ fontSize: 10.5, letterSpacing: '.075em', color: tokens.muted, fontWeight: 750, lineHeight: 1.35 }}>{item.label}</Typography>
          <Typography className="tnum" sx={{ fontSize: { xs: 18, sm: 21 }, fontWeight: 750, letterSpacing: '-.035em', lineHeight: 1.15, overflowWrap: 'anywhere' }}>{item.value}</Typography>
          {item.note && <Typography sx={{ fontSize: 11, color: tokens.muted, lineHeight: 1.35 }}>{item.note}</Typography>}
        </Box>
      ))}
    </Box>
  );
}

export function SectionHeader({ title, note, action }: { title: string; note?: string; action?: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h3" sx={{ fontSize: 18 }}>{title}</Typography>
        {note && <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.5 }}>{note}</Typography>}
      </Box>
      {action}
    </Box>
  );
}

export function SummaryBand({
  items,
}: {
  items: { label: string; value: React.ReactNode; note?: React.ReactNode; strong?: boolean }[];
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        border: `1px solid ${tokens.border}`,
        borderRadius: 3,
        border: '1px solid rgba(255,255,255,.86)',
        background: 'linear-gradient(135deg,rgba(255,255,255,.86),rgba(249,249,255,.62))',
        backdropFilter: 'blur(24px) saturate(150%)',
        boxShadow: '0 16px 42px rgba(40,43,83,.055), inset 0 1px 0 rgba(255,255,255,.95)',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr 1fr', md: `repeat(${items.length}, 1fr)` },
      }}
    >
      {items.map((item, i) => (
        <Box
          key={item.label}
          sx={{
            p: { xs: 2.25, md: 3 },
            borderRight: { md: i < items.length - 1 ? `1px solid ${tokens.border}` : 'none' },
            borderBottom: { xs: i < items.length - 2 ? `1px solid ${tokens.border}` : 'none', md: 'none' },
          }}
        >
          <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 0.75 }}>{item.label}</Typography>
          <Typography className="tnum" sx={{ fontSize: { xs: 22, md: 27 }, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            {item.value}
          </Typography>
          {item.note && <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.75 }}>{item.note}</Typography>}
        </Box>
      ))}
    </Paper>
  );
}

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'green';

const TONE_STYLE: Record<Tone, { fg: string; bg: string; border: string }> = {
  success: { fg: tokens.success, bg: '#EDF5ED', border: '#CDE3CD' },
  warning: { fg: tokens.marigoldDark, bg: tokens.marigoldTint, border: '#F0DCB4' },
  danger: { fg: tokens.danger, bg: '#FBEDEC', border: '#EFCFCC' },
  info: { fg: tokens.info, bg: '#EDF2F8', border: '#D3E0EE' },
  neutral: { fg: tokens.muted, bg: '#F5F2EC', border: tokens.border },
  green: { fg: tokens.green, bg: tokens.greenTint, border: '#CBE3D7' },
};

export function Tag({
  label,
  tone = 'neutral',
  icon,
  outlined = false,
}: {
  label: React.ReactNode;
  tone?: Tone;
  icon?: React.ReactNode;
  outlined?: boolean;
}) {
  const s = TONE_STYLE[tone];
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        height: 26,
        px: 1,
        borderRadius: 1,
        border: `1px solid ${outlined ? tokens.borderStrong : s.border}`,
        backgroundColor: outlined ? 'transparent' : s.bg,
        color: outlined ? tokens.muted : s.fg,
        fontSize: 14,
        fontWeight: 500,
        whiteSpace: 'nowrap',
        lineHeight: 1,
        '& svg': { fontSize: 16 },
      }}
    >
      {icon}
      {label}
    </Box>
  );
}

export function EstimateTag() {
  return <Tag label="Estimate" outlined />;
}

export function HowCalculated({ title = 'How is this calculated?', method, limits, extra }: { title?: string; method: React.ReactNode; limits: React.ReactNode; extra?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="small"
        onClick={() => setOpen(true)}
        sx={{ minHeight: 28, px: 0.5, fontSize: 14, fontWeight: 500, color: tokens.green, '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' } }}
      >
        {title}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 18, fontWeight: 600 }}>
          {title}
          <IconButton size="small" onClick={() => setOpen(false)} aria-label="Close"><CloseOutlined /></IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 15, mb: 2 }}>{method}</Typography>
          <Box sx={{ borderTop: `1px solid ${tokens.border}`, pt: 2 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mb: 0.5 }}>What it cannot tell you</Typography>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>{limits}</Typography>
          </Box>
          {extra}
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setOpen(false)} variant="outlined">Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon,
  compact = false,
}: {
  title: string;
  body: string;
  action?: { label: string; onClick: () => void; icon?: React.ReactNode };
  icon?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <Box sx={{ py: compact ? 4 : 7, px: 3, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Box sx={{ width: 44, height: 44, borderRadius: '50%', backgroundColor: tokens.paper, display: 'grid', placeItems: 'center', color: tokens.muted, mb: 2 }}>
        {icon ?? <InboxOutlined />}
      </Box>
      <Typography sx={{ fontSize: 17, fontWeight: 600, mb: 0.75 }}>{title}</Typography>
      <Typography sx={{ fontSize: 15, color: tokens.muted, maxWidth: 420, mb: action ? 2.5 : 0 }}>{body}</Typography>
      {action && (
        <Button variant="contained" onClick={action.onClick} startIcon={action.icon} sx={{ minWidth: 180 }}>
          {action.label}
        </Button>
      )}
    </Box>
  );
}

export function LoadingState({ rows = 4, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <Box aria-label={label} role="status" sx={{ p: 3 }}>
      <Stack spacing={1.5}>
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} variant="rectangular" height={i === 0 ? 48 : 32} sx={{ borderRadius: 1 }} />
        ))}
      </Stack>
    </Box>
  );
}

export function InlineLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, color: tokens.muted, fontSize: 14, py: 2 }}>
      <CircularProgress size={16} thickness={5} sx={{ color: tokens.green }} /> {label}
    </Box>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <Box sx={{ py: 6, px: 3, textAlign: 'center' }}>
      <Box sx={{ color: tokens.danger, mb: 1.5 }}><ErrorOutline sx={{ fontSize: 30 }} /></Box>
      <Typography sx={{ fontSize: 17, fontWeight: 600, mb: 0.5 }}>We could not load this</Typography>
      <Typography sx={{ fontSize: 15, color: tokens.muted, mb: 2 }}>{message ?? 'Check your connection and try once more.'}</Typography>
      {onRetry && <Button variant="outlined" onClick={onRetry}>Try again</Button>}
    </Box>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  tone = 'default',
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  tone?: 'default' | 'danger';
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>{title}</DialogTitle>
      <DialogContent>
        <Typography sx={{ fontSize: 15, color: tokens.muted }}>{body}</Typography>
      </DialogContent>
      <DialogActions sx={{ p: 2.5, pt: 1 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={onConfirm} sx={tone === 'danger' ? { backgroundColor: tokens.danger, '&:hover': { backgroundColor: '#96201A' } } : undefined}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function InfoLine({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', color: tokens.muted, fontSize: 14, lineHeight: 1.5 }}>
      <Box sx={{ color: tokens.muted, mt: '1px', '& svg': { fontSize: 17 } }}>{icon ?? <InfoOutlined />}</Box>
      <Box>{children}</Box>
    </Box>
  );
}

export function KeyHint({ children }: { children: React.ReactNode }) {
  return (
    <Box component="kbd" sx={{ fontFamily: 'inherit', fontSize: 14, border: `1px solid ${tokens.borderStrong}`, borderBottomWidth: 2, borderRadius: 0.5, px: 0.75, py: 0.25, color: tokens.muted, backgroundColor: '#fff' }}>
      {children}
    </Box>
  );
}

export function DemoNote({ children }: { children?: React.ReactNode }) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, fontSize: 14, color: tokens.muted }}>
      <Box sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: tokens.marigold }} />
      {children ?? 'Demo data - a sample shop, not real records.'}
    </Box>
  );
}

export function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button size="small" onClick={onClick} startIcon={<ArrowForwardOutlined sx={{ transform: 'rotate(180deg)' }} />} sx={{ color: tokens.muted, px: 0, minHeight: 32, '&:hover': { backgroundColor: 'transparent', color: tokens.ink } }}>
      {label}
    </Button>
  );
}

export function PageTabs({ value, onChange, tabs }: { value: string; onChange: (v: string) => void; tabs: { value: string; label: string; badge?: number }[] }) {
  return (
    <Box sx={{ display: 'flex', gap: 0.5, borderBottom: `1px solid ${tokens.border}`, mb: 3, overflowX: 'auto' }}>
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <Box
            key={t.value}
            component="button"
            onClick={() => onChange(t.value)}
            sx={{
              appearance: 'none', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
              fontSize: 15, fontWeight: active ? 600 : 500, color: active ? tokens.ink : tokens.muted,
              px: 0.25, pb: 1.5, pt: 1, mr: 3, position: 'relative', whiteSpace: 'nowrap',
              borderBottom: active ? `2px solid ${tokens.green}` : '2px solid transparent',
              '&:hover': { color: tokens.ink },
            }}
          >
            {t.label}
            {typeof t.badge === 'number' && t.badge > 0 && (
              <Box component="span" sx={{ ml: 0.75, fontSize: 14, color: active ? tokens.green : tokens.muted }}>({t.badge})</Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

export function useNavText() {
  const { lang } = useApp();
  return (label: string) => navText(label, lang);
}

export function CheckMark({ label = 'Done' }: { label?: string }) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: tokens.success, fontSize: 14 }}>
      <CheckCircleOutline sx={{ fontSize: 18 }} /> {label}
    </Box>
  );
}

export function HR() {
  return <Divider sx={{ my: 2.5 }} />;
}
