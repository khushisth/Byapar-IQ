import React, { useMemo, useState } from 'react';
import { Box, Button, Chip, TextField, Typography, useMediaQuery } from '@mui/material';
import PrintOutlined from '@mui/icons-material/PrintOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { csvDownload, useApi } from '../lib/api';
import { NPR, dateLabel, number, todayISO } from '../lib/format';
import { LineChart } from '../components/Charts';
import { DemoNote, EmptyState, ErrorState, LoadingState, Page, PageTabs, Panel, SectionHeader, SummaryBand, Tag, EstimateTag } from '../components/ui';
import { BrandMark } from '../components/Brand';
import { tokens } from '../theme';

const monthStart = () => `${todayISO().slice(0, 7)}-01`;
const lastMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  const to = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from, to };
};
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const TABS = [
  { value: 'sales', label: 'Sales' },
  { value: 'purchases', label: 'Purchases' },
  { value: 'stock', label: 'Stock' },
  { value: 'expenses', label: 'Expenses' },
  { value: 'pl', label: 'Profit & loss' },
];

export function ReportsPage() {
  const navigate = useNavigate();
  const { settings, businessType } = useApp();
  const isMobile = useMediaQuery('(max-width:899px)');
  const [tab, setTab] = useState('sales');
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(todayISO());
  const [preset, setPreset] = useState('month');
  const { data, loading, error, reload } = useApi<any>(`/reports?from=${from}&to=${to}`, [from, to, businessType]);
  const { data: products } = useApi<any[]>('/products', [businessType]);

  const applyPreset = (id: string) => {
    setPreset(id);
    if (id === 'month') { setFrom(monthStart()); setTo(todayISO()); }
    if (id === 'last') { const r = lastMonth(); setFrom(r.from); setTo(r.to); }
    if (id === '30') { setFrom(daysAgo(29)); setTo(todayISO()); }
    if (id === '90') { setFrom(daysAgo(89)); setTo(todayISO()); }
  };

  const salesSeries = (data?.sales ?? []).map((s: any) => ({ label: dateLabel(s.date).replace(/ \d{4}$/, ''), value: s.revenue }));

  const exportRows = useMemo(() => {
    if (!data) return [];
    const header: (string | number)[][] = [[`${settings?.business_name} - ${tab} report`, `${from} to ${to}`], []];
    if (tab === 'sales') {
      header.push(['Date', 'Bills', 'Revenue', 'VAT']);
      data.sales.forEach((s: any) => header.push([s.date, s.bills, s.revenue, s.vat]));
      header.push([], ['Total', data.summary.bills, data.summary.revenue, data.summary.vatCollected]);
    }
    if (tab === 'purchases') {
      header.push(['Date', 'Order', 'Total', 'Paid', 'Status']);
      data.purchases.forEach((p: any) => header.push([p.date, p.ref, p.total, p.paid, p.status]));
      header.push([], ['Total', '', data.summary.purchases]);
    }
    if (tab === 'stock') {
      header.push(['Item', 'Group', 'Stock', 'Unit', 'Cost', 'Value at cost']);
      (products ?? []).forEach((p: any) => header.push([p.name, p.category_name ?? '', p.stock, p.unit, p.cost, p.stock * p.cost]));
      header.push([], ['Stock value', '', '', '', '', data.summary.stockValue]);
    }
    if (tab === 'expenses') {
      header.push(['Group', 'Amount']);
      data.expenses.forEach((e: any) => header.push([e.category, e.amount]));
      header.push([], ['Total', data.summary.expenses]);
    }
    if (tab === 'pl') {
      header.push(['Line', 'Amount']);
      header.push(['Sales', data.summary.revenue]);
      header.push(['Cost of items sold', -data.summary.cogs]);
      header.push(['Gross profit', data.summary.grossProfit]);
      header.push(['Expenses', -data.summary.expenses]);
      header.push(['Net profit', data.summary.netProfit]);
    }
    return header;
  }, [data, tab, from, to, products, settings]);

  return (
    <Page
      title="Reports"
      eyebrow="Your records, added up"
      subtitle="Pick a period, check the numbers, then print or export for your accountant."
      actions={
        <>
          <Button variant="outlined" startIcon={<DownloadOutlined />} onClick={() => csvDownload(`byapariq-${tab}-${from}-to-${to}.csv`, exportRows)} disabled={!data}>Export for Excel</Button>
          <Button variant="outlined" startIcon={<PrintOutlined />} onClick={() => window.print()}>Print or PDF</Button>
        </>
      }
    >
      <Panel pad={2} sx={{ mb: 2.5 }} className="no-print">
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          {[
            { id: 'month', label: 'This month' },
            { id: 'last', label: 'Last month' },
            { id: '30', label: 'Last 30 days' },
            { id: '90', label: 'Last 90 days' },
          ].map((p) => (
            <Chip key={p.id} label={p.label} onClick={() => applyPreset(p.id)} variant={preset === p.id ? 'filled' : 'outlined'} sx={{ backgroundColor: preset === p.id ? tokens.greenTint : '#fff', color: preset === p.id ? tokens.green : tokens.ink, fontWeight: preset === p.id ? 600 : 500, borderColor: preset === p.id ? tokens.green : tokens.borderStrong }} />
          ))}
          <Box sx={{ flex: 1 }} />
          <TextField size="small" type="date" label="From" value={from} onChange={(e) => { setFrom(e.target.value); setPreset('custom'); }} InputLabelProps={{ shrink: true }} sx={{ width: 160 }} />
          <TextField size="small" type="date" label="To" value={to} onChange={(e) => { setTo(e.target.value); setPreset('custom'); }} InputLabelProps={{ shrink: true }} sx={{ width: 160 }} />
        </Box>
      </Panel>

      <PageTabs value={tab} onChange={setTab} tabs={TABS} />

      {loading && !data && <LoadingState rows={7} />}
      {error && !data && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <Box className="print-area">
          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 1.5, mb: 2 }}>
            <BrandMark size={26} />
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>
              {settings?.business_name} · {TABS.find((t) => t.value === tab)?.label} · {dateLabel(from)} to {dateLabel(to)}
            </Typography>
          </Box>

          {tab === 'sales' && (
            <>
              <SummaryBand
                items={[
                  { label: 'Sales', value: NPR(data.summary.revenue), note: `${data.summary.bills} bills` },
                  { label: 'Average bill', value: NPR(data.summary.bills ? data.summary.revenue / data.summary.bills : 0) },
                  { label: 'Gross profit', value: NPR(data.summary.grossProfit), note: 'Sales minus cost of items' },
                  { label: 'VAT collected', value: NPR(data.summary.vatCollected) },
                ]}
              />
              <Panel sx={{ mt: 2.5 }}>
                <SectionHeader title="Sales by day" note="Only days with sales are listed." />
                {salesSeries.length ? <LineChart data={salesSeries} height={240} format={(v) => `Rs ${new Intl.NumberFormat('en-IN').format(Math.round(v))}`} /> : <EmptyState title="No sales in this period" body="Pick a wider date range or check that bills were saved." />}
              </Panel>
              <Panel pad={0} sx={{ mt: 2.5 }}>
                <Box sx={{ overflowX: 'auto' }}>
                  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                    <Box component="thead">
                      <Box component="tr">
                        {['Date', 'Bills', 'Revenue', 'VAT', 'Average bill'].map((h, i) => (
                          <Box component="th" key={h} sx={{ textAlign: i > 0 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, px: 3, py: 1.25, borderBottom: `1px solid ${tokens.border}` }}>{h}</Box>
                        ))}
                      </Box>
                    </Box>
                    <Box component="tbody">
                      {data.sales.slice().reverse().map((s: any) => (
                        <Box component="tr" key={s.date} sx={{ '& td': { px: 3, py: 1.35, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}>
                          <Box component="td">{dateLabel(s.date)}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{s.bills}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 600 }}>{NPR(s.revenue)}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{NPR(s.vat)}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{NPR(s.bills ? s.revenue / s.bills : 0)}</Box>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                </Box>
              </Panel>
            </>
          )}

          {tab === 'purchases' && (
            <>
              <SummaryBand
                items={[
                  { label: 'Purchases', value: NPR(data.summary.purchases), note: `${data.purchases.length} orders` },
                  { label: 'Paid', value: NPR(data.purchases.reduce((s: number, p: any) => s + p.paid, 0)) },
                  { label: 'Balance', value: NPR(Math.max(0, data.summary.purchases - data.purchases.reduce((s: number, p: any) => s + p.paid, 0))) },
                ]}
              />
              <Panel pad={0} sx={{ mt: 2.5 }}>
                {data.purchases.length ? (
                  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                    <Box component="thead">
                      <Box component="tr">
                        {['Order', 'Date', 'Total', 'Paid', 'Status'].map((h, i) => (
                          <Box component="th" key={h} sx={{ textAlign: i > 1 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, px: 3, py: 1.25, borderBottom: `1px solid ${tokens.border}` }}>{h}</Box>
                        ))}
                      </Box>
                    </Box>
                    <Box component="tbody">
                      {data.purchases.map((p: any) => (
                        <Box component="tr" key={p.ref} sx={{ '& td': { px: 3, py: 1.5, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}>
                          <Box component="td" sx={{ fontWeight: 600 }}>{p.ref}</Box>
                          <Box component="td" sx={{ color: tokens.muted }}>{dateLabel(p.date)}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right' }}>{NPR(p.total)}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{NPR(p.paid)}</Box>
                          <Box component="td" sx={{ textAlign: 'right' }}><Tag label={p.status === 'partial' ? 'Part paid' : 'Received'} tone={p.status === 'partial' ? 'warning' : 'success'} /></Box>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                ) : <EmptyState title="No purchases in this period" body="Record stock deliveries under Purchases to see them here." action={{ label: 'New purchase', onClick: () => navigate('/purchases/new') }} />}
              </Panel>
            </>
          )}

          {tab === 'stock' && (
            <>
              <SummaryBand
                items={[
                  { label: 'Stock value at cost', value: NPR(data.summary.stockValue), note: `${data.summary.items} items` },
                  { label: 'Low stock items', value: String(data.summary.lowStock), note: 'At or below reorder level' },
                  { label: 'Purchases in period', value: NPR(data.summary.purchases) },
                ]}
              />
              <Panel pad={0} sx={{ mt: 2.5 }}>
                <Box sx={{ p: 3, pb: 1.5 }}><SectionHeader title="Stock on hand" note="Current stock, not the period." /></Box>
                <Box sx={{ overflowX: 'auto' }}>
                  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                    <Box component="thead">
                      <Box component="tr">
                        {['Item', 'Group', 'Stock', 'Cost', 'Value'].map((h, i) => (
                          <Box component="th" key={h} sx={{ textAlign: i > 2 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, px: 3, py: 1.25, borderBottom: `1px solid ${tokens.border}` }}>{h}</Box>
                        ))}
                      </Box>
                    </Box>
                    <Box component="tbody">
                      {(products ?? []).map((p: any) => (
                        <Box component="tr" key={p.id} sx={{ '& td': { px: 3, py: 1.4, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}>
                          <Box component="td">{p.name} {p.low && <WarningAmberOutlined sx={{ fontSize: 15, color: tokens.warning, ml: 0.5, verticalAlign: 'middle' }} />}</Box>
                          <Box component="td" sx={{ color: tokens.muted }}>{p.category_name ?? '-'}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right' }}>{number(p.stock)} {p.unit}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{NPR(p.cost)}</Box>
                          <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 500 }}>{NPR(p.stock * p.cost)}</Box>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                </Box>
              </Panel>
            </>
          )}

          {tab === 'expenses' && (
            <>
              <SummaryBand
                items={[
                  { label: 'Expenses', value: NPR(data.summary.expenses), note: `${data.expenses.length} groups` },
                  { label: 'Net profit after expenses', value: NPR(data.summary.netProfit) },
                  { label: 'Sales', value: NPR(data.summary.revenue) },
                ]}
              />
              <Panel pad={0} sx={{ mt: 2.5 }}>
                {data.expenses.length ? data.expenses.map((e: any, i: number) => (
                  <Box key={e.category} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 3, py: 1.75, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}>
                    <Box sx={{ flex: 1 }}>
                      <Typography sx={{ fontSize: 15 }}>{e.category}</Typography>
                      <Box sx={{ height: 4, bgcolor: tokens.paper, borderRadius: 2, mt: 0.75, maxWidth: 280 }}>
                        <Box sx={{ height: 4, bgcolor: tokens.green, borderRadius: 2, width: `${(e.amount / Math.max(1, data.summary.expenses)) * 100}%` }} />
                      </Box>
                    </Box>
                    <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600 }}>{NPR(e.amount)}</Typography>
                  </Box>
                )) : <EmptyState title="No expenses in this period" body="Add rent, salary and bills to see a true profit." action={{ label: 'Add expense', onClick: () => navigate('/expenses') }} />}
              </Panel>
            </>
          )}

          {tab === 'pl' && (
            <>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Profit and loss, {dateLabel(from)} to {dateLabel(to)}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>{EstimateTag()} Based on recorded bills, costs and expenses.</Typography>
              </Box>
              <Panel pad={0}>
                {[
                  { label: 'Sales', value: data.summary.revenue, strong: false },
                  { label: 'Cost of items sold', value: -data.summary.cogs, strong: false },
                  { label: 'Gross profit', value: data.summary.grossProfit, strong: true },
                  { label: 'Expenses', value: -data.summary.expenses, strong: false },
                  { label: 'Net profit', value: data.summary.netProfit, strong: true },
                ].map((row, i) => (
                  <Box key={row.label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 3, py: row.strong ? 2.25 : 1.6, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}`, backgroundColor: row.label === 'Net profit' ? tokens.paper : 'transparent' }}>
                    <Typography sx={{ fontSize: row.strong ? 16 : 15, fontWeight: row.strong ? 600 : 400 }}>{row.label}</Typography>
                    <Typography className="tnum" sx={{ fontSize: row.strong ? 20 : 15, fontWeight: row.strong ? 700 : 500, color: row.value < 0 ? tokens.danger : tokens.ink }}>
                      {row.value < 0 ? `− ${NPR(Math.abs(row.value))}` : NPR(row.value)}
                    </Typography>
                  </Box>
                ))}
              </Panel>
              <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', mt: 2.5 }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Net margin {data.summary.revenue ? Math.round((data.summary.netProfit / data.summary.revenue) * 100) : 0}% of sales.</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Cost of items sold comes from the cost price on each item. Missing costs make profit look higher than it is.</Typography>
              </Box>
              <Box sx={{ mt: 3 }}>
                <Button variant="outlined" onClick={() => navigate('/insights?tab=suggestions')}>See suggestions from these numbers</Button>
              </Box>
            </>
          )}

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3, flexWrap: 'wrap', gap: 1 }}>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>{isMobile ? 'Printing works best from a computer.' : 'Printed reports carry your shop name and the date range.'}</Typography>
            <DemoNote />
          </Box>
        </Box>
      )}
    </Page>
  );
}
