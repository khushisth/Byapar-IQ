import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Menu, MenuItem,
  TextField, Typography, useMediaQuery,
} from '@mui/material';
import PrintOutlined from '@mui/icons-material/PrintOutlined';
import ShareOutlined from '@mui/icons-material/ShareOutlined';
import AddCircleOutline from '@mui/icons-material/AddCircleOutlineOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlined';
import WhatsApp from '@mui/icons-material/WhatsApp';
import SmsOutlined from '@mui/icons-material/SmsOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import FilterListOutlined from '@mui/icons-material/FilterListOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, csvDownload, useApi } from '../lib/api';
import { NPR, dateLabel, shiftISO, timeLabel, todayISO, dateTimeLabel } from '../lib/format';
import { receiptText, whatsappLink, smsLink } from '../lib/share';
import {
  BackLink, EmptyState, ErrorState, LoadingState, Page, Panel, SectionHeader, Tag, DemoNote, SummaryBand, EstimateTag,
} from '../components/ui';
import { BrandMark, Wordmark } from '../components/Brand';
import { tokens } from '../theme';

const PAYMENT_LABEL: Record<string, string> = { cash: 'Cash', qr: 'QR payment', credit: 'Credit' };
const STATUS_LABEL: Record<string, string> = { paid: 'Paid', credit: 'Unpaid', refunded: 'Returned', held: 'Held' };

