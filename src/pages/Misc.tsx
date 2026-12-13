import React, { useState } from 'react';
import {
  Accordion, AccordionDetails, AccordionSummary, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, MenuItem, TextField, Typography,
} from '@mui/material';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import PrintOutlined from '@mui/icons-material/PrintOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import WifiOffOutlined from '@mui/icons-material/WifiOffOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR, dateTimeLabel } from '../lib/format';
import {
  DemoNote, EmptyState, ErrorState, KeyHint, LoadingState, Page, Panel, SectionHeader, SummaryBand, Tag, HowCalculated,
} from '../components/ui';
import { BrandMark, LogoLockup, Wordmark } from '../components/Brand';
import { tokens } from '../theme';

/* ------------------------------- notifications ------------------------------- */

export function NotificationsPage() {
  const navigate = useNavigate();
  const { businessType, toast } = useApp();
  const { data, loading, error, reload } = useApi<any[]>('/notifications', [businessType]);
  const unread = (data ?? []).filter((n) => !n.read);

  return (
    <Page
      title="Notifications"
      eyebrow="Quiet updates"
      subtitle="A short record of things that changed. Nothing here needs an answer right now."
      actions={
        <Button variant="outlined" startIcon={<MarkEmailReadOutlined />} onClick={async () => { await api('/notifications/read-all', { method: 'POST' }); reload(); toast('All notifications marked read.'); }} disabled={!unread.length}>
          Mark all read
        </Button>
      }
    >
      {loading && !data && <LoadingState rows={5} />}
      {error && !data && <ErrorState message={error} onRetry={reload} />}
      {data && data.length === 0 && (
        <Panel><EmptyState title="Nothing new" body="Stock, credit and sales notices will appear here." action={{ label: 'Open Insights', onClick: () => navigate('/insights') }} /></Panel>
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {(data ?? []).map((n) => (
          <Panel key={n.id} pad={0} sx={{ backgroundColor: n.read ? '#fff' : '#FFFDF8' }}>
            <Box
              onClick={async () => {
                if (!n.read) await api(`/notifications/${n.id}/read`, { method: 'POST' });
                reload();
                if (n.link) navigate(n.link);
              }}
              sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', p: 2.25, cursor: 'pointer' }}
            >
              <Box sx={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: n.read ? 'transparent' : tokens.marigold, mt: '7px', flexShrink: 0 }} />
              <Box sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography sx={{ fontSize: 15, fontWeight: n.read ? 500 : 600 }}>{n.title}</Typography>
                  {!n.read && <Tag label="New" tone="warning" outlined />}
                </Box>
                <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.25 }}>{n.body}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.disabled, mt: 0.75 }}>{dateTimeLabel(n.created_at)}</Typography>
              </Box>
              {n.link && <ArrowForwardOutlined sx={{ fontSize: 18, color: tokens.muted }} />}
            </Box>
          </Panel>
        ))}
      </Box>
    </Page>
  );
}

/* ------------------------------- search ------------------------------- */

