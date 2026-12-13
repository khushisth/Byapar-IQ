import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Chip, Collapse, Slider, TextField, Typography,
} from '@mui/material';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import KeyboardArrowUpOutlined from '@mui/icons-material/KeyboardArrowUpOutlined';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR, dateLabel, number, shortDate } from '../lib/format';
import { ForecastChart, LineChart } from '../components/Charts';
import {
  BackLink, DemoNote, EmptyState, ErrorState, HowCalculated, LoadingState, Page, PageTabs, Panel, SectionHeader,
  SummaryBand, Tag, EstimateTag, InfoLine,
} from '../components/ui';
import { tokens } from '../theme';

const severityTone = (s: string): 'danger' | 'warning' | 'neutral' => (s === 'High' ? 'danger' : s === 'Medium' ? 'warning' : 'neutral');

export function InsightsPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'alerts';
  const { data: alerts } = useApi<any[]>('/insights/alerts');
  const { data: suggestions } = useApi<any[]>('/insights/suggestions');

  return (
    <Page
      title="Insights"
      eyebrow="Understand and plan"
      subtitle="What changed, what may happen next, and what you could do about it. All estimates, clearly marked."
      actions={<DemoNote />}
    >
      <PageTabs
        value={tab}
        onChange={(v) => setParams({ tab: v })}
        tabs={[
          { value: 'alerts', label: 'Alerts', badge: (alerts ?? []).filter((a) => a.status === 'New').length },
          { value: 'forecast', label: 'Forecast' },
          { value: 'whatif', label: 'What-if' },
          { value: 'suggestions', label: 'Suggestions', badge: (suggestions ?? []).filter((s) => s.status === 'open').length },
        ]}
      />
      {tab === 'alerts' && <AlertsTab />}
      {tab === 'forecast' && <ForecastTab />}
      {tab === 'whatif' && <WhatIfTab />}
      {tab === 'suggestions' && <SuggestionsTab />}
    </Page>
  );
}

/* ------------------------------- alerts ------------------------------- */

function AlertsTab() {
  const navigate = useNavigate();
  const { businessType } = useApp();
  const { data, loading, error, reload } = useApi<any[]>('/insights/alerts', [businessType]);
  const [filter, setFilter] = useState<'all' | 'New' | 'Reviewed' | 'Dismissed'>('all');
  const list = (data ?? []).filter((a) => filter === 'all' || a.status === filter);

  return (
    <>
      <Box sx={{ display: 'flex', gap: 0.75, mb: 2, flexWrap: 'wrap' }}>
        {[
          { id: 'all', label: 'All' },
          { id: 'New', label: 'New' },
          { id: 'Reviewed', label: 'Reviewed' },
          { id: 'Dismissed', label: 'Dismissed' },
        ].map((f) => (
          <Chip key={f.id} label={f.label} onClick={() => setFilter(f.id as any)} variant={filter === f.id ? 'filled' : 'outlined'} sx={{ backgroundColor: filter === f.id ? tokens.greenTint : '#fff', color: filter === f.id ? tokens.green : tokens.ink, fontWeight: filter === f.id ? 600 : 500, borderColor: filter === f.id ? tokens.green : tokens.borderStrong }} />
        ))}
        <Box sx={{ flex: 1 }} />
        <Typography sx={{ fontSize: 14, color: tokens.muted, alignSelf: 'center' }}>
          Alerts look at unusual changes, not mistakes.
        </Typography>
      </Box>

      {loading && !data && <LoadingState rows={4} />}
      {error && !data && <ErrorState message={error} onRetry={reload} />}
      {data && list.length === 0 && (
        <Panel>
          <EmptyState
            title={filter === 'all' ? 'Nothing unusual right now' : `No ${filter.toLowerCase()} alerts`}
            body="Sales, expenses and stock are moving within their usual range. Alerts appear here when something changes by more than expected."
            action={filter === 'all' ? { label: 'See the forecast', onClick: () => navigate('/insights?tab=forecast') } : { label: 'Show all alerts', onClick: () => setFilter('all') }}
          />
        </Panel>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {(data ? list : []).map((alert) => (
          <Panel
            key={alert.key}
            pad={2.5}
            sx={{ cursor: 'pointer', '&:hover': { borderColor: tokens.borderStrong, backgroundColor: '#FEFDFA' } }}
          >
            <Box onClick={() => navigate(`/insights/alerts/${encodeURIComponent(alert.key)}`)} sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
              <Box sx={{ color: alert.severity === 'High' ? tokens.danger : alert.severity === 'Medium' ? tokens.warning : tokens.muted, mt: '2px' }}>
                {alert.kind === 'stock' ? <WarningAmberOutlined /> : alert.severity === 'High' ? <ErrorOutlineOutlined /> : <InfoOutlined />}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 0.5 }}>
                  <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{alert.title}</Typography>
                  <Tag label={alert.status} tone={alert.status === 'New' ? 'warning' : alert.status === 'Reviewed' ? 'success' : 'neutral'} outlined />
                  {alert.severity === 'High' && <Tag label="Large change" tone="danger" />}
                </Box>
                <Typography sx={{ fontSize: 15, color: tokens.muted, lineHeight: 1.5 }}>{alert.sentence}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.disabled, mt: 0.75 }}>
                  {alert.kind === 'stock' ? 'Stock check' : alert.kind === 'expense' ? 'Expense check' : 'Sales check'} · {dateLabel(alert.date)}
                </Typography>
              </Box>
              <Button size="small" endIcon={<ArrowForwardOutlined />} sx={{ alignSelf: 'center', whiteSpace: 'nowrap' }}>See why</Button>
            </Box>
          </Panel>
        ))}
      </Box>
    </>
  );
}