export function BillsPage() {
  const navigate = useNavigate();
  const { businessType } = useApp();
  const [preset, setPreset] = useState<'today' | '7' | '30' | 'all'>('7');
  const [payment, setPayment] = useState('all');
  const [status, setStatus] = useState('all');
  const [customer, setCustomer] = useState('');
  const [appliedCustomer, setAppliedCustomer] = useState('');

  const range = useMemo(() => {
    if (preset === 'all') return { from: '', to: '' };
    if (preset === 'today') return { from: todayISO(), to: todayISO() };
    return { from: shiftISO(-Number(preset)), to: todayISO() };
  }, [preset]);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (range.from) p.set('from', range.from);
    if (range.to) p.set('to', range.to);
    if (payment !== 'all') p.set('payment', payment);
    if (status !== 'all') p.set('status', status);
    if (appliedCustomer) p.set('customer', appliedCustomer);
    return `/bills?${p.toString()}`;
  }, [range, payment, status, appliedCustomer]);

  const { data, loading, error, reload } = useApi<any>(query, [query, businessType]);
  const { data: settingsData } = useApi<any>('/settings');

  const exportCsv = () => {
    const rows = [['Bill', 'Date', 'Customer', 'Payment', 'Status', 'Total']];
    (data?.bills ?? []).forEach((b: any) => rows.push([b.bill_no, b.created_at, b.customer_name, b.payment, b.status, b.total]));
    csvDownload(`byapariq-bills-${todayISO()}.csv`, rows);
  };

  return (
    <Page
      title="Bills"
      eyebrow="Every sale, in order"
      subtitle="Search old bills, reprint a copy, or return an item to stock."
      actions={
        <>
          <Button variant="outlined" startIcon={<DownloadOutlined />} onClick={exportCsv}>Export CSV</Button>
          <Button variant="contained" startIcon={<AddCircleOutline />} onClick={() => navigate('/bill/new')}>New Bill</Button>
        </>
      }
    >
      <Panel pad={0} sx={{ mb: 2.5 }}>
        <Box sx={{ p: 2, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
            {[
              { id: 'today', label: 'Today' },
              { id: '7', label: 'Last 7 days' },
              { id: '30', label: 'This month' },
              { id: 'all', label: 'All time' },
            ].map((p) => (
              <Chip
                key={p.id}
                label={p.label}
                onClick={() => setPreset(p.id as any)}
                variant={preset === p.id ? 'filled' : 'outlined'}
                sx={{ backgroundColor: preset === p.id ? tokens.greenTint : '#fff', color: preset === p.id ? tokens.green : tokens.ink, fontWeight: preset === p.id ? 600 : 500, borderColor: preset === p.id ? tokens.green : tokens.borderStrong }}
              />
            ))}
          </Box>
          <Box sx={{ flex: 1 }} />
          <TextField size="small" select value={payment} onChange={(e) => setPayment(e.target.value)} sx={{ width: 150 }} label="Payment">
            <MenuItem value="all">All payments</MenuItem>
            <MenuItem value="cash">Cash</MenuItem>
            <MenuItem value="qr">QR</MenuItem>
            <MenuItem value="credit">Credit</MenuItem>
          </TextField>
          <TextField size="small" select value={status} onChange={(e) => setStatus(e.target.value)} sx={{ width: 140 }} label="Status">
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="paid">Paid</MenuItem>
            <MenuItem value="credit">Unpaid</MenuItem>
            <MenuItem value="refunded">Returned</MenuItem>
          </TextField>
          <TextField
            size="small"
            label="Customer or phone"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setAppliedCustomer(customer)}
            sx={{ width: 200 }}
            InputProps={{ endAdornment: <FilterListOutlined sx={{ fontSize: 18, color: tokens.muted }} /> }}
          />
        </Box>
        <Box sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${tokens.border}`, backgroundColor: tokens.paper, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>
            {data?.totals?.count ?? 0} bills · {NPR(data?.totals?.amount ?? 0)} recorded {preset === 'all' ? '' : 'in this period'}
          </Typography>
          <DemoNote />
        </Box>
      </Panel>

      <Panel pad={0}>
        {loading && !data && <LoadingState rows={6} label="Loading bills" />}
        {error && !data && <ErrorState message={error} onRetry={reload} />}
        {data && data.bills.length === 0 && (
          <EmptyState
            title="No bills match this filter"
            body="Try a wider date range, or make the first bill for this customer."
            action={{ label: 'New Bill', onClick: () => navigate('/bill/new') }}
          />
        )}
        {data && data.bills.length > 0 && (
          <Box sx={{ overflowX: 'auto' }}>
            <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
              <Box component="thead">
                <Box component="tr">
                  {['Bill', 'When', 'Customer', 'Items', 'Payment', 'Status', 'Total'].map((h, i) => (
                    <Box component="th" key={h} sx={{ textAlign: i === 6 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, px: 2.5, py: 1.25, borderBottom: `1px solid ${tokens.border}`, whiteSpace: 'nowrap' }}>{h}</Box>
                  ))}
                </Box>
              </Box>
              <Box component="tbody">
                {data.bills.map((bill: any) => (
                  <Box
                    component="tr"
                    key={bill.id}
                    onClick={() => navigate(`/bills/${bill.id}`)}
                    sx={{ cursor: 'pointer', '&:hover': { backgroundColor: '#FCFAF6' }, '& td': { px: 2.5, py: 1.6, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}
                  >
                    <Box component="td" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{bill.bill_no}</Box>
                    <Box component="td" sx={{ color: tokens.muted, whiteSpace: 'nowrap' }}>{dateLabel(bill.created_at)}, {timeLabel(bill.created_at)}</Box>
                    <Box component="td" sx={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{bill.customer_name}</Box>
                    <Box component="td" sx={{ color: tokens.muted }}>{bill.item_count}</Box>
                    <Box component="td"><Tag label={PAYMENT_LABEL[bill.payment] ?? bill.payment} outlined tone={bill.payment === 'credit' ? 'warning' : 'neutral'} /></Box>
                    <Box component="td">
                      <Tag
                        label={STATUS_LABEL[bill.status] ?? bill.status}
                        tone={bill.status === 'paid' ? 'success' : bill.status === 'credit' ? 'warning' : 'danger'}
                        icon={bill.status === 'paid' ? <CheckCircleOutline sx={{ fontSize: 15 }} /> : undefined}
                      />
                    </Box>
                    <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{NPR(bill.total)}</Box>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        )}
      </Panel>
      <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>
        Bills from {settingsData?.business_name} only. Held bills live on the New Bill screen.
      </Typography>
    </Page>
  );
}

/* ------------------------------- detail ------------------------------- */

export function BillDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { settings } = useApp();
  const { data: bill, loading, error, reload } = useApi<any>(id ? `/bills/${id}` : null, [id]);
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  const [refundOpen, setRefundOpen] = useState(false);

  const text = bill ? receiptText(bill) : '';
  const phone = bill?.customer_phone;

  return (
    <Page
      title={bill ? `Bill ${bill.bill_no}` : 'Bill'}
      eyebrow={<BackLink label="All bills" onClick={() => navigate('/bills')} />}
      actions={
        bill ? (
          <>
            <Button variant="outlined" startIcon={<PrintOutlined />} onClick={() => window.print()}>Print</Button>
            <Button variant="outlined" startIcon={<ShareOutlined />} onClick={(e) => setAnchor(e.currentTarget)}>Share</Button>
            {bill.status !== 'refunded' && (
              <Button variant="outlined" startIcon={<UndoOutlined />} onClick={() => setRefundOpen(true)} sx={{ color: tokens.danger, borderColor: '#E3C5C2' }}>Return</Button>
            )}
          </>
        ) : undefined
      }
    >
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem component="a" href={whatsappLink(text, phone)} target="_blank" onClick={() => setAnchor(null)}>
          <WhatsApp sx={{ fontSize: 18, mr: 1.5, color: '#25D366' }} /> WhatsApp
        </MenuItem>
        <MenuItem component="a" href={smsLink(text, phone)} onClick={() => setAnchor(null)}>
          <SmsOutlined sx={{ fontSize: 18, mr: 1.5 }} /> SMS
        </MenuItem>
        <MenuItem onClick={() => { setAnchor(null); window.print(); }}>
          <PictureAsPdfOutlined sx={{ fontSize: 18, mr: 1.5 }} /> PDF or print
        </MenuItem>
      </Menu>

      {loading && !bill && <LoadingState rows={6} />}
      {error && !bill && <ErrorState message={error} onRetry={reload} />}
      {bill && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1.6fr) minmax(0,1fr)' }, gap: 2.5, alignItems: 'start' }}>
          <Panel className="print-area" pad={{ xs: 2, md: 4 } as any}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, pb: 3, borderBottom: `1px solid ${tokens.border}`, flexWrap: 'wrap' }}>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <BrandMark size={44} />
                <Box>
                  <Typography sx={{ fontSize: 19, fontWeight: 700 }}>{settings?.business_name}</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>{settings?.address}</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>{settings?.phone} · PAN not registered (demo)</Typography>
                </Box>
              </Box>
              <Box sx={{ textAlign: { sm: 'right' } }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Invoice</Typography>
                <Typography className="tnum" sx={{ fontSize: 17, fontWeight: 600 }}>{bill.bill_no}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>{dateLabel(bill.created_at)}, {timeLabel(bill.created_at)}</Typography>
                <Box sx={{ mt: 0.75 }}>
                  <Tag label={STATUS_LABEL[bill.status] ?? bill.status} tone={bill.status === 'paid' ? 'success' : bill.status === 'credit' ? 'warning' : 'danger'} />
                </Box>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 3, py: 3, flexWrap: 'wrap' }}>
              <Box>
                <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 0.5 }}>Billed to</Typography>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{bill.customer_name || 'Walk-in customer'}</Typography>
                {bill.customer_phone && <Typography sx={{ fontSize: 14, color: tokens.muted }}>{bill.customer_phone}</Typography>}
              </Box>
              <Box>
                <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 0.5 }}>Payment</Typography>
                <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{PAYMENT_LABEL[bill.payment]}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                  {bill.payment === 'credit' ? 'Added to customer credit' : `Received ${NPR(bill.paid)}`}
                </Typography>
              </Box>
            </Box>

            <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', mb: 2 }}>
              <Box component="thead">
                <Box component="tr">
                  {['Item', 'Qty', 'Price', 'Total'].map((h, i) => (
                    <Box component="th" key={h} sx={{ textAlign: i === 0 ? 'left' : 'right', fontSize: 14, fontWeight: 600, color: tokens.muted, py: 1.25, borderTop: `1px solid ${tokens.border}`, borderBottom: `1px solid ${tokens.border}` }}>{h}</Box>
                  ))}
                </Box>
              </Box>
              <Box component="tbody">
                {bill.items.map((item: any) => (
                  <Box component="tr" key={item.id}>
                    <Box component="td" sx={{ py: 1.4, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 }}>{item.name}</Box>
                    <Box component="td" className="tnum" sx={{ py: 1.4, borderBottom: `1px solid ${tokens.border}`, textAlign: 'right', fontSize: 15, color: tokens.muted }}>{item.qty}</Box>
                    <Box component="td" className="tnum" sx={{ py: 1.4, borderBottom: `1px solid ${tokens.border}`, textAlign: 'right', fontSize: 15, color: tokens.muted }}>{NPR(item.price)}</Box>
                    <Box component="td" className="tnum" sx={{ py: 1.4, borderBottom: `1px solid ${tokens.border}`, textAlign: 'right', fontSize: 15, fontWeight: 500 }}>{NPR(item.total)}</Box>
                  </Box>
                ))}
              </Box>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Box sx={{ width: { xs: '100%', sm: 300 } }}>
                {[
                  ['Subtotal', bill.subtotal],
                  ['Discount', -Math.abs(Number(bill.discount))],
                  [`VAT ${settings?.vat_rate}%`, bill.vat],
                ].map(([label, value]) => (
                  <Box key={String(label)} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>{label}</Typography>
                    <Typography className="tnum" sx={{ fontSize: 14 }}>{NPR(Number(value))}</Typography>
                  </Box>
                ))}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mt: 1, pt: 1.5, borderTop: `1px solid ${tokens.ink}` }}>
                  <Typography sx={{ fontSize: 16, fontWeight: 600 }}>Total</Typography>
                  <Typography className="tnum" sx={{ fontSize: 24, fontWeight: 700 }}>{NPR(bill.total)}</Typography>
                </Box>
              </Box>
            </Box>

            {bill.note && (
              <Box sx={{ mt: 3, pt: 2.5, borderTop: `1px dashed ${tokens.borderStrong}` }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Note: {bill.note}</Typography>
              </Box>
            )}
            <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 3, pt: 2.5, borderTop: `1px dashed ${tokens.borderStrong}` }}>
              Thank you. Please come again. · Bill made with ByaparIQ
            </Typography>
          </Panel>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Panel>
              <SectionHeader title="At a glance" />
              <SummaryBand
                items={[
                  { label: 'Total', value: NPR(bill.total) },
                  { label: 'Items', value: bill.items.reduce((s: number, i: any) => s + i.qty, 0) },
                ]}
              />
              <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Customer</Typography>
                  <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{bill.customer_name || 'Walk-in'}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Payment</Typography>
                  <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{PAYMENT_LABEL[bill.payment]}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Discount</Typography>
                  <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 500 }}>{NPR(bill.discount)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>VAT</Typography>
                  <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 500 }}>{NPR(bill.vat)}</Typography>
                </Box>
                {bill.payment === 'credit' && (
                  <Alert severity="warning" sx={{ mt: 1 }}>
                    Unpaid. Collect from the customer page to clear this credit.
                  </Alert>
                )}
              </Box>
              <Button fullWidth variant="outlined" sx={{ mt: 2 }} startIcon={<UndoOutlined />} onClick={() => setRefundOpen(true)} disabled={bill.status === 'refunded'}>
                Return this bill
              </Button>
            </Panel>
            <Panel>
              <SectionHeader title="Shop details" note="Used on printed bills." />
              <Button size="small" onClick={() => navigate('/settings')}>Edit invoice style</Button>
            </Panel>
          </Box>
        </Box>
      )}

      <Dialog open={refundOpen} onClose={() => setRefundOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Return this bill?</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 15, color: tokens.muted }}>
            The whole bill will be returned, {bill?.items?.length ?? 0} items go back into stock, and {NPR(bill?.total ?? 0)} is taken off today’s sales. This cannot be undone without making a new bill.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setRefundOpen(false)}>Keep bill</Button>
          <Button variant="contained" sx={{ backgroundColor: tokens.danger, '&:hover': { backgroundColor: '#96201A' } }} onClick={() => navigate(`/bills/${bill.id}/return`)}>
            Return bill
          </Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

/* ------------------------------- return ------------------------------- */

export function ReturnPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useApp();
  const { data: bill, loading, error } = useApi<any>(id ? `/bills/${id}` : null, [id]);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const submit = async () => {
    setBusy(true);
    setFailed('');
    try {
      const refund = await api<any>(`/bills/${id}/return`, { method: 'POST', body: { reason } });
      toast(`Returned ${bill.bill_no}. Stock is back and the refund is recorded.`);
      navigate(`/bills/${refund.id}`);
    } catch (e: any) {
      setFailed(e.message);
      setBusy(false);
    }
  };

  return (
    <Page
      title="Return or refund"
      eyebrow={<BackLink label="Back to bill" onClick={() => navigate(`/bills/${id}`)} />}
      subtitle="The items go back into stock and the sale is reversed. Print the refund slip for your record."
    >
      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}
      {bill && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr' }, gap: 2.5, alignItems: 'start' }}>
          <Panel>
            <SectionHeader title={`Bill ${bill.bill_no}`} note={`${dateLabel(bill.created_at)}, ${timeLabel(bill.created_at)} · ${bill.customer_name}`} />
            {bill.items.map((it: any) => (
              <Box key={it.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 1.25, borderBottom: `1px solid ${tokens.border}` }}>
                <Typography sx={{ fontSize: 15 }}>{it.name} <Box component="span" sx={{ color: tokens.muted }}>× {it.qty}</Box></Typography>
                <Typography className="tnum" sx={{ fontSize: 15 }}>{NPR(it.total)}</Typography>
              </Box>
            ))}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Refund total</Typography>
              <Typography className="tnum" sx={{ fontSize: 20, fontWeight: 700 }}>{NPR(Math.abs(bill.total))}</Typography>
            </Box>
          </Panel>
          <Panel>
            <SectionHeader title="Reason" note="Optional, but useful later." />
            <TextField fullWidth multiline minRows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Packet was damaged, customer changed their mind…" />
            {failed && <Alert severity="error" sx={{ mt: 2 }}>{failed}</Alert>}
            <Alert severity="warning" sx={{ mt: 2 }}>
              Returning puts {bill.items.reduce((s: number, i: any) => s + i.qty, 0)} items back in stock and reverses {NPR(bill.total)}.
            </Alert>
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2.5 }}>
              <Button onClick={() => navigate(`/bills/${id}`)}>Cancel</Button>
              <Button variant="contained" disabled={busy} onClick={submit} sx={{ backgroundColor: tokens.danger, '&:hover': { backgroundColor: '#96201A' } }}>
                {busy ? 'Returning…' : 'Confirm return'}
              </Button>
            </Box>
          </Panel>
        </Box>
      )}
    </Page>
  );
}

/* ------------------------------- success ------------------------------- */

export function BillSuccessPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isMobile = useMediaQuery('(max-width:899px)');
  const { settings, toast } = useApp();
  const { data: bill, loading, error } = useApi<any>(id ? `/bills/${id}` : null, [id]);
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  const newBillRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => newBillRef.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, [id]);

  const text = bill ? receiptText(bill) : '';
  const phone = bill?.customer_phone;
  const change = bill ? Math.max(0, Number(bill.paid) - Number(bill.total)) : 0;

  return (
    <Page title="Payment received" eyebrow={`${settings?.business_name}`} actions={<DemoNote />}>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}
      {bill && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1.25fr) minmax(0,1fr)' }, gap: 2.5, alignItems: 'start' }}>
          <Panel pad={{ xs: 2.5, md: 4 } as any}>
            <Box sx={{ textAlign: 'center', mb: 3 }}>
              <Box sx={{ width: 56, height: 56, borderRadius: '50%', border: `1.5px solid ${tokens.success}`, color: tokens.success, display: 'grid', placeItems: 'center', mx: 'auto', mb: 2 }}>
                <CheckCircleOutline sx={{ fontSize: 30 }} />
              </Box>
              <Typography sx={{ fontSize: 14, color: tokens.muted, letterSpacing: '0.04em', fontWeight: 600 }}>PAID</Typography>
              <Typography className="tnum" sx={{ fontSize: { xs: 40, md: 48 }, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.1, my: 0.5 }}>
                {NPR(bill.total)}
              </Typography>
              <Typography sx={{ fontSize: 15, color: tokens.muted }}>
                {bill.bill_no} · {bill.payment === 'qr' ? 'QR payment' : bill.payment === 'credit' ? 'On credit' : 'Cash'} · {timeLabel(bill.created_at)}
              </Typography>
              {bill.payment === 'cash' && change > 0 && (
                <Typography className="tnum" sx={{ fontSize: 15, mt: 0.75 }}>
                  Received {NPR(bill.paid)} · <b>change {NPR(change)}</b>
                </Typography>
              )}
              {bill.payment === 'credit' && (
                <Typography sx={{ fontSize: 15, mt: 0.75, color: tokens.marigoldDark }}>
                  Added to {bill.customer_name}’s credit. Collect it later from Customers.
                </Typography>
              )}
            </Box>

            <Box sx={{ borderTop: `1px dashed ${tokens.borderStrong}`, pt: 2 }}>
              {bill.items.map((it: any) => (
                <Box key={it.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.65 }}>
                  <Typography sx={{ fontSize: 14 }}>{it.name} <Box component="span" sx={{ color: tokens.muted }}>× {it.qty}</Box></Typography>
                  <Typography className="tnum" sx={{ fontSize: 14 }}>{NPR(it.total)}</Typography>
                </Box>
              ))}
            </Box>

            <Box sx={{ display: 'flex', gap: 1, mt: 3, flexWrap: 'wrap' }}>
              <Button variant="outlined" startIcon={<PrintOutlined />} onClick={() => window.print()}>Print</Button>
              <Button variant="outlined" startIcon={<ShareOutlined />} onClick={(e) => setAnchor(e.currentTarget)}>Share</Button>
              <Button variant="text" onClick={() => navigate(`/bills/${bill.id}`)}>View bill</Button>
              <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
                <MenuItem component="a" href={whatsappLink(text, phone)} target="_blank" onClick={() => setAnchor(null)}>
                  <WhatsApp sx={{ fontSize: 18, mr: 1.5, color: '#25D366' }} /> Send on WhatsApp
                </MenuItem>
                <MenuItem component="a" href={smsLink(text, phone)} onClick={() => setAnchor(null)}>
                  <SmsOutlined sx={{ fontSize: 18, mr: 1.5 }} /> Send by SMS
                </MenuItem>
                <MenuItem onClick={() => { setAnchor(null); window.print(); }}>
                  <PictureAsPdfOutlined sx={{ fontSize: 18, mr: 1.5 }} /> Save as PDF
                </MenuItem>
              </Menu>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
              <Button
                ref={newBillRef}
                variant="contained"
                onClick={() => navigate('/bill/new')}
                sx={{ minWidth: 180 }}
              >
                New Bill
              </Button>
              {isMobile && <Typography sx={{ fontSize: 14, color: tokens.muted, alignSelf: 'center' }}>Search is focused automatically.</Typography>}
            </Box>
          </Panel>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Panel className="print-area">
              <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'center', pb: 1.5, borderBottom: `1px dashed ${tokens.borderStrong}` }}>
                <BrandMark size={30} />
                <Box>
                  <Typography sx={{ fontSize: 15, fontWeight: 700 }}>{settings?.business_name}</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>{settings?.address} · {settings?.phone}</Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Invoice</Typography>
                <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 600 }}>{bill.bill_no}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', pb: 1 }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Date</Typography>
                <Typography sx={{ fontSize: 14 }}>{dateTimeLabel(bill.created_at)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', pb: 1, borderBottom: `1px dashed ${tokens.borderStrong}` }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Customer</Typography>
                <Typography sx={{ fontSize: 14 }}>{bill.customer_name}</Typography>
              </Box>
              {bill.items.map((it: any) => (
                <Box key={it.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.6 }}>
                  <Typography sx={{ fontSize: 14 }}>{it.name} × {it.qty}</Typography>
                  <Typography className="tnum" sx={{ fontSize: 14 }}>{NPR(it.total)}</Typography>
                </Box>
              ))}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1.5, pt: 1.5, borderTop: `1px solid ${tokens.ink}` }}>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Total</Typography>
                <Typography className="tnum" sx={{ fontSize: 17, fontWeight: 700 }}>{NPR(bill.total)}</Typography>
              </Box>
              <Typography sx={{ mt: 2, pt: 1.5, borderTop: `1px dashed ${tokens.borderStrong}`, fontSize: 14, color: tokens.muted, textAlign: 'center' }}>
                Thank you. Please come again.
              </Typography>
            </Panel>
            <Box>
              <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 1 }}>
                What happens next
              </Typography>
              <Box component="ul" sx={{ m: 0, pl: 2.5, color: tokens.muted, fontSize: 14, lineHeight: 1.7 }}>
                <li>Stock has already been reduced for these items.</li>
                <li>The bill is in Bills, ready to reprint.</li>
                <li>{bill.payment === 'credit' ? 'The credit sits under the customer until collected.' : 'Cash and QR payments are counted for today.'}</li>
              </Box>
            </Box>
          </Box>
        </Box>
      )}
      <Box sx={{ mt: 2 }}>
        <Button size="small" onClick={() => { navigator.clipboard?.writeText(text); toast('Bill text copied.'); }}>
          Copy bill text
        </Button>
      </Box>
    </Page>
  );
}