export function SearchPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { businessType } = useApp();
  const [term, setTerm] = useState(params.get('q') ?? '');
  const [applied, setApplied] = useState(params.get('q') ?? '');
  const { data, loading } = useApi<any>(applied ? `/search?q=${encodeURIComponent(applied)}` : null, [applied, businessType]);

  const total = data ? data.products.length + data.bills.length + data.customers.length + data.suppliers.length + data.expenses.length : 0;

  return (
    <Page title="Search" eyebrow="Across your records" subtitle="Bills, items, customers, suppliers and expense notes in one place.">
      <Box component="form" onSubmit={(e) => { e.preventDefault(); setApplied(term); setParams({ q: term }); }} sx={{ display: 'flex', gap: 1, mb: 3 }}>
        <TextField
          fullWidth
          autoFocus
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Bill number, customer name, phone or item"
          InputProps={{ startAdornment: <SearchOutlined sx={{ color: tokens.muted, mr: 1 }} /> }}
        />
        <Button type="submit" variant="contained" sx={{ px: 4 }}>Search</Button>
      </Box>

      {!applied && (
        <Panel><EmptyState title="What are you looking for?" body="Type a bill number, a customer or an item name. Search works on old records too." /></Panel>
      )}
      {loading && <LoadingState />}
      {data && applied && total === 0 && (
        <Panel><EmptyState title={`No results for “${applied}”`} body="Try a shorter word, a phone number, or a bill number like INV-1088." action={{ label: 'Clear search', onClick: () => { setTerm(''); setApplied(''); } }} /></Panel>
      )}

      {data && applied && total > 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {[
            { key: 'bills', title: 'Bills', items: data.bills, render: (b: any) => ({ title: `${b.bill_no} · ${b.customer_name}`, sub: `${dateTimeLabel(b.created_at)} · ${b.payment}`, right: NPR(b.total), go: () => navigate(`/bills/${b.id}`) }) },
            { key: 'products', title: 'Items', items: data.products, render: (p: any) => ({ title: p.name, sub: `${p.stock} ${p.unit} in stock${p.low ? ' · low' : ''}`, right: NPR(p.price), go: () => navigate(`/items/${p.id}`) }) },
            { key: 'customers', title: 'Customers', items: data.customers, render: (c: any) => ({ title: c.name, sub: c.phone ?? 'No phone', right: '', go: () => navigate(`/customers/${c.id}`) }) },
            { key: 'suppliers', title: 'Suppliers', items: data.suppliers, render: (s: any) => ({ title: s.name, sub: s.phone ?? 'No phone', right: '', go: () => navigate(`/suppliers/${s.id}`) }) },
            { key: 'expenses', title: 'Expenses', items: data.expenses, render: (e: any) => ({ title: e.category, sub: `${dateTimeLabel(e.created_at)} · ${e.note ?? 'No note'}`, right: NPR(e.amount), go: () => navigate('/expenses') }) },
          ].map((group: any) => (
            group.items.length > 0 && (
              <Panel key={group.key} pad={0}>
                <Box sx={{ p: 2.5, pb: 1.5 }}><SectionHeader title={group.title} note={`${group.items.length} found`} /></Box>
                {group.items.map((item: any, i: number) => {
                  const r = group.render(item);
                  return (
                    <Box key={i} onClick={r.go} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, px: 2.5, py: 1.5, borderTop: `1px solid ${tokens.border}`, cursor: 'pointer', '&:hover': { backgroundColor: '#FCFAF6' } }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap sx={{ fontSize: 15 }}>{r.title}</Typography>
                        <Typography noWrap sx={{ fontSize: 14, color: tokens.muted }}>{r.sub}</Typography>
                      </Box>
                      {r.right && <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600 }}>{r.right}</Typography>}
                    </Box>
                  );
                })}
              </Panel>
            )
          ))}
        </Box>
      )}
    </Page>
  );
}

/* ------------------------------- help ------------------------------- */

const FAQS = [
  {
    q: 'How do I make a bill in a hurry?',
    a: 'Open New Bill. The search box is already focused, so type the first letters of the item and press Enter. Press F4 to take cash payment. On a phone, tap the item then tap Pay at the bottom.',
  },
  {
    q: 'Does a bill change my stock?',
    a: 'Yes. Saving a bill reduces stock by the quantity sold. Returns add it back. Purchases add stock when you tick “add these quantities to stock now”.',
  },
  {
    q: 'What is udharo and how is it tracked?',
    a: 'Udharo is credit given to a customer. Choosing Credit when you take payment adds the bill to that customer’s balance. Collect payments from the customer page; the balance goes down without creating a new bill.',
  },
  {
    q: 'Why does an item ask for a cost price?',
    a: 'Profit is sales minus what the item cost you. Without a cost, profit looks higher than it really is. Cost is never printed on a customer bill.',
  },
  {
    q: 'How accurate is the forecast?',
    a: 'It uses your own sales by weekday and the recent direction. We report accuracy in words (Good, Fair, Low) instead of technical scores. Festivals, weather and competitors are not in the data, so use it to plan stock, not as a promise.',
  },
  {
    q: 'What does “Possible contributors” mean?',
    a: 'It is a list of things that moved at the same time as the change you are looking at. Related, not proven. For example, a quiet Saturday may sit next to fewer bills and less footfall, but the reason could be a road closure.',
  },
  {
    q: 'Can I use ByaparIQ on a basic phone?',
    a: 'The screens are designed for a phone browser first, with large buttons and short pages. The billing screen puts the item list on top and the bill in a bottom sheet.',
  },
  {
    q: 'How do I move my items from Excel?',
    a: 'Save your sheet as CSV with columns name, price, stock, cost, category. Then use Settings → Backup & import, or the import option during setup.',
  },
];

