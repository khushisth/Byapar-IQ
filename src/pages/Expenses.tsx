import React, { useMemo, useState } from 'react';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, TextField, Typography } from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR, dateLabel, todayISO } from '../lib/format';
import {
  ConfirmDialog, DemoNote, EmptyState, ErrorState, LoadingState, Page, Panel, SectionHeader, SummaryBand, Tag,
} from '../components/ui';
import { PhotoField } from '../components/PhotoField';
import { tokens } from '../theme';

const CATEGORIES = ['Rent', 'Staff salary', 'Electricity', 'Internet', 'Transport', 'Packaging', 'Marketing', 'Maintenance', 'Tools', 'Tea & snacks', 'Misc'];

export function ExpensesPage() {
  const navigate = useNavigate();
  const { businessType, toast } = useApp();
  const [preset, setPreset] = useState<'month' | 'all'>('month');
  const query = useMemo(() => {
    if (preset === 'all') return '/expenses';
    return `/expenses?from=${todayISO().slice(0, 7)}-01&to=${todayISO()}`;
  }, [preset]);
  const { data, loading, error, reload } = useApi<any>(query, [query, businessType]);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [form, setForm] = useState({ amount: '', category: 'Rent', date: todayISO(), note: '', payment: 'cash', photo: '' });
  const [busy, setBusy] = useState(false);

  const expenses = data?.expenses ?? [];
  const total = expenses.reduce((s: number, e: any) => s + e.amount, 0);
  const biggest = [...(data?.byCategory ?? [])].sort((a: any, b: any) => b.amount - a.amount)[0];

  const save = async () => {
    setBusy(true);
    try {
      await api('/expenses', { method: 'POST', body: { ...form, amount: Number(form.amount), photo: form.photo || null, date: `${form.date}T12:00` } });
      toast('Expense recorded.');
      setAddOpen(false);
      setForm({ amount: '', category: 'Rent', date: todayISO(), note: '', payment: 'cash', photo: '' });
      reload();
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      title="Expenses"
      eyebrow="Money leaving the shop"
      subtitle="Rent, salary, electricity, transport. Keep them here so profit is honest."
      actions={
        <>
          <DemoNote />
          <Button variant="outlined" startIcon={<ReceiptLongOutlined />} onClick={() => navigate('/reports')}>See in reports</Button>
          <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setAddOpen(true)}>Add expense</Button>
        </>
      }
    >
      <Box sx={{ display: 'flex', gap: 0.75, mb: 2 }}>
        {[{ id: 'month', label: 'This month' }, { id: 'all', label: 'All recorded' }].map((p) => (
          <Chip key={p.id} label={p.label} onClick={() => setPreset(p.id as any)} variant={preset === p.id ? 'filled' : 'outlined'} sx={{ backgroundColor: preset === p.id ? tokens.greenTint : '#fff', color: preset === p.id ? tokens.green : tokens.ink, fontWeight: preset === p.id ? 600 : 500, borderColor: preset === p.id ? tokens.green : tokens.borderStrong }} />
        ))}
      </Box>

      <SummaryBand
        items={[
          { label: preset === 'month' ? 'This month' : 'All recorded', value: NPR(total), note: `${expenses.length} entries` },
          { label: 'Largest group', value: biggest?.category ?? '-', note: biggest ? NPR(biggest.amount) : 'Nothing yet' },
          { label: 'Today', value: NPR(expenses.filter((e: any) => e.created_at.slice(0, 10) === todayISO()).reduce((s: number, e: any) => s + e.amount, 0)), note: 'Recorded today' },
        ]}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.6fr 1fr' }, gap: 2.5, mt: 2.5, alignItems: 'start' }}>
        <Panel pad={0}>
          <Box sx={{ p: 3, pb: 1.5 }}><SectionHeader title="Expense list" note="Tap a row for the receipt, or delete a wrong entry." /></Box>
          {loading && !data && <LoadingState rows={5} />}
          {error && !data && <ErrorState message={error} onRetry={reload} />}
          {expenses.map((e: any, i: number) => (
            <Box key={e.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 3, py: 1.6, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{e.category}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                  {dateLabel(e.created_at)} · {e.note || 'No note'} {e.photo ? '· receipt photo' : ''}
                </Typography>
              </Box>
              {e.photo && (
                <Box component="img" src={e.photo} alt="Receipt" sx={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 1, border: `1px solid ${tokens.border}` }} />
              )}
              <Tag label={e.payment === 'bank' ? 'Bank' : 'Cash'} outlined />
              <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600, minWidth: 92, textAlign: 'right' }}>{NPR(e.amount)}</Typography>
              <IconButton size="small" aria-label={`Delete ${e.category} expense`} onClick={() => setDeleteTarget(e)}><DeleteOutlineOutlined fontSize="small" /></IconButton>
            </Box>
          ))}
          {data && expenses.length === 0 && (
            <EmptyState
              title="No expenses recorded here"
              body="Add rent, salary and bills as they happen. Profit in Reports will be more accurate."
              action={{ label: 'Add expense', onClick: () => setAddOpen(true) }}
            />
          )}
        </Panel>

        <Panel>
          <SectionHeader title="By group" note={preset === 'month' ? 'This month' : 'All time'} />
          {(data?.byCategory ?? []).map((c: any) => (
            <Box key={c.category} sx={{ mb: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                <Typography sx={{ fontSize: 14 }}>{c.category}</Typography>
                <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 600 }}>{NPR(c.amount)}</Typography>
              </Box>
              <Box sx={{ height: 5, borderRadius: 3, backgroundColor: tokens.paper }}>
                <Box sx={{ height: 5, borderRadius: 3, backgroundColor: tokens.green, width: `${Math.min(100, (c.amount / Math.max(1, biggest?.amount ?? 1)) * 100)}%` }} />
              </Box>
            </Box>
          ))}
          {!data?.byCategory?.length && <Typography sx={{ fontSize: 14, color: tokens.muted }}>Nothing recorded in this period.</Typography>}
        </Panel>
      </Box>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Add expense</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField label="Amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.]/g, '') })} autoFocus InputProps={{ startAdornment: <Box sx={{ color: tokens.muted, mr: 0.75 }}>Rs</Box> }} />
            <TextField label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} InputLabelProps={{ shrink: true }} />
            <TextField label="Group" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} select>
              {CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
            <TextField label="Paid by" value={form.payment} onChange={(e) => setForm({ ...form, payment: e.target.value })} select>
              <MenuItem value="cash">Cash</MenuItem>
              <MenuItem value="bank">Bank</MenuItem>
            </TextField>
          </Box>
          <TextField fullWidth label="Note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} sx={{ mt: 2 }} placeholder="NEA bill for Kartik, tempo fare…" />
          <Box sx={{ mt: 2 }}>
            <PhotoField value={form.photo} onChange={(v) => setForm({ ...form, photo: v ?? '' })} hint="Snap the receipt so you can find it later." />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={busy || !form.amount}>{busy ? 'Saving…' : 'Save expense'}</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this expense?"
        body={`${deleteTarget?.category} · ${NPR(deleteTarget?.amount ?? 0)} will be removed from your records and reports.`}
        confirmLabel="Delete expense"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await api(`/expenses/${deleteTarget.id}`, { method: 'DELETE' });
          setDeleteTarget(null);
          reload();
          toast('Expense deleted.');
        }}
      />
    </Page>
  );
}
