import React, { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem,
  TextField, Typography, useMediaQuery,
} from '@mui/material';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, getToken, useApi } from '../lib/api';
import { BUSINESS_TYPES, NPR, businessMeta, type BusinessType } from '../lib/format';
import { DemoNote, ErrorState, InfoLine, Page, Panel, SectionHeader, Tag } from '../components/ui';
import { BrandMark } from '../components/Brand';
import { tokens } from '../theme';

const SECTIONS = [
  { id: 'profile', label: 'Profile' },
  { id: 'business', label: 'Business' },
  { id: 'users', label: 'Users & roles' },
  { id: 'tax', label: 'VAT & currency' },
  { id: 'invoice', label: 'Invoice style' },
  { id: 'language', label: 'Language' },
  { id: 'backup', label: 'Backup & import' },
];

export function SettingsPage() {
  const navigate = useNavigate();
  const { settings, updateSettings, toast, user, meta } = useApp();
  const isMobile = useMediaQuery('(max-width:899px)');
  const [section, setSection] = useState('business');
  const { data: users, reload: reloadUsers } = useApi<any[]>('/users');
  const [form, setForm] = useState<any>({});
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', phone: '', role: 'Cashier', permission: 'billing' });
  const [importOpen, setImportOpen] = useState(false);
  const [csv, setCsv] = useState('');

  useEffect(() => {
    if (settings) {
      setForm({
        business_name: settings.business_name ?? '',
        owner_name: settings.owner_name ?? user?.name ?? '',
        phone: settings.phone ?? '',
        address: settings.address ?? '',
        business_type: settings.business_type ?? 'retail',
        vat_enabled: !!settings.vat_enabled,
        vat_rate: String(settings.vat_rate ?? 13),
        invoice_prefix: settings.invoice_prefix ?? 'INV',
        invoice_style: settings.invoice_style ?? 'classic',
        language: settings.language ?? 'en',
      });
    }
  }, [settings, user]);

  const save = async (patch: Record<string, unknown>, message: string) => {
    setBusy(true);
    try {
      await updateSettings(patch);
      toast(message);
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const exportBackup = async () => {
    const res = await fetch('/api/backup', { headers: { Authorization: `Bearer ${getToken()}` } });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `byapariq-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    toast('Backup downloaded as a JSON file.');
  };

  const addUser = async () => {
    if (!newUser.name || !newUser.phone) return;
    try {
      await api('/users', { method: 'POST', body: newUser });
      setInvite(false);
      setNewUser({ name: '', phone: '', role: 'Cashier', permission: 'billing' });
      reloadUsers();
      toast('Team member added.');
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    }
  };

  return (
    <Page
      title="Settings"
      eyebrow="Your shop, your rules"
      subtitle="The details that print on bills and control what your staff can see."
      actions={<DemoNote />}
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '220px minmax(0,1fr)' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, gap: 0.5, overflowX: 'auto', pb: 1 }}>
          {SECTIONS.map((s) => (
            <Box
              key={s.id}
              component="button"
              onClick={() => setSection(s.id)}
              sx={{
                fontFamily: 'inherit', fontSize: 15, textAlign: 'left', border: 'none', borderRadius: 1, cursor: 'pointer',
                minHeight: 42, px: 1.5, whiteSpace: 'nowrap', color: section === s.id ? tokens.green : tokens.ink,
                fontWeight: section === s.id ? 600 : 500, backgroundColor: section === s.id ? tokens.greenTint : 'transparent',
                '&:hover': { backgroundColor: section === s.id ? tokens.greenTint : tokens.paper },
              }}
            >
              {s.label}
            </Box>
          ))}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {section === 'profile' && (
            <Panel>
              <SectionHeader title="Your profile" note="Only the owner sees these details." />
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 480 }}>
                <TextField label="Your name" value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} />
                <TextField label="Phone number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} helperText="Used to sign in and on bills." />
                <TextField label="Email (optional)" value={user?.email ?? ''} disabled helperText="Email sign-in is not enabled in this demo." />
                <Button variant="contained" startIcon={<SaveOutlined />} onClick={() => save({ owner_name: form.owner_name, phone: form.phone }, 'Profile saved.')} disabled={busy} sx={{ alignSelf: 'flex-start' }}>
                  Save profile
                </Button>
              </Box>
            </Panel>
          )}

          {section === 'business' && (
            <>
              <Panel>
                <SectionHeader title="Business details" note="These print on every bill." />
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 560 }}>
                  <TextField label="Shop name" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
                  <TextField label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Jhamsikhel, Lalitpur" />
                  <TextField label="Shop phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  <Button variant="contained" startIcon={<SaveOutlined />} onClick={() => save({ business_name: form.business_name, address: form.address, phone: form.phone }, 'Business details saved.')} disabled={busy} sx={{ alignSelf: 'flex-start' }}>
                    Save details
                  </Button>
                </Box>
              </Panel>
              <Panel>
                <SectionHeader title="Business type" note="Changes the words and optional fields across the app. Your records stay as they are." />
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
                  {BUSINESS_TYPES.map((t) => {
                    const active = form.business_type === t.id;
                    return (
                      <Box
                        key={t.id}
                        component="button"
                        onClick={() => save({ business_type: t.id }, `Business type set to ${t.label}.`)}
                        sx={{ textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', p: 1.75, borderRadius: 1, border: `1px solid ${active ? tokens.green : tokens.border}`, backgroundColor: active ? tokens.greenTint : '#fff' }}
                      >
                        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{t.label}</Typography>
                        <Typography sx={{ fontSize: 14, color: tokens.muted }}>Items called “{businessMeta[t.id].itemsWord}”</Typography>
                      </Box>
                    );
                  })}
                </Box>
                <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1.5 }}>
                  In this demo each type has its own sample catalogue, so switching changes the items you see.
                </Typography>
              </Panel>
            </>
          )}

          {section === 'users' && (
            <Panel pad={0}>
              <Box sx={{ p: 3, pb: 2 }}>
                <SectionHeader title="Users & roles" note="Give the counter staff what they need, nothing more." action={<Button size="small" variant="contained" onClick={() => setInvite(true)}>Add person</Button>} />
              </Box>
              {(users ?? []).map((u, i) => (
                <Box key={u.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 3, py: 2, borderTop: `1px solid ${tokens.border}` }}>
                  <Box sx={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: tokens.paper, display: 'grid', placeItems: 'center', fontWeight: 600, fontSize: 14 }}>{u.name.slice(0, 1)}</Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{u.name}</Typography>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>{u.phone} · {u.role}</Typography>
                  </Box>
                  <Tag label={u.permission === 'full' ? 'Full access' : u.permission === 'billing' ? 'Billing only' : 'Reports only'} outlined />
                  {u.role !== 'Owner' && (
                    <IconButton size="small" aria-label={`Remove ${u.name}`} onClick={async () => { await api(`/users/${u.id}`, { method: 'DELETE' }); reloadUsers(); toast('Team member removed.'); }}>
                      <DeleteOutlineOutlined fontSize="small" />
                    </IconButton>
                  )}
                </Box>
              ))}
              <Box sx={{ px: 3, py: 2, borderTop: `1px solid ${tokens.border}` }}>
                <InfoLine>
                  Billing-only staff can make bills and take payments, but cannot see cost prices, reports or settings.
                </InfoLine>
                <Button size="small" sx={{ mt: 1 }} onClick={() => navigate('/no-permission')}>See the no-permission screen</Button>
              </Box>
            </Panel>
          )}

          {section === 'tax' && (
            <Panel>
              <SectionHeader title="VAT and currency" note="Change this only if your bills change." />
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 480 }}>
                <Box sx={{ p: 2, border: `1px solid ${tokens.border}`, borderRadius: 1 }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Currency</Typography>
                  <Typography sx={{ fontSize: 16, fontWeight: 600 }}>Nepali Rupee · NPR</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Example: {NPR(125000)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <input type="checkbox" id="vat" checked={form.vat_enabled} onChange={(e) => setForm({ ...form, vat_enabled: e.target.checked })} style={{ width: 18, height: 18, accentColor: tokens.green }} />
                  <Typography component="label" htmlFor="vat" sx={{ fontSize: 15 }}>Add VAT on bills</Typography>
                </Box>
                <TextField select label="VAT rate" value={form.vat_rate} onChange={(e) => setForm({ ...form, vat_rate: e.target.value })} sx={{ width: 180 }}>
                  <MenuItem value="13">13%</MenuItem>
                  <MenuItem value="0">0%</MenuItem>
                </TextField>
                <InfoLine>VAT is calculated on the amount after discount, and printed as a separate line on the bill.</InfoLine>
                <Button variant="contained" startIcon={<SaveOutlined />} onClick={() => save({ vat_enabled: form.vat_enabled, vat_rate: Number(form.vat_rate) }, 'Tax settings saved.')} disabled={busy} sx={{ alignSelf: 'flex-start' }}>
                  Save tax settings
                </Button>
              </Box>
            </Panel>
          )}

          {section === 'invoice' && (
            <Panel>
              <SectionHeader title="Invoice style" note="How the printed bill looks." />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5 }}>
                {[
                  { id: 'classic', label: 'Classic', note: 'Full shop header, dashed lines' },
                  { id: 'compact', label: 'Compact', note: 'Smaller type, fits more lines' },
                  { id: 'detailed', label: 'Detailed', note: 'Adds item cost and savings' },
                ].map((style) => {
                  const active = form.invoice_style === style.id;
                  return (
                    <Box
                      key={style.id}
                      component="button"
                      onClick={() => setForm({ ...form, invoice_style: style.id })}
                      sx={{ textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', p: 1.5, borderRadius: 1, border: `1px solid ${active ? tokens.green : tokens.border}`, backgroundColor: active ? tokens.greenTint : '#fff' }}
                    >
                      <Box sx={{ border: `1px solid ${tokens.border}`, borderRadius: 0.5, p: 1, backgroundColor: '#fff', mb: 1 }}>
                        <Box sx={{ height: 5, width: '60%', backgroundColor: tokens.border, mb: 0.75 }} />
                        {[70, 50, 60].map((w, i) => <Box key={i} sx={{ height: 3, width: `${w}%`, backgroundColor: tokens.paper, mb: 0.4 }} />)}
                        <Box sx={{ height: 3, width: '40%', backgroundColor: tokens.marigold, mt: 0.75 }} />
                      </Box>
                      <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{style.label}</Typography>
                      <Typography sx={{ fontSize: 14, color: tokens.muted }}>{style.note}</Typography>
                    </Box>
                  );
                })}
              </Box>
              <Box sx={{ display: 'flex', gap: 2, mt: 2.5, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <TextField label="Bill number prefix" value={form.invoice_prefix} onChange={(e) => setForm({ ...form, invoice_prefix: e.target.value })} sx={{ width: 200 }} helperText={`Next bill: ${form.invoice_prefix}-${settings?.bill_counter ?? 1001}`} />
                <Button variant="contained" startIcon={<SaveOutlined />} onClick={() => save({ invoice_style: form.invoice_style, invoice_prefix: form.invoice_prefix }, 'Invoice style saved.')} disabled={busy}>
                  Save invoice style
                </Button>
              </Box>
            </Panel>
          )}

          {section === 'language' && (
            <Panel>
              <SectionHeader title="Language" note="The screen language for you and your staff." />
              <Box sx={{ display: 'flex', gap: 1 }}>
                {[{ id: 'en', label: 'English' }, { id: 'np', label: 'नेपाली' }].map((l) => (
                  <Box
                    key={l.id}
                    component="button"
                    onClick={() => save({ language: l.id }, l.id === 'np' ? 'भाषा नेपालीमा सेट भयो।' : 'Language set to English.')}
                    sx={{ fontFamily: 'inherit', fontSize: 15, minHeight: 48, px: 3, borderRadius: 1, cursor: 'pointer', border: `1px solid ${form.language === l.id ? tokens.green : tokens.border}`, backgroundColor: form.language === l.id ? tokens.greenTint : '#fff', color: form.language === l.id ? tokens.green : tokens.ink, fontWeight: form.language === l.id ? 600 : 500 }}
                  >
                    {l.label}
                  </Box>
                ))}
              </Box>
              <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2, maxWidth: 520 }}>
                Nepali switches the navigation and key labels and uses the Noto Sans Devanagari typeface alongside Manrope. Bills keep the language you choose for the customer.
              </Typography>
              <Button sx={{ mt: 1 }} endIcon={<PaletteOutlined />} onClick={() => navigate('/design-system')}>Open the design system</Button>
            </Panel>
          )}

          {section === 'backup' && (
            <>
              <Panel>
                <SectionHeader title="Export your records" note="A complete copy you own, in a file you can keep." />
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Button variant="contained" startIcon={<DownloadOutlined />} onClick={exportBackup}>Download backup</Button>
                  <Button variant="outlined" startIcon={<UploadFileOutlined />} onClick={() => setImportOpen(true)}>Import items from CSV</Button>
                </Box>
                <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1.5 }}>
                  The backup includes bills, items, purchases, customers, suppliers and expenses for this business type. Keep it somewhere you can find it.
                </Typography>
              </Panel>
              <Panel>
                <SectionHeader title="What is stored" />
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
                  {[
                    ['Items', 'Names, prices, stock, cost, groups'],
                    ['Bills', 'Every line, discount, VAT and payment'],
                    ['Purchases', 'Supplier orders and balances'],
                    ['Customers', 'Contact details and credit'],
                    ['Expenses', 'Groups, amounts and receipt photos'],
                    ['Posts', 'Drafts, schedule and history'],
                  ].map(([a, b]) => (
                    <Box key={a} sx={{ p: 1.5, border: `1px solid ${tokens.border}`, borderRadius: 1 }}>
                      <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{a}</Typography>
                      <Typography sx={{ fontSize: 14, color: tokens.muted }}>{b}</Typography>
                    </Box>
                  ))}
                </Box>
              </Panel>
            </>
          )}

          <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, pt: 1 }}>
            <DemoNote />
            <Button size="small" onClick={() => navigate('/design-system')} sx={{ color: tokens.muted }}>Design tokens & components</Button>
          </Box>
        </Box>
      </Box>

      <Dialog open={invite} onClose={() => setInvite(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Add a team member</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Name" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} autoFocus />
          <TextField fullWidth label="Phone" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} sx={{ mt: 2 }} />
          <TextField fullWidth select label="Role" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} sx={{ mt: 2 }}>
            <MenuItem value="Cashier">Cashier</MenuItem>
            <MenuItem value="Manager">Manager</MenuItem>
            <MenuItem value="Accountant">Accountant</MenuItem>
          </TextField>
          <TextField fullWidth select label="Can see" value={newUser.permission} onChange={(e) => setNewUser({ ...newUser, permission: e.target.value })} sx={{ mt: 2 }}>
            <MenuItem value="billing">Billing only</MenuItem>
            <MenuItem value="reports">Billing and reports</MenuItem>
            <MenuItem value="full">Everything</MenuItem>
          </TextField>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setInvite(false)}>Cancel</Button>
          <Button variant="contained" onClick={addUser}>Add person</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Import {meta.itemsWord.toLowerCase()}</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>
            One item per line: name, price, stock, cost, group. A header row is fine.
          </Typography>
          <TextField fullWidth multiline minRows={6} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={'Wai Wai Chicken Noodles 75g,25,240,19,Snacks\nDhara Sunflower Oil 1L,340,26,318,Grocery'} />
          <Alert severity="info" sx={{ mt: 2 }}>Existing items are not changed. New rows are added.</Alert>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setImportOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={async () => {
              try {
                const res = await api<any>('/products/import', { method: 'POST', body: { csv } });
                toast(`${res.added} items imported.`);
                setImportOpen(false);
                setCsv('');
              } catch (e: any) {
                toast(e.message, { tone: 'danger' });
              }
            }}
          >
            Import
          </Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}