export function AlertDetailPage() {
  const { key } = useParams();
  const navigate = useNavigate();
  const { toast, businessType } = useApp();
  const decoded = decodeURIComponent(key ?? '');
  const { data, loading, error, reload } = useApi<any[]>('/insights/alerts', [businessType]);
  const [busy, setBusy] = useState(false);
  const alert = (data ?? []).find((a) => a.key === decoded);
  const [explainOpen, setExplainOpen] = useState(false);

  const chartData = (alert?.series ?? []).map((s: any) => ({ label: shortDate(s.date), value: Number(s.value) }));
  const markIndex = (alert?.series ?? []).findIndex((s: any) => s.flagged);

  const setStatus = async (status: string) => {
    setBusy(true);
    try {
      await api(`/insights/alerts/${encodeURIComponent(decoded)}/status`, { method: 'POST', body: { status } });
      toast(status === 'Reviewed' ? 'Marked as reviewed.' : 'Alert dismissed. It will not show again.');
      await reload();
      navigate('/insights?tab=alerts');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      eyebrow={<BackLink label="All alerts" onClick={() => navigate('/insights?tab=alerts')} />}
      title={alert?.title ?? 'Alert'}
      subtitle={alert?.sentence}
      actions={alert ? <Tag label={alert.status} tone={alert.status === 'New' ? 'warning' : 'success'} /> : undefined}
    >
      {loading && !data && <LoadingState rows={5} />}
      {error && !data && <ErrorState message={error} onRetry={reload} />}
      {data && !alert && (
        <Panel><EmptyState title="This alert is no longer in the list" body="It may have been dismissed, or the data has moved on. Current alerts are on the Insights page." action={{ label: 'Back to alerts', onClick: () => navigate('/insights?tab=alerts') }} /></Panel>
      )}
      {alert && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.5fr 1fr' }, gap: 2.5, alignItems: 'start' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Panel>
              <SectionHeader
                title={alert.kind === 'stock' ? 'Stock pattern' : alert.kind === 'expense' ? 'Spending pattern' : 'Sales pattern'}
                note={alert.changePct ? `${alert.changePct > 0 ? '+' : ''}${alert.changePct}% against what is usual` : undefined}
                action={<EstimateTag />}
              />
              {chartData.length > 1 ? (
                <LineChart
                  data={chartData}
                  height={250}
                  format={(v) => (alert.kind === 'stock' ? `${number(v, 1)} sold` : NPR(v))}
                  markIndex={markIndex >= 0 ? markIndex : undefined}
                />
              ) : (
                <Box sx={{ py: 3 }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Not enough points to draw a chart. The entries below carry the evidence.</Typography>
                </Box>
              )}
              <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1 }}>
                {alert.kind === 'expense' ? 'Each point is one recorded expense in this group.' : 'Each point is a day. The marked point is the day that triggered the alert.'}
              </Typography>
            </Panel>

            <Panel>
              <SectionHeader
                title="Possible contributors"
                note="Things that moved in the same period. Related, not proven causes."
                action={<Tag label="Estimate" outlined />}
              />
              <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                {(alert.contributors ?? []).map((c: any, i: number) => (
                  <Box key={`${c.label}-${i}`} sx={{ py: 1.75, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 0.25 }}>{c.label}</Typography>
                    <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.5 }}>{c.evidence}</Typography>
                  </Box>
                ))}
                {!alert.contributors?.length && <Typography sx={{ fontSize: 14, color: tokens.muted }}>No related indicators stood out.</Typography>}
              </Box>
              <Box sx={{ mt: 1.5 }}>
                <HowCalculated
                  method={
                    alert.kind === 'sales'
                      ? 'Each day’s sales are compared with your own average and normal day-to-day movement over the past two months. A day is flagged when it is far enough from that pattern to be unlikely by chance.'
                      : alert.kind === 'expense'
                        ? 'Expenses in each group are added for the last 30 days and compared with the 30 days before. A rise of more than 35% (and more than Rs 1,200) is flagged.'
                        : 'Stock on hand is divided by the average daily sales of the last 30 days. Fewer than four days of cover is flagged.'
                  }
                  limits="A change can have a cause that is not in your records - a road closure, illness, a competitor’s offer, or a supplier delaying delivery. Treat contributors as a starting point for checking, not as an explanation."
                />
              </Box>
            </Panel>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Panel>
              <SectionHeader title="What to do with this" />
              <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.6, mb: 2 }}>
                If the change looks explainable, mark it reviewed. If it is noise, dismiss it. Either way the record stays in your bills.
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Button fullWidth variant="contained" startIcon={<CheckOutlined />} onClick={() => setStatus('Reviewed')} disabled={busy || alert.status === 'Reviewed'}>
                  Mark reviewed
                </Button>
                <Button fullWidth variant="outlined" onClick={() => setStatus('Dismissed')} disabled={busy || alert.status === 'Dismissed'}>
                  Dismiss
                </Button>
              </Box>
              <Box sx={{ mt: 2, pt: 2, borderTop: `1px solid ${tokens.border}` }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                  {alert.kind === 'stock' ? 'Reorder from Purchases and the alert will clear on its own.' : alert.kind === 'expense' ? 'Open Expenses to see the entries behind this.' : 'Open Analytics to see the wider trend.'}
                </Typography>
                <Button size="small" endIcon={<ArrowForwardOutlined />} sx={{ mt: 1, px: 0 }} onClick={() => navigate(alert.link ?? '/insights')}>
                  {alert.kind === 'stock' ? 'Open stock' : alert.kind === 'expense' ? 'Open expenses' : 'Open analytics'}
                </Button>
              </Box>
            </Panel>
            <Panel>
              <SectionHeader title="About this alert" />
              {[
                ['Type', alert.kind === 'stock' ? 'Stock check' : alert.kind === 'expense' ? 'Expense check' : 'Sales check'],
                ['Day', dateLabel(alert.date)],
                ['Change', alert.changePct ? `${alert.changePct > 0 ? '+' : ''}${alert.changePct}%` : '-'],
                ['Status', alert.status],
              ].map(([k, v]) => (
                <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${tokens.border}` }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>{k}</Typography>
                  <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{v}</Typography>
                </Box>
              ))}
              <Box sx={{ mt: 1.5 }}>
                <InfoLine>Alerts use your own records only. Nothing is sent anywhere.</InfoLine>
              </Box>
            </Panel>
          </Box>
        </Box>
      )}
    </Page>
  );
}

/* ------------------------------- forecast ------------------------------- */

function ForecastTab() {
  const { businessType, meta } = useApp();
  const [params, setParams] = useSearchParams();
  const { data: products } = useApi<any[]>('/products', [businessType]);
  const { data: categories } = useApi<any[]>('/categories', [businessType]);
  const [productId, setProductId] = useState<number | null>(params.get('productId') ? Number(params.get('productId')) : null);
  const [scope, setScope] = useState<'item' | 'group'>(params.get('categoryId') ? 'group' : 'item');
  const [categoryId, setCategoryId] = useState<number | null>(params.get('categoryId') ? Number(params.get('categoryId')) : null);
  const [horizon, setHorizon] = useState(14);

  useEffect(() => {
    if (!productId && products?.length) {
      const best = [...products].sort((a, b) => (b.sold30 ?? 0) - (a.sold30 ?? 0))[0];
      setProductId(best.id);
    }
  }, [products, productId]);

  useEffect(() => {
    if (scope !== 'group' || categoryId) return;
    if (products?.length) {
      const best = [...products].sort((a, b) => (b.sold30 ?? 0) - (a.sold30 ?? 0))[0];
      if (best?.categoryId) {
        setCategoryId(best.categoryId);
        return;
      }
    }
    if (categories?.length) setCategoryId(categories[0].id);
  }, [scope, categoryId, categories, products]);

  const query =
    scope === 'item'
      ? productId
        ? `/insights/forecast?productId=${productId}&days=${horizon}`
        : null
      : categoryId
        ? `/insights/forecast?categoryId=${categoryId}&days=${horizon}`
        : null;
  const { data, loading, error, reload } = useApi<any>(query, [query, businessType]);
  const product = (products ?? []).find((p) => p.id === productId);
  const category = (categories ?? []).find((c) => c.id === categoryId);
  const scopeName = scope === 'item' ? product?.name : category?.name;

  return (
    <>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0,1.2fr) minmax(0,1fr) auto' }, gap: 2, mb: 2.5, alignItems: 'start' }}>
        <Box>
          <Box sx={{ display: 'inline-flex', border: `1px solid ${tokens.border}`, borderRadius: 1, mb: 1.5, overflow: 'hidden' }}>
            {[{ id: 'item' as const, label: `One ${meta.itemWord}` }, { id: 'group' as const, label: `A whole group` }].map((s) => (
              <Box
                key={s.id}
                component="button"
                onClick={() => { setScope(s.id); if (s.id === 'group') setParams({ tab: 'forecast' }); }}
                sx={{ fontFamily: 'inherit', fontSize: 14, fontWeight: scope === s.id ? 600 : 500, px: 1.75, minHeight: 38, border: 'none', cursor: 'pointer', backgroundColor: scope === s.id ? tokens.greenTint : '#fff', color: scope === s.id ? tokens.green : tokens.muted }}
              >
                {s.label}
              </Box>
            ))}
          </Box>
          {scope === 'item' ? (
            <Autocomplete
              options={products ?? []}
              value={product ?? null}
              onChange={(_, v) => { setProductId(v?.id ?? null); if (v) setParams({ tab: 'forecast', productId: String(v.id) }); }}
              getOptionLabel={(o: any) => o.name}
              renderInput={(params) => <TextField {...params} label={`${meta.itemWord[0].toUpperCase()}${meta.itemWord.slice(1)}`} helperText={`Pick a ${meta.itemWord} to estimate its demand.`} />}
            />
          ) : (
            <Autocomplete
              options={categories ?? []}
              value={category ?? null}
              onChange={(_, v) => { setCategoryId(v?.id ?? null); if (v) setParams({ tab: 'forecast', categoryId: String(v.id) }); }}
              getOptionLabel={(o: any) => o.name}
              renderInput={(params) => <TextField {...params} label={meta.groupWord.replace(/s$/, '')} helperText={`Estimate demand for every ${meta.itemWord} in this group.`} />}
            />
          )}
        </Box>
        <Box>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 1.5 }}>How far ahead</Typography>
          <Box sx={{ display: 'flex', gap: 0.75 }}>
            {[7, 14, 30].map((d) => (
              <Chip key={d} label={`${d} days`} onClick={() => setHorizon(d)} variant={horizon === d ? 'filled' : 'outlined'} sx={{ backgroundColor: horizon === d ? tokens.greenTint : '#fff', color: horizon === d ? tokens.green : tokens.ink, fontWeight: horizon === d ? 600 : 500, borderColor: horizon === d ? tokens.green : tokens.borderStrong }} />
            ))}
          </Box>
        </Box>
      </Box>

      {!query && <Panel><EmptyState title={scope === 'item' ? 'Pick an item to forecast' : 'Pick a group to forecast'} body={`We use its own sales history to estimate the next ${horizon} days.`} /></Panel>}
      {loading && !data && <LoadingState label="Working out the forecast" />}
      {error && !data && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.65fr 1fr' }, gap: 2.5, alignItems: 'start' }}>
          <Panel>
            <SectionHeader
              title={`${scopeName ?? 'Estimate'} · next ${data.horizon} days`}
              note={`Based on ${data.basis.daysOfHistory} days of your own bills.`}
              action={<Tag label={`Accuracy: ${data.accuracy}`} tone={data.accuracy === 'Good' ? 'success' : data.accuracy === 'Fair' ? 'warning' : 'neutral'} />}
            />
            <ForecastChart data={data.series} height={300} unit={scope === 'item' ? product?.unit ?? 'units' : 'sold'} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.5, pt: 1.5, borderTop: `1px solid ${tokens.border}`, flexWrap: 'wrap', gap: 1 }}>
              <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                Sold line in green, estimate in marigold, pale band is the likely range.
              </Typography>
              <HowCalculated
                title="How is this calculated?"
                method={`We look at how many you sold on each weekday over the past eight weeks, adjust for the recent direction (a slow rise or fall), and carry that pattern into the next ${data.horizon} days. The pale band is built from how wrong the same method would have been in the last two weeks.`}
                limits="Festivals, exams, weather, new competitors and road work are not in the data. If you change prices or run an offer, the real numbers will move away from this band. Use it to decide how much to keep in stock, not as a target."
                extra={
                  <Box sx={{ mt: 2 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600, mb: 0.5 }}>Why this accuracy?</Typography>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                      Accuracy: {data.accuracy} - the method’s average error was about {data.mape}% when tested on the last two weeks. Good is under 20%, fair under 38%, low above that.
                    </Typography>
                  </Box>
                }
              />
            </Box>
          </Panel>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <SummaryBand
              items={[
                { label: 'Expected units', value: number(data.expectedUnits), note: `${number(data.dailyAverage, 1)} a day on average` },
                { label: 'Expected value', value: NPR(data.expectedValue), note: 'At the current price' },
              ]}
            />
            <Panel>
              <SectionHeader title="What the number means" />
              <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.6, mb: 1.5 }}>
                {scope === 'item' && product?.stock !== undefined ? (
                  <>You have <b style={{ color: tokens.ink }}>{number(product.stock)} {product.unit}</b> on hand. The estimate suggests selling about {number(data.expectedUnits)} in the next {data.horizon} days.</>
                ) : (
                  <>This is the total for the whole group. Compare it with the stock list and the low-stock tab when you decide what to reorder.</>
                )}
              </Typography>
              {scope === 'item' && product?.stock !== undefined && (
                <Box sx={{ p: 1.75, borderRadius: 1, backgroundColor: product.stock < data.expectedUnits ? tokens.marigoldTint : tokens.greenTint }}>
                  <Typography sx={{ fontSize: 14, color: product.stock < data.expectedUnits ? tokens.marigoldDark : tokens.green, fontWeight: 500 }}>
                    {product.stock < data.expectedUnits
                      ? `Stock may not cover demand. About ${number(data.expectedUnits - product.stock)} short if this holds.`
                      : 'Stock covers the expected demand for this period.'}
                  </Typography>
                </Box>
              )}
              <Button fullWidth variant="outlined" startIcon={<ArrowForwardOutlined />} sx={{ mt: 2 }} onClick={() => { window.location.href = '/purchases/new'; }}>
                Order more stock
              </Button>
            </Panel>
            <Panel>
              <SectionHeader title="Limits, in plain words" />
              <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 14, color: tokens.muted, lineHeight: 1.8 }}>
                <li>It estimates demand, not profit.</li>
                <li>One unusual week pulls the estimate.</li>
                <li>New items have too little history to forecast.</li>
                <li>Accuracy is reported in words, not technical scores.</li>
              </Box>
            </Panel>
          </Box>
        </Box>
      )}
    </>
  );
}

/* ------------------------------- what-if ------------------------------- */

function WhatIfTab() {
  const { businessType, meta, settings, toast } = useApp();
  const { data: products } = useApi<any[]>('/products', [businessType]);
  const [productId, setProductId] = useState<number | null>(null);
  const [priceChange, setPriceChange] = useState(5);
  const [discountChange, setDiscountChange] = useState(0);
  const [marketingBudget, setMarketingBudget] = useState(Number(settings?.marketing_budget ?? 3000));
  const [restockUnits, setRestockUnits] = useState(0);
  const [elasticity, setElasticity] = useState<number | null>(null);
  const [marketingLift, setMarketingLift] = useState<number | null>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  const product = (products ?? []).find((p) => p.id === productId);

  useEffect(() => {
    setMarketingBudget(Number(settings?.marketing_budget ?? 3000));
  }, [settings?.marketing_budget]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api('/insights/whatif', {
          method: 'POST',
          body: {
            productId: productId ?? undefined,
            priceChange,
            discountChange,
            marketingBudget,
            restockUnits,
            ...(elasticity !== null ? { elasticity } : {}),
            ...(marketingLift !== null ? { marketingLift: marketingLift / 100 } : {}),
          },
        });
        setData(res);
      } catch {
        toast('Could not calculate that comparison.', { tone: 'danger' });
      } finally {
        setLoading(false);
      }
    }, 260);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, priceChange, discountChange, marketingBudget, restockUnits, elasticity, marketingLift, businessType]);

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '330px minmax(0,1fr)' }, gap: 2.5, alignItems: 'start' }}>
      <Panel sx={{ position: { lg: 'sticky' }, top: 96 }}>
        <SectionHeader title="Change one thing at a time" note="Move a slider and see the likely effect over 30 days." />
        <Autocomplete
          size="small"
          options={products ?? []}
          value={product ?? null}
          onChange={(_, v) => setProductId(v?.id ?? null)}
          getOptionLabel={(o: any) => o.name}
          renderInput={(params) => <TextField {...params} label="Apply to" placeholder="Whole shop" />}
          sx={{ mb: 2.5 }}
        />
        <Typography sx={{ fontSize: 14, fontWeight: 500, mb: 0.5 }}>Price change: {priceChange > 0 ? '+' : ''}{priceChange}%</Typography>
        <Slider value={priceChange} min={-20} max={30} step={1} onChange={(_, v) => setPriceChange(v as number)} sx={{ color: tokens.green }} />
        <Typography sx={{ fontSize: 14, fontWeight: 500, mb: 0.5 }}>Extra discount: {discountChange} points</Typography>
        <Slider value={discountChange} min={0} max={20} step={1} onChange={(_, v) => setDiscountChange(v as number)} sx={{ color: tokens.marigold }} />
        <Typography sx={{ fontSize: 14, fontWeight: 500, mb: 0.5 }}>Marketing budget: {NPR(marketingBudget)}</Typography>
        <Slider value={marketingBudget} min={0} max={20000} step={500} onChange={(_, v) => setMarketingBudget(v as number)} sx={{ color: tokens.slate }} />
        <Typography sx={{ fontSize: 14, fontWeight: 500, mb: 0.5 }}>Extra stock ordered: {restockUnits} units</Typography>
        <Slider value={restockUnits} min={0} max={300} step={10} onChange={(_, v) => setRestockUnits(v as number)} sx={{ color: tokens.clay }} />
        <Box sx={{ mt: 1 }}>
          <Button size="small" onClick={() => setAssumptionsOpen((v) => !v)} endIcon={assumptionsOpen ? <KeyboardArrowUpOutlined /> : <KeyboardArrowDownOutlined />} sx={{ color: tokens.muted, px: 0 }}>
            Edit assumptions
          </Button>
          <Collapse in={assumptionsOpen}>
            <Box sx={{ mt: 1.5, p: 1.5, border: `1px solid ${tokens.border}`, borderRadius: 1, backgroundColor: tokens.paper }}>
              <Typography sx={{ fontSize: 14, fontWeight: 500 }}>Price sensitivity: {elasticity ?? 'shop default'}</Typography>
              <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 1 }}>How much demand falls when price rises. −1.4 means 1.4% fewer units per 1% rise.</Typography>
              <Slider value={elasticity ?? -1.4} min={-3} max={-0.2} step={0.1} onChange={(_, v) => setElasticity(v as number)} sx={{ color: tokens.green }} />
              <Typography sx={{ fontSize: 14, fontWeight: 500 }}>Marketing response: {marketingLift ?? 0.9}% per Rs 1,000</Typography>
              <Slider value={marketingLift ?? 0.9} min={0} max={3} step={0.1} onChange={(_, v) => setMarketingLift(v as number)} sx={{ color: tokens.slate }} />
            </Box>
          </Collapse>
        </Box>
        <Box sx={{ mt: 2, pt: 2, borderTop: `1px solid ${tokens.border}`, display: 'flex', gap: 1, alignItems: 'center' }}>
          <EstimateTag />
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>Rule-of-thumb maths, not a prediction.</Typography>
        </Box>
      </Panel>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {!data && <Panel><LoadingState label="Comparing" /></Panel>}
        {data && (
          <>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Panel>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: tokens.muted, letterSpacing: '0.03em', mb: 2 }}>NOW</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Sales in 30 days</Typography>
                <Typography className="tnum" sx={{ fontSize: 27, fontWeight: 600, mb: 2 }}>{NPR(data.now.revenue)}</Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Profit</Typography>
                  <Typography className="tnum" sx={{ fontSize: 14 }}>{NPR(data.now.profit)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Units</Typography>
                  <Typography className="tnum" sx={{ fontSize: 14 }}>{number(data.now.units)}</Typography>
                </Box>
              </Panel>
              <Panel sx={{ borderColor: tokens.green }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: tokens.green, letterSpacing: '0.03em', mb: 2 }}>IF YOU CHANGE THIS</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Sales in 30 days</Typography>
                <Typography className="tnum" sx={{ fontSize: 27, fontWeight: 600, mb: 2, color: data.delta.revenue >= 0 ? tokens.ink : tokens.danger }}>{NPR(data.after.revenue)}</Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Profit</Typography>
                  <Typography className="tnum" sx={{ fontSize: 14, color: data.delta.profit >= 0 ? tokens.success : tokens.danger }}>{NPR(data.after.profit)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Units</Typography>
                  <Typography className="tnum" sx={{ fontSize: 14 }}>{number(data.after.units)}</Typography>
                </Box>
                <Box sx={{ mt: 1.5, pt: 1.5, borderTop: `1px solid ${tokens.border}` }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 500, color: data.delta.profit >= 0 ? tokens.success : tokens.danger }}>
                    {data.delta.profit >= 0 ? 'About' : 'About'} {NPR(Math.abs(data.delta.profit))} {data.delta.profit >= 0 ? 'more' : 'less'} profit in a month
                  </Typography>
                </Box>
              </Panel>
            </Box>

            <Panel>
              <SectionHeader
                title="Assumptions behind this comparison"
                note={`${data.confidence === 'Fair' ? 'Fair' : 'Low'} confidence - your history is limited.`}
                action={<Tag label={`Confidence: ${data.confidence}`} outlined />}
              />
              <Box component="ol" sx={{ m: 0, pl: 2.5, color: tokens.muted, fontSize: 14, lineHeight: 1.9 }}>
                {data.assumptions.map((a: string, i: number) => <li key={i}>{a}</li>)}
              </Box>
              <Box sx={{ mt: 2 }}>
                <HowCalculated
                  method="We take your last 30 days, then apply simple relationships: price elasticity, a discount lift, a marketing lift with diminishing returns, and a share of recovered sales from restocking. Costs per unit stay the same as the last month."
                  limits="These are rules of thumb, not learned from experiments in your shop. Competitors, festivals and season changes are ignored. Use the comparison to think, then test one change for a week and compare the real numbers."
                />
              </Box>
            </Panel>
          </>
        )}
        {loading && <Typography sx={{ fontSize: 14, color: tokens.muted }}>Recalculating…</Typography>}
      </Box>
    </Box>
  );
}

/* ------------------------------- suggestions ------------------------------- */

function SuggestionsTab() {
  const { toast, businessType } = useApp();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi<any[]>('/insights/suggestions', [businessType]);
  const [showAnswered, setShowAnswered] = useState(false);

  const setStatus = async (key: string, status: string) => {
    await api(`/insights/suggestions/${encodeURIComponent(key)}`, { method: 'POST', body: { status } });
    toast(status === 'accepted' ? 'Saved. The action is listed below the open suggestions.' : 'Hidden for now. It may come back if the numbers change.');
    reload();
  };

  const open = (data ?? []).filter((s) => s.status === 'open');
  const answered = (data ?? []).filter((s) => s.status !== 'open');

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography sx={{ fontSize: 15, color: tokens.muted, maxWidth: 640 }}>
          Short, specific steps based on your own records. Every one shows the reason and a range for what it may be worth.
        </Typography>
        <Button size="small" onClick={() => setShowAnswered((v) => !v)} sx={{ color: tokens.muted }}>
          {showAnswered ? 'Hide' : 'Show'} answered ({answered.length})
        </Button>
      </Box>

      {loading && !data && <LoadingState rows={4} />}
      {error && !data && <ErrorState message={error} onRetry={reload} />}
      {data && open.length === 0 && answered.length === 0 && (
        <Panel>
          <EmptyState
            title="Nothing pressing today"
            body="When stock runs low, credit gets old or an item stops selling, the next step will be listed here."
            action={{ label: 'Look at alerts', onClick: () => navigate('/insights?tab=alerts') }}
          />
        </Panel>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        {open.map((s) => (
          <Panel key={s.key} sx={{ display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
              <Typography sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.35 }}>{s.title}</Typography>
              <Tag label={s.confidence} tone={s.confidence === 'Good' ? 'success' : 'warning'} outlined />
            </Box>
            <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.6, flex: 1 }}>{s.why}</Typography>
            <Box sx={{ mt: 2, p: 1.5, borderRadius: 1, backgroundColor: tokens.paper, display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
              <Typography sx={{ fontSize: 14, color: tokens.muted }}>Expected impact</Typography>
              <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 600 }}>{NPR(s.impactLow)} – {NPR(s.impactHigh)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, mt: 2, alignItems: 'center' }}>
              <Button variant="contained" size="small" onClick={() => setStatus(s.key, 'accepted')}>Accept</Button>
              <Button variant="text" size="small" onClick={() => setStatus(s.key, 'dismissed')} sx={{ color: tokens.muted }}>Not now</Button>
              <Box sx={{ flex: 1 }} />
              <Button size="small" endIcon={<ArrowForwardOutlined />} onClick={() => navigate(s.link)}>{s.cta}</Button>
            </Box>
            <Typography sx={{ fontSize: 14, color: tokens.disabled, mt: 1.5 }}>Effort: {s.effort} · This is an estimate, not a guarantee.</Typography>
          </Panel>
        ))}
      </Box>

      {showAnswered && answered.length > 0 && (
        <Panel sx={{ mt: 2.5 }}>
          <SectionHeader title="Answered suggestions" note="Accepted or set aside earlier." />
          {answered.map((s) => (
            <Box key={s.key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, py: 1.5, borderTop: `1px solid ${tokens.border}`, flexWrap: 'wrap' }}>
              <Typography sx={{ fontSize: 15 }}>{s.title}</Typography>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Tag label={s.status === 'accepted' ? 'Accepted' : 'Set aside'} tone={s.status === 'accepted' ? 'success' : 'neutral'} />
                <Button size="small" onClick={() => navigate(s.link)}>{s.cta}</Button>
              </Box>
            </Box>
          ))}
        </Panel>
      )}
    </>
  );
}