export function HelpPage() {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState<string | false>('0');

  return (
    <Page title="Help" eyebrow="Plain answers" subtitle="Short explanations for the things people ask at the counter." actions={<DemoNote />}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.4fr 1fr' }, gap: 2.5, alignItems: 'start' }}>
        <Panel>
          <SectionHeader title="Common questions" />
          {FAQS.map((f, i) => (
            <Accordion key={f.q} expanded={expanded === String(i)} onChange={(_, open) => setExpanded(open ? String(i) : false)} disableGutters>
              <AccordionSummary expandIcon={<KeyboardArrowDownOutlined />} sx={{ px: 0, minHeight: 52, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}>
                <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{f.q}</Typography>
              </AccordionSummary>
              <AccordionDetails sx={{ px: 0, pb: 2 }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.7 }}>{f.a}</Typography>
              </AccordionDetails>
            </Accordion>
          ))}
        </Panel>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Panel>
            <SectionHeader title="Keyboard shortcuts" note="For the counter computer." />
            {[['F2', 'Jump to item search'], ['F4', 'Take cash payment'], ['Esc', 'Clear the current bill'], ['/', 'Search everything']].map(([key, label]) => (
              <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.1, borderBottom: `1px solid ${tokens.border}` }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>{label}</Typography>
                <KeyHint>{key}</KeyHint>
              </Box>
            ))}
          </Panel>
          <Panel>
            <SectionHeader title="How estimates work" />
            <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.65, mb: 1 }}>
              Forecasts, alerts and suggestions are marked “Estimate”. They use only your own records and always show their limits.
            </Typography>
            <HowCalculated method="Forecasts look at weekday patterns and recent direction. Alerts compare each day, expense group and stock level with its own recent normal range. Suggestions are rules of thumb on top of those numbers." limits="They cannot see festivals, weather, competitors or a bad road. They are there to help you decide, never to decide for you." />
          </Panel>
          <Panel>
            <SectionHeader title="Still stuck?" />
            <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>
              This is a demo build for a final-year project. In a real shop you would reach support from this page.
            </Typography>
            <Button variant="outlined" onClick={() => navigate('/design-system')}>See the design system</Button>
          </Panel>
        </Box>
      </Box>
    </Page>
  );
}

/* ------------------------------- design system ------------------------------- */

