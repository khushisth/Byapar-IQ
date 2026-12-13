import React, { useMemo, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, TextField, Typography } from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR, dateLabel, timeLabel, todayISO } from '../lib/format';
import {
  BackLink, DemoNote, EmptyState, ErrorState, LoadingState, Page, Panel, SectionHeader, SummaryBand, Tag,
} from '../components/ui';
import { tokens } from '../theme';

export function CustomersPage() {
  const navigate = useNavigate();
  const { businessType, toast } = useApp();
  const { data: customers, loading, error, reload } = useApi<any[]>('/customers', [businessType]);
  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '' });

  const filtered = useMemo(
    () => (customers ?? []).filter((c) => !query.trim() || c.name.toLowerCase().includes(query.toLowerCase()) || String(c.phone ?? '').includes(query)),
    [customers, query],
  );
  const credit = (customers ?? []).reduce((s, c) => s + Math.max(0, c.credit_due), 0);
  const owing = (customers ?? []).filter((c) => c.credit_due > 0);

  const save = async () => {
    if (!form.name.trim()) return;
    try {
      await api('/customers', { method: 'POST', body: form });
      setAddOpen(false);
      setForm({ name: '', phone: '', address: '' });
      reload();
      toast('Customer added.');
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    }
  };

  return (
    <Page
      title="Customers"
      eyebrow="Regulars and udharo"
      subtitle="Who buys from you, what they have spent, and what is still owed."
      actions={
        <>
          <DemoNote />
          <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setAddOpen(true)}>Add customer</Button>
        </>
      }
    >
      {loading && !customers && <LoadingState rows={6} />}
      {error && !customers && <ErrorState message={error} onRetry={reload} />}
      {customers && (
        <>
          <SummaryBand
            items={[
              { label: 'Customers', value: String(customers.length), note: 'With at least one bill' },
              { label: 'Credit outstanding', value: NPR(credit), note: credit ? `${owing.length} customers owe money` : 'Nothing owed' },
              { label: 'Spent in total', value: NPR(customers.reduce((s, c) => s + c.spent, 0)) },
            ]}
          />
          <Panel pad={0} sx={{ mt: 2.5 }}>
            <Box sx={{ p: 2 }}>
              <TextField
                size="small"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or phone"
                sx={{ width: { xs: '100%', sm: 300 } }}
                InputProps={{ startAdornment: <SearchOutlined sx={{ fontSize: 19, color: tokens.muted, mr: 1 }} /> }}
              />
            </Box>
            <Box sx={{ overflowX: 'auto' }}>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                <Box component="thead">
                  <Box component="tr">
                    {['Customer', 'Phone', 'Bills', 'Spent', 'Credit due', 'Last visit'].map((h, i) => (
                      <Box component="th" key={h} sx={{ textAlign: i > 1 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, px: 2.5, py: 1.25, borderBottom: `1px solid ${tokens.border}`, borderTop: `1px solid ${tokens.border}` }}>{h}</Box>
                    ))}
                  </Box>
                </Box>
                <Box component="tbody">
                  {filtered.map((c) => (
                    <Box component="tr" key={c.id} onClick={() => navigate(`/customers/${c.id}`)} sx={{ cursor: 'pointer', '&:hover': { backgroundColor: '#FCFAF6' }, '& td': { px: 2.5, py: 1.6, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}>
                      <Box component="td" sx={{ fontWeight: 500 }}>{c.name}</Box>
                      <Box component="td" sx={{ color: tokens.muted }}>{c.phone ?? '-'}</Box>
                      <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{c.bill_count}</Box>
                      <Box component="td" className="tnum" sx={{ textAlign: 'right' }}>{NPR(c.spent)}</Box>
                      <Box component="td" sx={{ textAlign: 'right' }}>
                        {c.credit_due > 0 ? <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600, color: tokens.warning }}>{NPR(c.credit_due)}</Typography> : <Tag label="Clear" tone="success" />}
                      </Box>
                      <Box component="td" sx={{ textAlign: 'right', color: tokens.muted }}>{c.last_visit ? dateLabel(c.last_visit) : '-'}</Box>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
            {!filtered.length && <EmptyState title={query ? 'No customer matches' : 'No customers yet'} body={query ? 'Try another spelling or the phone number.' : 'Add a customer when they ask for credit, or to keep a bill in their name.'} action={{ label: 'Add customer', onClick: () => setAddOpen(true) }} />}
          </Panel>
        </>
      )}

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Add customer</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          <TextField fullWidth label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} sx={{ mt: 2 }} placeholder="98XXXXXXXX" />
          <TextField fullWidth label="Address (optional)" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} sx={{ mt: 2 }} />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save}>Add customer</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

