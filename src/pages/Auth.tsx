import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Link, TextField, Typography, useMediaQuery } from '@mui/material';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import { useNavigate } from 'react-router-dom';
import { LogoLockup, BrandMark } from '../components/Brand';
import { tokens } from '../theme';
import { api } from '../lib/api';
import { useApp } from '../lib/app-context';
import { NPR } from '../lib/format';
import { DemoNote } from '../components/ui';

const inputSx = {
  '& .MuiOutlinedInput-root': { backgroundColor: '#fff' },
};

function ReceiptPreview() {
  return (
    <Box sx={{ mt: 4, maxWidth: 320, border: `1px solid ${tokens.border}`, borderRadius: 1.5, backgroundColor: '#fff', p: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', pb: 1.5, borderBottom: `1px dashed ${tokens.borderStrong}` }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>INV-1088</Typography>
        <Typography sx={{ fontSize: 14, color: tokens.muted }}>1 Dec, 6:42 pm</Typography>
      </Box>
      {[
        ['Wai Wai Chicken Noodles 75g', '2', 50],
        ['Dhara Sunflower Oil 1L', '1', 340],
        ['Dynamo Milk 500ml', '2', 130],
      ].map(([name, qty, total]) => (
        <Box key={String(name)} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, py: 1, borderBottom: `1px dashed ${tokens.border}` }}>
          <Typography sx={{ fontSize: 14 }} noWrap>{name}</Typography>
          <Typography className="tnum" sx={{ fontSize: 14, color: tokens.muted, whiteSpace: 'nowrap' }}>{qty} · {NPR(Number(total))}</Typography>
        </Box>
      ))}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 1.5 }}>
        <Typography sx={{ fontSize: 14, color: tokens.muted }}>Total, VAT included</Typography>
        <Typography className="tnum" sx={{ fontSize: 17, fontWeight: 700 }}>{NPR(590)}</Typography>
      </Box>
      <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1.5, pt: 1.5, borderTop: `1px dashed ${tokens.borderStrong}` }}>
        Cash received Rs 600 · change Rs 10
      </Typography>
    </Box>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'register' | 'reset' }) {
  const navigate = useNavigate();
  const { signIn, toast } = useApp();
  const isMobile = useMediaQuery('(max-width:899px)');
  const [step, setStep] = useState<'details' | 'code' | 'done'>('details');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shop, setShop] = useState<any>(null);

  useEffect(() => {
    api('/public').then(setShop).catch(() => {});
  }, []);

  useEffect(() => {
    setStep('details');
    setError('');
    setCode('');
    setPassword('');
    setPhone(mode === 'login' && shop?.phone && mode === 'login' ? shop.phone : '');
  }, [mode, shop?.phone]);

  const send = async () => {
    setError('');
    setBusy(true);
    try {
      const path = mode === 'register' ? '/auth/register' : '/auth/otp';
      const body = mode === 'register' ? { name, phone, email } : { phone };
      const res = await api<{ demoCode: string }>(path, { method: 'POST', body });
      setDemoCode(res.demoCode);
      setStep('code');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setError('');
    setBusy(true);
    try {
      if (mode === 'reset') {
        await api('/auth/reset', { method: 'POST', body: { phone, code, password } });
        setStep('done');
        toast('Password updated. You can sign in with a code.');
      } else {
        const res = await api<any>('/auth/verify', { method: 'POST', body: { phone, code } });
        signIn(res.token, res.user, res.setupDone);
        navigate(res.setupDone ? '/' : '/setup');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const headings = {
    login: { title: 'Sign in to your shop', body: 'We send a six-digit code to your phone. No password to remember.' },
    register: { title: 'Open your shop account', body: 'Two minutes now, then bills in seconds. No card needed.' },
    reset: { title: 'Reset your password', body: 'Verify your number, then choose a new password.' },
  }[mode];

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '46% 54%' }, backgroundColor: tokens.paper }}>
      {!isMobile && (
        <Box sx={{ p: { md: 6, lg: 8 }, borderRight: `1px solid ${tokens.border}`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', backgroundColor: tokens.paper }}>
          <Box>
            <LogoLockup size={44} wordSize={31} stacked />
            <Typography sx={{ mt: 6, fontSize: { md: 34, lg: 40 }, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2, maxWidth: 460 }}>
              The shop book, the bill pad and the day’s numbers, in one place.
            </Typography>
            <Typography sx={{ mt: 2, fontSize: 16, color: tokens.muted, maxWidth: 430, lineHeight: 1.6 }}>
              Built for kirana shops, pharmacies and cafes in Nepal. Works on a counter tablet or a basic phone.
            </Typography>
            <ReceiptPreview />
          </Box>
          <Box sx={{ mt: 5 }}>
            <DemoNote>Demo build - sample shop and made-up sales records.</DemoNote>
            <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1 }}>Kathmandu, Nepal · Prices in NPR</Typography>
          </Box>
        </Box>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', px: { xs: 2.5, md: 6 }, py: { xs: 4, md: 8 } }}>
        <Box sx={{ width: '100%', maxWidth: 420 }}>
          {isMobile && <Box sx={{ mb: 4 }}><LogoLockup size={34} wordSize={25} /></Box>}
          {mode !== 'login' && (
            <Button size="small" startIcon={<ArrowBackOutlined />} onClick={() => navigate('/login')} sx={{ color: tokens.muted, mb: 2, px: 0, minHeight: 32 }}>
              Back to sign in
            </Button>
          )}
          <Typography variant="h2" sx={{ fontSize: 28, mb: 1 }}>{headings.title}</Typography>
          <Typography sx={{ color: tokens.muted, fontSize: 15, mb: 3 }}>{headings.body}</Typography>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          {step === 'details' && (
            <Box component="form" onSubmit={(e) => { e.preventDefault(); if (mode === 'reset' || mode === 'login') send(); else send(); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {mode === 'register' && (
                <TextField label="Your name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus fullWidth sx={inputSx} placeholder="Khushi Shrestha" />
              )}
              <TextField
                label="Phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9+]/g, ''))}
                required
                autoFocus={mode !== 'register'}
                fullWidth
                sx={inputSx}
                placeholder="98XXXXXXXX"
                helperText={mode === 'register' ? 'The number you use for the shop.' : 'The number on your ByaparIQ account.'}
                inputProps={{ inputMode: 'tel' }}
              />
              {mode === 'register' && (
                <TextField label="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth sx={inputSx} placeholder="you@shop.com.np" />
              )}
              <Button type="submit" variant="contained" disabled={busy || phone.length < 7 || (mode === 'register' && !name)} sx={{ mt: 0.5 }}>
                {busy ? 'Sending…' : 'Send code'}
              </Button>
              {mode === 'login' && (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5 }}>
                    <Link component="button" type="button" underline="hover" onClick={() => navigate('/reset')} sx={{ fontSize: 15, color: tokens.muted }}>
                      Forgot password?
                    </Link>
                    <Link component="button" type="button" underline="hover" onClick={() => navigate('/register')} sx={{ fontSize: 15, color: tokens.green, fontWeight: 600 }}>
                      Create an account
                    </Link>
                  </Box>
                  {shop?.phone && (
                    <Box sx={{ mt: 1, pt: 2.5, borderTop: `1px solid ${tokens.border}` }}>
                      <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 1 }}>
                        Trying the demo? Use the shop owner’s number.
                      </Typography>
                      <Button size="small" variant="outlined" onClick={() => setPhone(shop.phone)} sx={{ minHeight: 40 }}>
                        Use demo number {shop.phone}
                      </Button>
                    </Box>
                  )}
                </>
              )}
              {mode === 'register' && (
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                  By continuing you agree to keep your records accurate. You can import your existing item list later.
                </Typography>
              )}
            </Box>
          )}

          {step === 'code' && (
            <Box component="form" onSubmit={(e) => { e.preventDefault(); verify(); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ border: `1px solid ${tokens.border}`, borderRadius: 1.5, p: 2, backgroundColor: '#fff' }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Code sent to {phone}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.5 }}>
                  Demo code: <Box component="span" className="tnum" sx={{ fontWeight: 700, color: tokens.ink, letterSpacing: '0.1em' }}>{demoCode}</Box>
                </Typography>
              </Box>
              <TextField
                label="Six-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                inputProps={{ inputMode: 'numeric', maxLength: 6, style: { letterSpacing: '0.35em', fontSize: 20, fontWeight: 600 } }}
                autoFocus
                fullWidth
                sx={inputSx}
              />
              {mode === 'reset' && (
                <TextField label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} fullWidth sx={inputSx} helperText="At least 6 characters." />
              )}
              <Button type="submit" variant="contained" disabled={busy || code.length < 6 || (mode === 'reset' && password.length < 6)}>
                {busy ? 'Checking…' : mode === 'reset' ? 'Set new password' : 'Sign in'}
              </Button>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Button size="small" onClick={() => { setStep('details'); setCode(''); }} sx={{ color: tokens.muted, px: 0 }}>Change number</Button>
                <Button size="small" onClick={send} sx={{ px: 0 }}>Send a new code</Button>
              </Box>
            </Box>
          )}

          {step === 'done' && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Alert severity="success">Password changed for {phone}.</Alert>
              <Button variant="contained" onClick={() => navigate('/login')}>Back to sign in</Button>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