export function DesignSystemPage() {
  const { meta } = useApp();
  const navigate = useNavigate();
  return (
    <Page
      title="Design system"
      eyebrow="ByaparIQ · tokens and components"
      subtitle="Paper, ink and two working colours. Large numbers, small labels, 1px borders. This page is the reference for building new screens."
      actions={<Button variant="outlined" onClick={() => window.print()}>Print sheet</Button>}
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2.5, alignItems: 'start' }}>
        <Panel>
          <SectionHeader title="Wordmark & mark" note="The mark is a B that reads as a bill with a torn edge." />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <LogoLockup size={46} wordSize={32} />
            <Box sx={{ display: 'flex', gap: 3, alignItems: 'flex-end' }}>
              {[24, 34, 48, 64].map((size) => <BrandMark key={size} size={size} />)}
            </Box>
            <Box sx={{ border: `1px solid ${tokens.border}`, borderRadius: 1, p: 2, backgroundColor: tokens.paper }}>
              <Wordmark size={22} />
              <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.5 }}>Business, in order.</Typography>
            </Box>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>Never stretch, recolour or add a sparkle, brain or robot to the mark.</Typography>
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="Colour" note="Warm and grounded. AI features get no special colour." />
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}>
            {[
              ['Forest green', tokens.green, 'Primary actions, positive figures'],
              ['Green tint', tokens.greenTint, 'Selected nav, quiet highlights'],
              ['Marigold', tokens.marigold, 'Total and pay accent only'],
              ['Marigold tint', tokens.marigoldTint, 'Total block on a bill'],
              ['Paper', tokens.paper, 'Page background'],
              ['Surface', tokens.surface, 'Panels and tables'],
              ['Border', tokens.border, '1px dividers'],
              ['Ink', tokens.ink, 'Body text and numbers'],
              ['Muted', tokens.muted, 'Labels and notes'],
              ['Danger', tokens.danger, 'Returns and removals only'],
            ].map(([name, hex, use]) => (
              <Box key={name} sx={{ border: `1px solid ${tokens.border}`, borderRadius: 1, overflow: 'hidden' }}>
                <Box sx={{ height: 36, backgroundColor: hex, borderBottom: `1px solid ${tokens.border}` }} />
                <Box sx={{ p: 1 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{name}</Typography>
                  <Typography className="tnum" sx={{ fontSize: 14, color: tokens.muted }}>{hex}</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.35 }}>{use}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="Type" note="Manrope for UI, Noto Sans Devanagari for Nepali. Tabular figures for all money." />
          {[
            ['Display 34 / 700', { fontSize: 34, fontWeight: 700 }],
            ['Heading 27 / 700', { fontSize: 27, fontWeight: 700 }],
            ['Title 21 / 600', { fontSize: 21, fontWeight: 600 }],
            ['Body 15 / 400', { fontSize: 15 }],
            ['Small 14 / 400', { fontSize: 14, color: tokens.muted }],
            ['Money 34 / 700 tabular', { fontSize: 34, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }],
          ].map(([label, style]: any) => (
            <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, py: 1, borderBottom: `1px solid ${tokens.border}` }}>
              <Typography sx={style}>Rs 1,25,000</Typography>
              <Typography sx={{ fontSize: 14, color: tokens.muted, whiteSpace: 'nowrap' }}>{label}</Typography>
            </Box>
          ))}
          <Box sx={{ mt: 2, display: 'flex', gap: 2, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <Typography sx={{ fontSize: 22, fontFamily: "'Noto Sans Devanagari', sans-serif" }}>नमस्ते, श्रीमान</Typography>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>Devanagari uses the same scale.</Typography>
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="Shape and spacing" note="8px grid. 8px corners, 10px on buttons." />
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
            {[8, 16, 24, 32, 48].map((s) => (
              <Box key={s} sx={{ textAlign: 'center' }}>
                <Box sx={{ width: s, height: s, backgroundColor: tokens.greenTint, border: `1px solid ${tokens.green}` }} />
                <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.5 }}>{s}</Typography>
              </Box>
            ))}
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Box sx={{ width: 80, height: 44, borderRadius: 1, border: `1px solid ${tokens.border}`, display: 'grid', placeItems: 'center', fontSize: 14 }}>8px</Box>
            <Box sx={{ width: 80, height: 44, borderRadius: '10px', backgroundColor: tokens.green, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 14, fontWeight: 600 }}>10px</Box>
          </Box>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>No heavy shadows. Panels are white with a 1px warm border on paper.</Typography>
        </Panel>

        <Panel>
          <SectionHeader title="Buttons" note="One primary action per screen. 48px tall, 44px for icon targets." />
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
            <Button variant="contained">Contained / primary</Button>
            <Button variant="outlined">Outlined</Button>
            <Button variant="text">Text action</Button>
            <Button variant="contained" disabled>Disabled</Button>
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <Button variant="contained" size="small">Small 40px</Button>
            <Button variant="contained" sx={{ backgroundColor: tokens.marigold, color: tokens.ink, '&:hover': { backgroundColor: '#E39B2C' } }}>Pay accent</Button>
          </Box>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>Marigold is used once per screen, on the pay action or total.</Typography>
        </Panel>

        <Panel>
          <SectionHeader title="Inputs" note="Label above, helper below, 1.5px green focus ring." />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 380 }}>
            <TextField label="Item name" defaultValue="Wai Wai Chicken Noodles 75g" />
            <TextField label="Phone" placeholder="98XXXXXXXX" helperText="Only used to sign in." />
            <TextField label="Price" defaultValue="25" error helperText="Price cannot be zero." InputProps={{ startAdornment: <Box sx={{ color: tokens.muted, mr: 1 }}>Rs</Box> }} />
            <TextField select label="Group" defaultValue="snacks">
              <MenuItem value="snacks">Snacks</MenuItem>
              <MenuItem value="drinks">Beverages</MenuItem>
            </TextField>
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="Tags and status" note="Colour is always paired with an icon or a word." />
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
            <Tag label="Paid" tone="success" icon={<CheckCircleOutlineOutlined sx={{ fontSize: 15 }} />} />
            <Tag label="Credit" tone="warning" />
            <Tag label="Low stock" tone="warning" />
            <Tag label="Returned" tone="danger" />
            <Tag label="Held" tone="info" />
            <Tag label="Estimate" outlined />
            <Tag label="Reviewed" outlined />
          </Box>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>Outlined neutral tags are for metadata and estimates, never for success.</Typography>
        </Panel>

        <Panel>
          <SectionHeader title="Table" note="14px labels, 15px cells, hover on the row, no zebra stripes." />
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
            <Box component="thead">
              <Box component="tr">
                {['Bill', 'Customer', 'Payment', 'Total'].map((h, i) => (
                  <Box component="th" key={h} sx={{ textAlign: i === 3 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, py: 1, borderBottom: `1px solid ${tokens.border}` }}>{h}</Box>
                ))}
              </Box>
            </Box>
            <Box component="tbody">
              {[
                ['INV-1088', 'Sita Sharma', 'Cash', 'Rs 590'],
                ['INV-1087', 'Walk-in', 'QR', 'Rs 1,245'],
                ['INV-1086', 'Ram Bahadur Thapa', 'Credit', 'Rs 2,180'],
              ].map((row) => (
                <Box component="tr" key={row[0]} sx={{ '&:hover': { backgroundColor: '#FCFAF6' }, '& td': { py: 1.25, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}>
                  <Box component="td" sx={{ fontWeight: 600 }}>{row[0]}</Box>
                  <Box component="td">{row[1]}</Box>
                  <Box component="td"><Tag label={row[2]} outlined tone={row[2] === 'Credit' ? 'warning' : 'neutral'} /></Box>
                  <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 600 }}>{row[3]}</Box>
                </Box>
              ))}
            </Box>
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="Bill line" note="Quantity stepper, editable price, line total." />
          <Box sx={{ borderTop: `1px dashed ${tokens.borderStrong}`, pt: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
              <Typography sx={{ fontSize: 15 }}>Dhara Sunflower Oil 1L</Typography>
              <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600 }}>Rs 680</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', border: `1px solid ${tokens.border}`, borderRadius: 1 }}>
                <Button size="small" sx={{ minWidth: 34, minHeight: 34, px: 0, borderRadius: 0 }}>−</Button>
                <Box sx={{ width: 40, textAlign: 'center', fontSize: 15, fontWeight: 600, className: 'tnum' }}>2</Box>
                <Button size="small" sx={{ minWidth: 34, minHeight: 34, px: 0, borderRadius: 0 }}>+</Button>
              </Box>
              <Typography sx={{ fontSize: 14, color: tokens.muted }}>@ Rs 340 each</Typography>
            </Box>
          </Box>
          <Box sx={{ mt: 2, p: 1.5, backgroundColor: tokens.marigoldTint, borderRadius: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: tokens.marigoldDark }}>TOTAL</Typography>
            <Typography className="tnum" sx={{ fontSize: 28, fontWeight: 700 }}>Rs 680</Typography>
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="Chart" note="One to four series, thin lines, labels on the line, light grid." />
          <Box sx={{ display: 'flex', gap: 3, mb: 1 }}>
            {[['Green', tokens.green], ['Marigold', tokens.marigold], ['Slate', tokens.slate], ['Clay', tokens.clay]].map(([n, c]) => (
              <Box key={n} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Box sx={{ width: 14, height: 2, backgroundColor: c }} />
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>{n}</Typography>
              </Box>
            ))}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.5, height: 120, pt: 2 }}>
            {[42, 55, 38, 62, 70, 48, 74, 60, 82, 66, 58, 76].map((v, i) => (
              <Box key={i} sx={{ flex: 1, height: `${v}%`, backgroundColor: i === 9 ? tokens.marigold : tokens.green, opacity: i === 9 ? 1 : 0.8, borderRadius: '3px 3px 0 0' }} />
            ))}
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="Feedback" note="Undo toast instead of “Are you sure?” wherever possible." />
          <Box sx={{ backgroundColor: tokens.ink, color: tokens.paper, borderRadius: 1, px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <Typography sx={{ fontSize: 15 }}>Expense deleted.</Typography>
            <Button size="small" sx={{ color: tokens.marigold, minHeight: 32 }}>Undo</Button>
          </Box>
          <Dialog open={false} onClose={() => {}}><DialogContent /></Dialog>
          <Box sx={{ mt: 2.5, p: 2, border: `1px solid ${tokens.border}`, borderRadius: 1.5, maxWidth: 320 }}>
            <Typography sx={{ fontSize: 18, fontWeight: 600, mb: 0.5 }}>Confirm return</Typography>
            <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>Only destructive actions ask. Everything else offers Undo.</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button size="small">Cancel</Button>
              <Button size="small" variant="contained" sx={{ backgroundColor: tokens.danger, '&:hover': { backgroundColor: '#96201A' } }}>Return</Button>
            </Box>
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="Empty, error, offline" note="One sentence and one next step." />
          <EmptyState compact title={`No ${meta.itemsWord.toLowerCase()} yet`} body={`Add your first ${meta.itemWord}, or import a list from your old bill book.`} action={{ label: `Add ${meta.itemWord}`, onClick: () => navigate('/items/new') }} />
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mt: 2 }}>
            <Button size="small" variant="outlined" onClick={() => navigate('/no-permission')}>No permission</Button>
            <Button size="small" variant="outlined" onClick={() => navigate('/this-page-does-not-exist')}>404</Button>
          </Box>
        </Panel>

        <Panel>
          <SectionHeader title="What we avoid" note="Rules that keep it from looking machine-made." />
          <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 14, color: tokens.muted, lineHeight: 1.9 }}>
            <li>No purple, indigo or blue-violet gradients.</li>
            <li>No glassmorphism, glow or sparkle icons.</li>
            <li>No emoji anywhere in the interface.</li>
            <li>No four identical gradient KPI cards - use one summary band.</li>
            <li>No coloured left-border cards or decorative 3D shapes.</li>
            <li>No “AI magic” language: name features Insights, Forecast, Suggestions.</li>
            <li>Status colour always carries a word or an outline icon.</li>
          </Box>
        </Panel>
      </Box>
    </Page>
  );
}