export function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast, businessType } = useApp();
  const { data: customer, loading, error, reload } = useApi<any>(id ? `/customers/${id}` : null, [id, businessType]);
  const [collectOpen, setCollectOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('cash');
  const [busy, setBusy] = useState(false);

  const collect = async () => {
    setBusy(true);
    try {
      await api(`/customers/${id}/payments`, { method: 'POST', body: { amount: Number(amount || 0), mode } });
      toast(`${NPR(Number(amount || 0))} received from ${customer.name}.`);
      setCollectOpen(false);
      setAmount('');
      reload();
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      eyebrow={<BackLink label="All customers" onClick={() => navigate('/customers')} />}
      title={customer?.name ?? 'Customer'}
      subtitle={customer ? `${customer.phone ?? 'No phone'} · customer since ${dateLabel(customer.created_at)}` : undefined}
      actions={
        customer ? (
          <>
            <Button variant="outlined" startIcon={<PhoneOutlined />} href={customer.phone ? `tel:${customer.phone}` : undefined}>Call</Button>
            <Button variant="outlined" startIcon={<ReceiptLongOutlined />} onClick={() => navigate(`/bill/new?customerId=${customer.id}`)}>New bill</Button>
            <Button variant="contained" startIcon={<PaymentsOutlined />} onClick={() => { setAmount(String(Math.max(0, customer.credit_due))); setCollectOpen(true); }} disabled={customer.credit_due <= 0}>
              Collect payment
            </Button>
          </>
        ) : undefined
      }
    >
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {customer && (
        <>
          <SummaryBand
            items={[
              { label: 'Total spent', value: NPR(customer.spent), note: `${customer.bill_count} bills` },
              { label: 'Credit due', value: NPR(Math.max(0, customer.credit_due)), note: customer.credit_due > 0 ? 'Collect from this customer' : 'Nothing owed' },
              { label: 'Last visit', value: customer.last_visit ? dateLabel(customer.last_visit) : '-', note: customer.last_visit ? timeLabel(customer.last_visit) : 'No bills yet' },
            ]}
          />
          {customer.credit_due > 0 && (
            <Box sx={{ mt: 2, p: 2, border: `1px solid ${tokens.marigold}`, backgroundColor: tokens.marigoldTint, borderRadius: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography sx={{ fontSize: 14, color: tokens.marigoldDark }}>
                {customer.name} has {NPR(customer.credit_due)} on credit{customer.oldest_credit ? `, oldest bill from ${dateLabel(customer.oldest_credit)}` : ''}.
              </Typography>
              <Button size="small" variant="contained" onClick={() => { setAmount(String(customer.credit_due)); setCollectOpen(true); }}>Collect payment</Button>
            </Box>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.5fr 1fr' }, gap: 2.5, mt: 2.5, alignItems: 'start' }}>
            <Panel pad={0}>
              <Box sx={{ p: 3, pb: 1.5 }}><SectionHeader title="Bills" /></Box>
              {customer.bills.map((b: any) => (
                <Box key={b.id} onClick={() => navigate(`/bills/${b.id}`)} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, px: 3, py: 1.6, borderTop: `1px solid ${tokens.border}`, cursor: 'pointer', '&:hover': { backgroundColor: '#FCFAF6' } }}>
                  <Box>
                    <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{b.bill_no}</Typography>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>{dateLabel(b.created_at)}, {timeLabel(b.created_at)} · {b.items?.length ?? ''} {b.payment === 'credit' ? 'credit' : 'paid'}</Typography>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600 }}>{NPR(b.total)}</Typography>
                    <Tag label={b.payment === 'credit' ? (b.status === 'refunded' ? 'Returned' : 'Credit') : 'Paid'} tone={b.payment === 'credit' ? 'warning' : 'success'} />
                  </Box>
                </Box>
              ))}
              {!customer.bills.length && <EmptyState compact title="No bills yet" body="Make a bill in this customer’s name." action={{ label: 'New bill', onClick: () => navigate(`/bill/new?customerId=${customer.id}`) }} />}
            </Panel>
            <Panel>
              <SectionHeader title="Payments received" note="Credit payments are added here." />
              {(customer.payments ?? []).map((p: any) => (
                <Box key={p.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 1.25, borderBottom: `1px solid ${tokens.border}` }}>
                  <Box>
                    <Typography sx={{ fontSize: 14 }}>{p.mode === 'qr' ? 'QR payment' : p.mode === 'bank' ? 'Bank transfer' : 'Cash'}</Typography>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>{dateLabel(p.created_at)}</Typography>
                  </Box>
                  <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 600, color: tokens.success }}>+ {NPR(p.amount)}</Typography>
                </Box>
              ))}
              {!customer.payments?.length && <Typography sx={{ fontSize: 14, color: tokens.muted }}>No payments recorded.</Typography>}
              <Box sx={{ mt: 2, pt: 2, borderTop: `1px solid ${tokens.border}` }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                  Credit is calculated from unpaid bills minus payments received. No interest is added.
                </Typography>
              </Box>
            </Panel>
          </Box>
        </>
      )}

      <Dialog open={collectOpen} onClose={() => setCollectOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Collect payment</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>{customer?.name} owes {NPR(customer?.credit_due ?? 0)}.</Typography>
          <TextField fullWidth label="Amount received" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} autoFocus InputProps={{ startAdornment: <Box sx={{ color: tokens.muted, mr: 0.75 }}>Rs</Box> }} />
          <TextField fullWidth label="Received by" value={mode} onChange={(e) => setMode(e.target.value)} select sx={{ mt: 2 }}>
            <MenuItem value="cash">Cash</MenuItem>
            <MenuItem value="qr">QR payment</MenuItem>
            <MenuItem value="bank">Bank transfer</MenuItem>
          </TextField>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1.5 }}>This does not create a new bill. It only reduces the credit balance.</Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setCollectOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={collect} disabled={busy || Number(amount || 0) <= 0}>{busy ? 'Saving…' : 'Record payment'}</Button>
        </DialogActions>
      </Dialog>
      <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>Records shown for {dateLabel(todayISO())}.</Typography>
    </Page>
  );
}
