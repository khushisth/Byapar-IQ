import React, { useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography, ToggleButton, ToggleButtonGroup } from '@mui/material';
import EditOutlined from '@mui/icons-material/EditOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR, dateLabel, number, timeLabel, todayISO, shiftISO } from '../lib/format';
import { LineChart } from '../components/Charts';
import { BackLink, EmptyState, ErrorState, LoadingState, Page, Panel, SectionHeader, SummaryBand, Tag, EstimateTag, SmartButtonRow } from '../components/ui';
import { tokens } from '../theme';

export function ItemDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { meta, businessType, toast } = useApp();
  const { data: item, loading, error, reload } = useApi<any>(id ? `/products/${id}` : null, [id, businessType]);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [mode, setMode] = useState<'add' | 'set'>('add');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');

  const salesMap = new Map((item?.sales ?? []).map((s: any) => [s.date, s.qty]));
  const series = Array.from({ length: 30 }).map((_, i) => {
    const date = shiftISO(-(29 - i));
    return { label: dateLabel(date).replace(/ \d{4}$/, ''), value: Number(salesMap.get(date) ?? 0) };
  });
  const sold30 = (item?.sales ?? []).reduce((s: number, r: any) => s + r.qty, 0);
  const cover = sold30 > 0 ? item.stock / (sold30 / 30) : null;

  const doAdjust = async () => {
    try {
      await api(`/products/${id}/adjust`, { method: 'POST', body: { mode, qty: Number(qty || 0), reason: reason || 'Manual adjustment' } });
      toast('Stock updated.');
      setAdjustOpen(false);
      setQty('');
      setReason('');
      reload();
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    }
  };

  return (
    <Page
      eyebrow={<BackLink label={`All ${meta.itemsWord.toLowerCase()}`} onClick={() => navigate('/items')} />}
      title={item?.name ?? meta.itemWord}
      subtitle={item ? `${item.category_name ?? 'No group'} ${item.variant ? `· ${item.variant}` : ''} · ${item.unit}` : undefined}
      actions={
        item ? (
          <>
            <Button variant="outlined" startIcon={<TuneOutlined />} onClick={() => setAdjustOpen(true)}>Adjust stock</Button>
            <Button variant="outlined" startIcon={<LocalShippingOutlined />} onClick={() => navigate('/purchases/new')}>New purchase</Button>
            <Button variant="contained" startIcon={<EditOutlined />} onClick={() => navigate(`/items/${id}/edit`)}>Edit {meta.itemWord}</Button>
          </>
        ) : undefined
      }
    >
      {loading && <LoadingState rows={6} />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {item && (
        <>
          <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
            {item.stock <= 0 ? <Tag label="Out of stock" tone="danger" icon={<WarningAmberOutlined sx={{ fontSize: 15 }} />} />
              : item.low ? <Tag label="Low stock" tone="warning" icon={<WarningAmberOutlined sx={{ fontSize: 15 }} />} />
                : <Tag label="In stock" tone="success" />}
            {item.expiry && <Tag label={`Expires ${dateLabel(item.expiry)}`} outlined />}
            {item.barcode && <Tag label={`Barcode ${item.barcode}`} outlined />}
          </Box>

          <SmartButtonRow items={[
            { label: 'BILLS WITH THIS ITEM', value: number(item.bills?.length ?? 0), note: 'View sales records', onClick: () => navigate('/bills') },
            { label: 'STOCK MOVEMENTS', value: number(item.moves?.length ?? 0), note: 'Purchases and adjustments', onClick: () => navigate('/purchases') },
            { label: 'UNITS SOLD · 30 DAYS', value: number(sold30), note: 'Recent sales activity', onClick: () => navigate('/insights') },
            { label: 'STOCK VALUE', value: NPR(item.stock * item.cost), note: 'Current inventory value', onClick: () => navigate('/items') },
          ]} />
          <SummaryBand
            items={[
              { label: 'Selling price', value: NPR(item.price), note: `per ${item.unit}` },
              { label: 'Cost', value: NPR(item.cost), note: item.price ? `${Math.round(((item.price - item.cost) / item.price) * 100)}% margin` : 'Add a cost to see margin' },
              { label: 'In stock', value: `${number(item.stock)} ${item.unit}`, note: `Reorder at ${number(item.low_stock)}` },
              { label: 'Sold, 30 days', value: number(sold30), note: cover === null ? 'No recent sales' : `${number(cover, 0)} days of cover` },
            ]}
          />

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.5fr 1fr' }, gap: 2.5, mt: 2.5, alignItems: 'start' }}>
            <Panel>
              <SectionHeader title="Daily sales, last 30 days" note={`${number(sold30)} ${item.unit} sold`} action={<Typography sx={{ fontSize: 14, color: tokens.muted }}><EstimateTag /></Typography>} />
              <LineChart data={series} height={220} format={(v) => `${number(v)} ${item.unit}`} emptyLabel="No sales recorded in the last 30 days." />
              <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1 }}>
                Each point is quantity sold that day, counted from your bills - not money.
              </Typography>
            </Panel>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Panel>
                <SectionHeader title="Details" />
                {item.image && (
                  <Box component="img" src={item.image} alt={item.name} sx={{ width: '100%', maxHeight: 160, objectFit: 'contain', borderRadius: 1, border: `1px solid ${tokens.border}`, mb: 2, backgroundColor: tokens.paper }} />
                )}
                {[
                  ['Group', item.category_name ?? '-'],
                  ['Unit', item.unit],
                  ['Variant', item.variant || '-'],
                  ['Expiry', item.expiry ? dateLabel(item.expiry) : '-'],
                  ['Barcode', item.barcode || '-'],
                  ['Stock value', NPR(item.stock * item.cost)],
                ].map(([label, value]) => (
                  <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.9, borderBottom: `1px solid ${tokens.border}` }}>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>{label}</Typography>
                    <Typography sx={{ fontSize: 14, fontWeight: 500, textAlign: 'right' }}>{value}</Typography>
                  </Box>
                ))}
              </Panel>

              <Panel pad={0}>
                <Box sx={{ p: 2.5, pb: 1.5 }}><SectionHeader title="Stock history" note="Purchases, counts and corrections." /></Box>
                <Box sx={{ maxHeight: 260, overflowY: 'auto' }}>
                  {(item.moves ?? []).map((move: any, i: number) => (
                    <Box key={move.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, px: 2.5, py: 1.25, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}>
                      <Box>
                        <Typography sx={{ fontSize: 14, textTransform: 'capitalize' }}>{move.type}</Typography>
                        <Typography sx={{ fontSize: 14, color: tokens.muted }}>{dateLabel(move.created_at)} · {move.note ?? '-'}</Typography>
                      </Box>
                      <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 600, color: move.qty < 0 ? tokens.danger : tokens.success }}>
                        {move.qty > 0 ? '+' : ''}{number(move.qty)}
                      </Typography>
                    </Box>
                  ))}
                  {!item.moves?.length && <EmptyState compact title="No stock changes yet" body="Purchases and adjustments will appear here." />}
                </Box>
              </Panel>
            </Box>
          </Box>

          <Panel pad={0} sx={{ mt: 2.5 }}>
            <Box sx={{ p: 2.5, pb: 1.5 }}><SectionHeader title="Recent bills with this item" action={<Button size="small" onClick={() => navigate('/bills')}>All bills</Button>} /></Box>
            {item.bills?.length ? (
              <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                  <Box component="tbody">
                    {item.bills.map((b: any) => (
                      <Box component="tr" key={b.id} onClick={() => navigate(`/bills/${b.id}`)} sx={{ cursor: 'pointer', '&:hover': { backgroundColor: '#FCFAF6' }, '& td': { px: 2.5, py: 1.5, borderTop: `1px solid ${tokens.border}`, fontSize: 15 } }}>
                        <Box component="td" sx={{ fontWeight: 500 }}>{b.bill_no}</Box>
                        <Box component="td" sx={{ color: tokens.muted }}>{dateLabel(b.created_at)}, {timeLabel(b.created_at)}</Box>
                        <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{b.qty} × {NPR(b.price)}</Box>
                        <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 600 }}>{NPR(b.total)}</Box>
                      </Box>
                    ))}
                  </Box>
                </Box>
              </Box>
            ) : (
              <EmptyState compact title="Not sold yet" body="Once this item is on a bill, it will show here." action={{ label: 'New Bill', onClick: () => navigate('/bill/new') }} />
            )}
          </Panel>
        </>
      )}

      <Dialog open={adjustOpen} onClose={() => setAdjustOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Adjust stock</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>{item?.name} · currently {number(item?.stock)} {item?.unit}</Typography>
          <ToggleButtonGroup exclusive fullWidth value={mode} onChange={(_, v) => v && setMode(v)} sx={{ mb: 2, '& .MuiToggleButton-root': { minHeight: 44, borderColor: tokens.borderStrong } }}>
            <ToggleButton value="add">Add or remove</ToggleButton>
            <ToggleButton value="set">Set exact count</ToggleButton>
          </ToggleButtonGroup>
          <TextField fullWidth label={mode === 'set' ? 'New count' : 'Quantity (+ or −)'} value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9.-]/g, ''))} autoFocus inputProps={{ inputMode: 'decimal' }} />
          <TextField fullWidth label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} sx={{ mt: 2 }} placeholder="Damaged, count, sample…" />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setAdjustOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={doAdjust} disabled={!qty}>Update</Button>
        </DialogActions>
      </Dialog>
      <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>Last checked {dateLabel(todayISO())}. Stock numbers are demo records.</Typography>
    </Page>
  );
}