/* ------------------------------- system states ------------------------------- */

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <Box sx={{ maxWidth: 560, mx: 'auto', px: 3, py: { xs: 8, md: 14 }, textAlign: 'center' }}>
      <Typography className="tnum" sx={{ fontSize: 64, fontWeight: 700, color: tokens.borderStrong, lineHeight: 1 }}>404</Typography>
      <Typography variant="h2" sx={{ fontSize: 27, mt: 2, mb: 1 }}>This page is not here</Typography>
      <Typography sx={{ fontSize: 15, color: tokens.muted, mb: 3 }}>
        The link may be old, or the page moved. Your records are safe.
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
        <Button variant="contained" onClick={() => navigate('/')}>Go to Home</Button>
        <Button variant="outlined" onClick={() => navigate('/bill/new')}>New Bill</Button>
      </Box>
    </Box>
  );
}

export function NoPermissionPage() {
  const navigate = useNavigate();
  return (
    <Box sx={{ maxWidth: 560, mx: 'auto', px: 3, py: { xs: 8, md: 14 } }}>
      <Box sx={{ width: 44, height: 44, borderRadius: '50%', backgroundColor: tokens.paper, display: 'grid', placeItems: 'center', mb: 2, color: tokens.muted }}>
        <LockOutlined />
      </Box>
      <Typography variant="h2" sx={{ fontSize: 27, mb: 1 }}>You do not have access to this</Typography>
      <Typography sx={{ fontSize: 15, color: tokens.muted, mb: 3 }}>
        Your role on this shop is billing only. Ask the owner to change your access in Settings → Users & roles.
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant="contained" onClick={() => navigate('/')}>Back to Home</Button>
        <Button variant="outlined" onClick={() => navigate('/bill/new')}>Make a bill</Button>
      </Box>
    </Box>
  );
}

export function LoadingPreview() {
  return (
    <Page title="Loading" eyebrow="System state">
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
        <Panel><LoadingState rows={4} /></Panel>
        <Panel>
          <ErrorState message="We could not reach the server." onRetry={() => {}} />
        </Panel>
      </Box>
      <Panel sx={{ mt: 2.5, display: 'flex', gap: 2, alignItems: 'center' }}>
        <Chip icon={<WifiOffOutlined />} label="Offline banner shows above every screen" sx={{ height: 32 }} />
        <Chip icon={<ReportProblemOutlined />} label="Print layout hides the app chrome" sx={{ height: 32 }} />
        <Chip icon={<PrintOutlined />} label="Reports print with the shop header" sx={{ height: 32 }} />
      </Panel>
    </Page>
  );
}
