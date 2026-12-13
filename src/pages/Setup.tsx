import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Radio, TextField, Typography, useMediaQuery } from '@mui/material';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { useNavigate } from 'react-router-dom';
import { tokens } from '../theme';
import { LogoLockup, BrandMark } from '../components/Brand';
import { useApp } from '../lib/app-context';
import { api } from '../lib/api';
import { BUSINESS_TYPES, NPR, businessMeta, type BusinessType } from '../lib/format';
import { DemoNote, HR } from '../components/ui';

const STEPS = ['Your shop', 'Business type', 'Money & tax', 'Your items'];

export function SetupPage() {
  const navigate = useNavigate();
  const { settings, user, refresh, toast } = useApp();
  const isMobile = useMediaQuery('(max-width:899px)');
  const [step, setStep] = useState(0);
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType>('retail');
  const [vatEnabled, setVatEnabled] = useState(true);
  const [vatRate, setVatRate] = useState('13');
  const [language, setLanguage] = useState<'en' | 'np'>('en');
  const [itemMethod, setItemMethod] = useState<'sample' | 'one' | 'csv'>('sample');
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemStock, setItemStock] = useState('');
  const [csv, setCsv] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (settings) {
      setBusinessName((v) => v || settings.business_name || '');
      setOwnerName((v) => v || settings.owner_name || user?.name || '');
      setBusinessType((v) => (settings.business_type as BusinessType) ?? v);
      setVatEnabled(!!settings.vat_enabled);
      setVatRate((v) => v || String(settings.vat_rate ?? 13));
      setLanguage(settings.language === 'np' ? 'np' : 'en');
    }
  }, [settings, user]);

  const meta = businessMeta[businessType];
  const canContinue = step === 0 ? businessName.trim().length > 1 : true;

  const finish = async () => {
    setBusy(true);
    setError('');
    try {
      await api('/setup', {
        method: 'POST',
        body: { businessName, ownerName, businessType, vatEnabled, vatRate: Number(vatRate), language },
      });
      if (itemMethod === 'one' && itemName.trim()) {
        await api('/products', { method: 'POST', body: { name: itemName, price: Number(itemPrice || 0), stock: Number(itemStock || 0) } });
      }
      if (itemMethod === 'csv' && csv.trim()) {
        await api('/products/import', { method: 'POST', body: { csv } });
      }
      await refresh();
      toast('Setup complete. Your shop is ready for the first bill.');
      navigate('/');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: tokens.paper }}>
      <Box sx={{ height: 72, px: { xs: 2.5, md: 5 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${tokens.border}`, backgroundColor: '#fff' }}>
        <LogoLockup size={32} wordSize={23} />
        <DemoNote>Demo setup - nothing is charged.</DemoNote>
      </Box>

      <Box sx={{ maxWidth: 1080, mx: 'auto', px: { xs: 2.5, md: 4 }, py: { xs: 3, md: 6 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '250px 1fr' }, gap: { xs: 3, md: 6 } }}>
        <Box>
          {isMobile ? (
            <Box sx={{ mb: 1 }}>
              <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 1 }}>Step {step + 1} of {STEPS.length} · {STEPS[step]}</Typography>
              <Box sx={{ height: 4, backgroundColor: tokens.border, borderRadius: 2 }}>
                <Box sx={{ height: 4, width: `${((step + 1) / STEPS.length) * 100}%`, backgroundColor: tokens.green, borderRadius: 2, transition: 'width 200ms' }} />
              </Box>
            </Box>
          ) : (
            <Box sx={{ position: 'sticky', top: 32 }}>
              <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>Set up your shop</Typography>
              {STEPS.map((label, i) => {
                const done = i < step;
                const active = i === step;
                return (
                  <Box key={label} sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', pb: 2.5 }}>
                    <Box sx={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', fontSize: 14, fontWeight: 600, border: `1px solid ${active || done ? tokens.green : tokens.borderStrong}`, backgroundColor: active || done ? tokens.green : 'transparent', color: active || done ? '#fff' : tokens.muted }}>
                      {done ? <CheckOutlined sx={{ fontSize: 15 }} /> : i + 1}
                    </Box>
                    <Box>
                      <Typography sx={{ fontSize: 15, fontWeight: active ? 600 : 500, color: active ? tokens.ink : tokens.muted }}>{label}</Typography>
                      {active && <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.25 }}>You are here</Typography>}
                    </Box>
                  </Box>
                );
              })}
              <Box sx={{ mt: 2, p: 2, border: `1px solid ${tokens.border}`, borderRadius: 1, backgroundColor: '#fff' }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, mb: 0.5 }}>Takes about 2 minutes</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Everything here can be changed later in Settings.</Typography>
              </Box>
            </Box>
          )}
        </Box>

        <Box>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          {step === 0 && (
            <Box>
              <Typography variant="h2" sx={{ fontSize: { xs: 26, md: 30 }, mb: 1 }}>What is your shop called?</Typography>
              <Typography sx={{ color: tokens.muted, fontSize: 15, mb: 4 }}>This name prints at the top of every bill. You can change it any time.</Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, maxWidth: 520 }}>
                <TextField label="Shop name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} autoFocus fullWidth placeholder="Shrestha Kirana Pasal" helperText="Nepali or English, whichever your customers know." />
                <TextField label="Your name" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} fullWidth helperText="Used on bills and reports as the owner." />
              </Box>
            </Box>
          )}

          {step === 1 && (
            <Box>
              <Typography variant="h2" sx={{ fontSize: { xs: 26, md: 30 }, mb: 1 }}>What kind of business do you run?</Typography>
              <Typography sx={{ color: tokens.muted, fontSize: 15, mb: 3 }}>One answer. It only changes a few words and which fields appear - the screens stay the same.</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                {BUSINESS_TYPES.map((type) => {
                  const active = businessType === type.id;
                  return (
                    <Box
                      key={type.id}
                      component="button"
                      onClick={() => setBusinessType(type.id)}
                      sx={{
                        textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', p: 2, borderRadius: 1,
                        border: `1px solid ${active ? tokens.green : tokens.border}`, backgroundColor: active ? tokens.greenTint : '#fff',
                        display: 'flex', gap: 1.5, alignItems: 'flex-start', minHeight: 88,
                      }}
                    >
                      <Radio checked={active} size="small" sx={{ p: 0, mt: '2px', color: tokens.borderStrong, '&.Mui-checked': { color: tokens.green } }} />
                      <Box>
                        <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 0.25 }}>{type.label}</Typography>
                        <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.4 }}>{type.example}</Typography>
                      </Box>
                    </Box>
                  );
                })}
              </Box>
              <Box sx={{ mt: 2.5, p: 2, border: `1px solid ${tokens.border}`, borderRadius: 1, backgroundColor: '#fff', display: 'flex', gap: 1.5, alignItems: 'center' }}>
                <StorefrontOutlined sx={{ color: tokens.green }} />
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                  With this choice, your item screen is called <b style={{ color: tokens.ink }}>{meta.itemsWord}</b>, groups are <b style={{ color: tokens.ink }}>{meta.groupWord}</b>, and units are written as {meta.unitHint}.
                </Typography>
              </Box>
            </Box>
          )}

          {step === 2 && (
            <Box>
              <Typography variant="h2" sx={{ fontSize: { xs: 26, md: 30 }, mb: 1 }}>Money and tax</Typography>
              <Typography sx={{ color: tokens.muted, fontSize: 15, mb: 4 }}>Most shops in Nepal bill in rupees and add 13% VAT. Change it if your shop is different.</Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 520 }}>
                <Box sx={{ p: 2.5, border: `1px solid ${tokens.border}`, borderRadius: 1, backgroundColor: '#fff' }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 0.5 }}>Currency</Typography>
                  <Typography sx={{ fontSize: 17, fontWeight: 600 }}>Nepali Rupee (NPR)</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.5 }}>Written as {NPR(125000)} - lakh grouping, as your customers read it.</Typography>
                </Box>
                <Box>
                  <FormControlLabel
                    control={<Checkbox checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)} />}
                    label={<Typography sx={{ fontSize: 15, fontWeight: 500 }}>Add VAT on bills</Typography>}
                  />
                  <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 1.5, ml: 4 }}>Turn this off for small shops that do not bill VAT.</Typography>
                  {vatEnabled && (
                    <TextField label="VAT rate (%)" value={vatRate} onChange={(e) => setVatRate(e.target.value)} sx={{ width: 180 }} select>
                      {['13', '0'].map((r) => <MenuItem key={r} value={r}>{r}%</MenuItem>)}
                    </TextField>
                  )}
                </Box>
                <Box>
                  <Typography sx={{ fontSize: 15, fontWeight: 500, mb: 1 }}>Bill language</Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    {[{ id: 'en' as const, label: 'English' }, { id: 'np' as const, label: 'नेपाली' }].map((opt) => (
                      <Box
                        key={opt.id}
                        component="button"
                        onClick={() => setLanguage(opt.id)}
                        sx={{ fontFamily: 'inherit', fontSize: 15, px: 2.5, minHeight: 48, borderRadius: 1, cursor: 'pointer', border: `1px solid ${language === opt.id ? tokens.green : tokens.border}`, backgroundColor: language === opt.id ? tokens.greenTint : '#fff', color: language === opt.id ? tokens.green : tokens.ink, fontWeight: language === opt.id ? 600 : 500 }}
                      >
                        {opt.label}
                      </Box>
                    ))}
                  </Box>
                  <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1 }}>You can switch later in Settings.</Typography>
                </Box>
              </Box>
            </Box>
          )}

          {step === 3 && (
            <Box>
              <Typography variant="h2" sx={{ fontSize: { xs: 26, md: 30 }, mb: 1 }}>Let’s put your {meta.itemsWord.toLowerCase()} in</Typography>
              <Typography sx={{ color: tokens.muted, fontSize: 15, mb: 3 }}>Start with sample items, one item, or your own list. Skipping is fine - add them at the counter later.</Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {[
                  { id: 'sample' as const, title: `Use sample ${meta.itemsWord.toLowerCase()}`, body: `A starter set for a ${meta.label.toLowerCase()} with realistic names and prices. You can delete them later.`, icon: <CheckOutlined /> },
                  { id: 'one' as const, title: 'Add one item now', body: 'Just a name, a price and how many you have.', icon: <StorefrontOutlined /> },
                  { id: 'csv' as const, title: 'Import your item list', body: 'Paste a CSV with name, price, stock, cost, category - or export from Excel.', icon: <UploadFileOutlined /> },
                ].map((opt) => {
                  const active = itemMethod === opt.id;
                  return (
                    <Box key={opt.id}>
                      <Box
                        component="button"
                        onClick={() => setItemMethod(opt.id)}
                        sx={{ width: '100%', fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer', p: 2, borderRadius: 1, border: `1px solid ${active ? tokens.green : tokens.border}`, backgroundColor: active ? tokens.greenTint : '#fff', display: 'flex', gap: 1.5, alignItems: 'flex-start' }}
                      >
                        <Radio checked={active} size="small" sx={{ p: 0, mt: '2px', color: tokens.borderStrong, '&.Mui-checked': { color: tokens.green } }} />
                        <Box>
                          <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 0.25 }}>{opt.title}</Typography>
                          <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.45 }}>{opt.body}</Typography>
                        </Box>
                      </Box>
                      {active && opt.id === 'one' && (
                        <Box sx={{ p: 2, border: `1px solid ${tokens.border}`, borderTop: 'none', borderRadius: '0 0 8px 8px', display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr' }, gap: 1.5, backgroundColor: '#fff' }}>
                          <TextField label={`${meta.itemWord} name`} value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder={meta.addExample} size="small" />
                          <TextField label="Price" value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} size="small" inputProps={{ inputMode: 'decimal' }} />
                          <TextField label="Stock" value={itemStock} onChange={(e) => setItemStock(e.target.value)} size="small" inputProps={{ inputMode: 'decimal' }} />
                        </Box>
                      )}
                      {active && opt.id === 'csv' && (
                        <Box sx={{ p: 2, border: `1px solid ${tokens.border}`, borderTop: 'none', borderRadius: '0 0 8px 8px', backgroundColor: '#fff' }}>
                          <TextField
                            multiline
                            minRows={4}
                            fullWidth
                            value={csv}
                            onChange={(e) => setCsv(e.target.value)}
                            placeholder={'name,price,stock,cost,category\nWai Wai Chicken Noodles 75g,25,240,19,Snacks\nDhara Sunflower Oil 1L,340,26,318,Grocery'}
                            size="small"
                          />
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1, gap: 2, flexWrap: 'wrap' }}>
                            <Typography sx={{ fontSize: 14, color: tokens.muted }}>One item per line. A header row is optional.</Typography>
                            <Button size="small" startIcon={<DownloadOutlined />} sx={{ minHeight: 32 }} onClick={() => {
                              const blob = new Blob(['name,price,stock,cost,category\nWai Wai Chicken Noodles 75g,25,240,19,Snacks\n'], { type: 'text/csv' });
                              const a = document.createElement('a');
                              a.href = URL.createObjectURL(blob);
                              a.download = 'byapariq-items-template.csv';
                              a.click();
                            }}>Template</Button>
                          </Box>
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Box>
              <HR />
              <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                <BrandMark size={26} />
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                  Your shop starts with demo sales history so Insights, Forecast and Reports have something to show. Replace it with your own records whenever you like.
                </Typography>
              </Box>
            </Box>
          )}

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 5, gap: 2 }}>
            <Button
              variant="text"
              startIcon={<ArrowBackOutlined />}
              disabled={step === 0 || busy}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              sx={{ color: tokens.muted }}
            >
              Back
            </Button>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography sx={{ fontSize: 14, color: tokens.muted, display: { xs: 'none', sm: 'block' } }}>{step + 1} of 4</Typography>
              {step < 3 ? (
                <Button variant="contained" disabled={!canContinue} onClick={() => setStep((s) => s + 1)} sx={{ minWidth: 150 }}>
                  Continue
                </Button>
              ) : (
                <Button variant="contained" disabled={busy} onClick={finish} sx={{ minWidth: 170 }}>
                  {busy ? 'Setting up…' : 'Finish setup'}
                </Button>
              )}
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
