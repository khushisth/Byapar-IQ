import React, { useMemo } from 'react';
import {
  Box, Button, Chip, Divider, LinearProgress, Skeleton, Typography,
} from '@mui/material';
import AddCircleOutline from '@mui/icons-material/AddCircleOutlineOutlined';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import TrendingUpRounded from '@mui/icons-material/TrendingUpRounded';
import TrendingDownRounded from '@mui/icons-material/TrendingDownRounded';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import InventoryOutlined from '@mui/icons-material/InventoryOutlined';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { useNavigate } from 'react-router-dom';
import { useApp, navText } from '../lib/app-context';
import { useApi } from '../lib/api';
import { NPR, dateLabel, timeLabel, todayISO } from '../lib/format';
import { LineChart } from '../components/Charts';
import { Page, Tag, EmptyState, ErrorState, LoadingState, DemoNote } from '../components/ui';
import { tokens } from '../theme';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const GlassCard = ({ children, sx = {}, className, onClick }: { children: React.ReactNode; sx?: any; className?: string; onClick?: () => void }) => (
  <Box className={className} onClick={onClick} sx={{ minWidth: 0, border: '1px solid rgba(255,255,255,.78)', borderRadius: '20px', background: 'linear-gradient(145deg,rgba(255,255,255,.88),rgba(248,249,253,.66))', backdropFilter: 'blur(22px) saturate(145%)', boxShadow: '0 14px 38px rgba(31,36,64,.055), inset 0 1px 0 rgba(255,255,255,.96)', ...sx }}>
    {children}
  </Box>
);

function MetricCard({ label, value, note, icon, accent, trend }: { label: string; value: React.ReactNode; note: string; icon: React.ReactNode; accent: string; trend?: 'up' | 'down' | 'neutral' }) {
  return (
    <GlassCard sx={{ p: { xs: 2, sm: 2.25 }, minHeight: 142, position: 'relative', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}>
        <Typography sx={{ color: tokens.muted, fontSize: 12, fontWeight: 700, letterSpacing: '.045em' }}>{label}</Typography>
        <Box sx={{ width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: '11px', color: accent, background: `${accent}14`, '& svg': { fontSize: 18 } }}>{icon}</Box>
      </Box>
      <Typography className="tnum" sx={{ fontSize: { xs: 23, sm: 26 }, lineHeight: 1.15, fontWeight: 760, letterSpacing: '-.045em', color: tokens.ink }}>{value}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: .65, mt: 1 }}>
        {trend && (trend === 'up' ? <TrendingUpRounded sx={{ fontSize: 14, color: '#23856D' }} /> : trend === 'down' ? <TrendingDownRounded sx={{ fontSize: 14, color: '#C06B60' }} /> : null)}
        <Typography sx={{ color: tokens.muted, fontSize: 11.5, lineHeight: 1.4 }}>{note}</Typography>
      </Box>
      <Box sx={{ position: 'absolute', width: 90, height: 90, borderRadius: '50%', right: -48, bottom: -55, background: `radial-gradient(circle,${accent}13,transparent 68%)`, pointerEvents: 'none' }} />
    </GlassCard>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const { user, settings, meta, businessType, lang } = useApp();
  const { data, loading, error, reload } = useApi<any>('/home', [businessType]);
  const t = (label: string) => navText(label, lang);
  const today = data?.today;
  const series = (data?.series ?? []).map((s: any) => ({ label: dateLabel(s.date).replace(/ \d{4}$/, ''), value: Number(s.revenue) || 0 }));
  const total14 = series.reduce((sum: number, row: any) => sum + row.value, 0);
  const trend = useMemo(() => {
    if (series.length < 14) return null;
    const previous = series.slice(0, 7).reduce((sum: number, row: any) => sum + row.value, 0);
    const current = series.slice(-7).reduce((sum: number, row: any) => sum + row.value, 0);
    if (!previous) return null;
    return ((current - previous) / previous) * 100;
  }, [data]);
  const peakDay = series.reduce((best: any, row: any) => (!best || row.value > best.value ? row : best), null);
  const avgDaily = series.length ? total14 / series.length : 0;
  const profitMargin = today?.sales > 0 ? (today.profit / today.sales) * 100 : null;
  const toneIcon = (tone: string) => tone === 'danger' ? <ErrorOutlineRounded /> : tone === 'warn' ? <WarningAmberRounded /> : <InfoOutlined />;
  const toneColor = (tone: string) => tone === 'danger' ? '#C35F6B' : tone === 'warn' ? '#C18A3B' : '#5B83B9';

  const insights = useMemo(() => {
    if (!data) return [];
    const items: { title: string; detail: string; type: 'positive' | 'watch' | 'neutral'; action?: string; path?: string }[] = [];
    if (trend !== null) {
      items.push(trend > 5
        ? { title: 'Sales momentum is improving', detail: `The last 7 days are ${trend.toFixed(0)}% ahead of the previous 7 days.`, type: 'positive', action: 'View analytics', path: '/analytics' }
        : trend < -5
          ? { title: 'Sales have softened this week', detail: `Revenue is ${Math.abs(trend).toFixed(0)}% lower than the previous 7-day period. Review recent sales activity.`, type: 'watch', action: 'Review sales', path: '/analytics' }
          : { title: 'Sales are broadly steady', detail: `The last 7 days are within 5% of the previous 7-day period.`, type: 'neutral', action: 'View analytics', path: '/analytics' });
    }
    if (today?.sales > 0 && profitMargin !== null) {
      items.push({ title: profitMargin >= 20 ? 'Profit contribution is above 20%' : profitMargin >= 0 ? 'Profit contribution is positive today' : 'Recorded costs currently exceed sales', detail: `Estimated profit after item cost and recorded expenses is ${profitMargin.toFixed(1)}% of sales.`, type: profitMargin >= 20 ? 'positive' : 'watch', action: 'Open reports', path: '/reports' });
    }
    if (today?.lowStock > 0) items.push({ title: `${today.lowStock} stock ${today.lowStock === 1 ? 'item needs' : 'items need'} attention`, detail: 'Reorder-level products can affect your ability to fulfil the next sale.', type: 'watch', action: 'Review stock', path: '/stock' });
    if (data.attention?.length) items.push({ title: 'There are open business tasks', detail: `${data.attention.length} item${data.attention.length === 1 ? '' : 's'} currently need a review.`, type: 'watch', action: 'See all alerts', path: '/insights' });
    if (!items.length) items.push({ title: 'Your business pulse is quiet', detail: 'As more sales and operating activity are recorded, useful patterns will appear here.', type: 'neutral', action: 'Explore insights', path: '/insights' });
    return items.slice(0, 3);
  }, [data, trend, profitMargin]);

  return (
    <Page
      wide
      eyebrow={`${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}  /  ${settings?.business_name ?? 'Your business'}`}
      title={`${greeting()}, ${(user?.name ?? 'there').split(' ')[0]}`}
      subtitle="Your business at a glance. Performance, cash movement and the decisions that deserve your attention."
      actions={<><DemoNote /><Button variant="contained" startIcon={<AddCircleOutline />} onClick={() => navigate('/bill/new')}>Create invoice</Button></>}
    >
      {loading && !data && <LoadingState rows={6} label="Loading business overview" />}
      {error && !data && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <>
          {/* Executive summary */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 1.4 }}>
            <Box>
              <Typography sx={{ fontSize: 11, color: tokens.muted, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase' }}>Executive overview</Typography>
              <Typography sx={{ fontSize: 13, color: tokens.muted, mt: .35 }}>A live view of today’s trading activity</Typography>
            </Box>
            <Chip size="small" label={settings?.business_name ? 'Business workspace' : 'Workspace'} sx={{ bgcolor: 'rgba(255,255,255,.62)', border: `1px solid ${tokens.border}`, color: tokens.muted, fontWeight: 650 }} />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', lg: 'repeat(4,minmax(0,1fr))' }, gap: { xs: 1.15, md: 1.5 } }}>
            <MetricCard label="REVENUE TODAY" value={NPR(today.sales)} note={`${today.bills} ${today.bills === 1 ? 'invoice' : 'invoices'} recorded`} icon={<PaymentsOutlined />} accent="#6258D9" trend={today.changePct > 0 ? 'up' : today.changePct < 0 ? 'down' : 'neutral'} />
            <MetricCard label="ESTIMATED PROFIT" value={NPR(today.profit)} note={profitMargin === null ? 'No sales recorded today' : `${profitMargin.toFixed(1)}% of today’s revenue`} icon={<TrendingUpRounded />} accent="#278B9A" />
            <MetricCard label="OPERATING EXPENSES" value={NPR(today.expenses)} note={today.expenses ? 'Expenses recorded today' : 'No expenses recorded today'} icon={<AccountBalanceWalletOutlined />} accent="#C1844A" />
            <MetricCard label="LOW-STOCK ITEMS" value={today.lowStock} note={today.lowStock ? 'At or below reorder point' : 'No reorder alerts'} icon={<InventoryOutlined />} accent={today.lowStock ? '#C16A70' : '#6F83A4'} trend={today.lowStock ? 'down' : 'neutral'} />
          </Box>

          {/* Performance and business intelligence */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', xl: 'minmax(0,1.72fr) minmax(310px,.88fr)' }, gap: 1.75, mt: 2.2 }}>
            <GlassCard sx={{ p: { xs: 2, sm: 2.6 }, background: 'linear-gradient(135deg,rgba(31,35,59,.97),rgba(48,52,83,.94))', border: '1px solid rgba(255,255,255,.13)', color: '#F7F7FC', boxShadow: '0 20px 48px rgba(24,27,51,.16)' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap' }}>
                <Box>
                  <Typography sx={{ color: 'rgba(237,239,255,.62)', fontSize: 11, fontWeight: 800, letterSpacing: '.13em' }}>REVENUE PERFORMANCE</Typography>
                  <Typography sx={{ fontSize: 25, fontWeight: 760, letterSpacing: '-.04em', mt: .6 }}>{NPR(total14)}</Typography>
                  <Typography sx={{ color: 'rgba(237,239,255,.62)', fontSize: 12, mt: .25 }}>Total revenue · last 14 days</Typography>
                </Box>
                <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
                  {trend !== null ? <Chip size="small" icon={trend >= 0 ? <TrendingUpRounded /> : <TrendingDownRounded />} label={`${trend >= 0 ? '+' : ''}${trend.toFixed(1)}% vs prior week`} sx={{ bgcolor: trend >= 0 ? 'rgba(72,181,154,.16)' : 'rgba(226,132,130,.16)', color: trend >= 0 ? '#8EE0C8' : '#F0A6A6', border: '1px solid rgba(255,255,255,.1)', '& .MuiChip-icon': { color: 'inherit' }, fontWeight: 700 }} /> : <Chip size="small" label="Building baseline" sx={{ bgcolor: 'rgba(255,255,255,.1)', color: '#D9DAEA' }} />}
                  <Button size="small" endIcon={<ArrowForwardRounded />} onClick={() => navigate('/analytics')} sx={{ color: '#B9B4FF', mt: .8, display: 'flex', ml: 'auto' }}>Open analytics</Button>
                </Box>
              </Box>
              <Box sx={{ mt: 1.7, mx: { xs: -.5, sm: 0 }, '& svg text': { fill: 'rgba(239,240,250,.58) !important' }, '& svg line': { stroke: 'rgba(255,255,255,.12) !important' } }}>
                <LineChart data={series} height={218} color="#A9A2FF" format={(v) => `Rs ${new Intl.NumberFormat('en-IN').format(Math.round(v))}`} />
              </Box>
              <Divider sx={{ borderColor: 'rgba(255,255,255,.12)', mt: .6, mb: 1.4 }} />
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 1 }}>
                <Box><Typography sx={{ color: 'rgba(237,239,255,.55)', fontSize: 10, letterSpacing: '.08em' }}>DAILY AVERAGE</Typography><Typography sx={{ fontSize: 14, fontWeight: 700, mt: .3 }}>{NPR(avgDaily)}</Typography></Box>
                <Box><Typography sx={{ color: 'rgba(237,239,255,.55)', fontSize: 10, letterSpacing: '.08em' }}>BEST DAY</Typography><Typography sx={{ fontSize: 14, fontWeight: 700, mt: .3 }}>{peakDay ? `${peakDay.label} · ${NPR(peakDay.value)}` : '-'}</Typography></Box>
                <Box><Typography sx={{ color: 'rgba(237,239,255,.55)', fontSize: 10, letterSpacing: '.08em' }}>TODAY VS YDAY</Typography><Typography sx={{ fontSize: 14, fontWeight: 700, mt: .3 }}>{today.changePct >= 0 ? '+' : ''}{today.changePct}%</Typography></Box>
              </Box>
            </GlassCard>

            <GlassCard sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: .5 }}>
                <Box sx={{ width: 34, height: 34, borderRadius: '11px', bgcolor: 'rgba(98,88,217,.10)', color: '#6258D9', display: 'grid', placeItems: 'center' }}><AutoAwesomeOutlined sx={{ fontSize: 19 }} /></Box>
                <Box><Typography sx={{ fontSize: 16, fontWeight: 750, letterSpacing: '-.025em' }}>Business intelligence</Typography><Typography sx={{ fontSize: 11, color: tokens.muted }}>Signals from your recorded activity</Typography></Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', mt: 1 }}>
                {insights.map((insight, index) => {
                  const color = insight.type === 'positive' ? '#278B78' : insight.type === 'watch' ? '#C1844A' : '#6E7FA3';
                  return <Box key={insight.title} sx={{ py: 1.55, borderTop: `1px solid ${tokens.border}` }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: color, mt: .75, flexShrink: 0, boxShadow: `0 0 0 4px ${color}16` }} />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontSize: 13, fontWeight: 720, lineHeight: 1.4 }}>{insight.title}</Typography>
                        <Typography sx={{ fontSize: 11.5, color: tokens.muted, lineHeight: 1.55, mt: .35 }}>{insight.detail}</Typography>
                        {insight.action && <Button size="small" onClick={() => navigate(insight.path!)} endIcon={<ArrowForwardRounded />} sx={{ mt: .45, px: 0, minHeight: 28, fontSize: 11.5 }}>{insight.action}</Button>}
                      </Box>
                    </Box>
                  </Box>;
                })}
              </Box>
              <Button fullWidth variant="outlined" endIcon={<ChevronRightRounded />} onClick={() => navigate('/insights')} sx={{ mt: .4, justifyContent: 'space-between' }}>Explore all insights</Button>
              <Typography sx={{ color: tokens.muted, fontSize: 10.5, mt: 1, lineHeight: 1.45 }}>Insights are calculated from recorded business data. They are indicative, not a substitute for financial judgement.</Typography>
            </GlassCard>
          </Box>

          {/* Workflow shortcuts */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 2.5, mb: 1.1 }}>
            <Typography sx={{ fontSize: 11, color: tokens.muted, fontWeight: 800, letterSpacing: '.12em' }}>QUICK WORKFLOWS</Typography>
            <Typography sx={{ fontSize: 11, color: tokens.muted }}>Common actions</Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', sm: 'repeat(4,minmax(0,1fr))' }, gap: 1.1 }}>
            {[
              { label: 'Record expense', detail: 'Log an operating cost', icon: <PaymentsOutlined />, path: '/expenses', color: '#C1844A' },
              { label: 'Receive stock', detail: 'Create a purchase', icon: <LocalShippingOutlined />, path: '/purchases/new', color: '#278B9A' },
              { label: `Add ${meta.itemWord}`, detail: 'Expand your catalogue', icon: <Inventory2Outlined />, path: '/items/new', color: '#6258D9' },
              { label: 'View invoices', detail: 'Review sales records', icon: <ReceiptLongOutlined />, path: '/bills', color: '#7184A7' },
            ].map((item) => <GlassCard key={item.label} sx={{ p: 1.55, display: 'flex', alignItems: 'center', gap: 1.2, cursor: 'pointer', transition: 'transform .18s ease,border-color .18s ease', '&:hover': { transform: 'translateY(-2px)', borderColor: `${item.color}70` } }} onClick={() => navigate(item.path)}>
              <Box sx={{ width: 38, height: 38, borderRadius: '12px', display: 'grid', placeItems: 'center', color: item.color, bgcolor: `${item.color}14`, flexShrink: 0 }}>{item.icon}</Box>
              <Box sx={{ minWidth: 0, flex: 1 }}><Typography sx={{ fontSize: 12.5, fontWeight: 720 }}>{item.label}</Typography><Typography sx={{ fontSize: 10.5, color: tokens.muted, mt: .2 }}>{item.detail}</Typography></Box>
              <ChevronRightRounded sx={{ color: tokens.disabled, fontSize: 18 }} />
            </GlassCard>)}
          </Box>

          {/* Stock and recent activity */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,.9fr) minmax(0,1.5fr)' }, gap: 1.75, mt: 2 }}>
            <GlassCard sx={{ p: { xs: 2, sm: 2.4 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.3 }}>
                <Box><Typography sx={{ fontSize: 16, fontWeight: 750 }}>Top-performing items</Typography><Typography sx={{ color: tokens.muted, fontSize: 11.5, mt: .25 }}>By revenue · last 30 days</Typography></Box>
                <Button size="small" onClick={() => navigate('/items')}>Catalogue</Button>
              </Box>
              {(data.topItems ?? []).map((item: any, i: number) => {
                const maxRevenue = Math.max(...(data.topItems ?? []).map((row: any) => Number(row.revenue) || 0), 1);
                const pct = Math.max(3, (Number(item.revenue) / maxRevenue) * 100);
                return <Box key={item.name} sx={{ py: 1.1, borderTop: `1px solid ${tokens.border}` }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: .65 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}><Typography sx={{ color: tokens.disabled, fontSize: 10, fontWeight: 800, width: 16 }}>{String(i + 1).padStart(2, '0')}</Typography><Typography noWrap sx={{ fontSize: 12.5, fontWeight: 650 }}>{item.name}</Typography></Box>
                    <Typography className="tnum" sx={{ fontSize: 12, fontWeight: 750, whiteSpace: 'nowrap' }}>{NPR(item.revenue)}</Typography>
                  </Box>
                  <LinearProgress variant="determinate" value={pct} sx={{ height: 5, borderRadius: 5, bgcolor: 'rgba(98,88,217,.09)', '& .MuiLinearProgress-bar': { borderRadius: 5, background: 'linear-gradient(90deg,#7770DD,#62A9B8)' } }} />
                  <Typography sx={{ color: tokens.muted, fontSize: 10.5, mt: .45 }}>{item.qty} units sold</Typography>
                </Box>;
              })}
              {!data.topItems?.length && <EmptyState compact title="No item sales yet" body="Your best-performing items will appear as sales are recorded." />}
            </GlassCard>

            <GlassCard sx={{ p: 0, overflow: 'hidden' }}>
              <Box sx={{ p: { xs: 2, sm: 2.4 }, pb: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Box><Typography sx={{ fontSize: 16, fontWeight: 750 }}>Recent transactions</Typography><Typography sx={{ color: tokens.muted, fontSize: 11.5, mt: .25 }}>Latest invoices across your business</Typography></Box>
                <Button size="small" onClick={() => navigate('/bills')}>All invoices <ArrowForwardRounded sx={{ fontSize: 15, ml: .4 }} /></Button>
              </Box>
              <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" sx={{ width: '100%', minWidth: 540, borderCollapse: 'collapse', fontSize: 12 }}>
                  <Box component="thead"><Box component="tr">{['REFERENCE', 'DATE', 'CUSTOMER', 'METHOD', 'AMOUNT'].map((heading, i) => <Box component="th" key={heading} sx={{ textAlign: i === 4 ? 'right' : 'left', color: tokens.muted, fontSize: 9.5, fontWeight: 800, letterSpacing: '.09em', px: 2.2, py: 1.15, borderTop: `1px solid ${tokens.border}`, borderBottom: `1px solid ${tokens.border}`, whiteSpace: 'nowrap', bgcolor: 'rgba(242,243,249,.58)' }}>{heading}</Box>)}</Box></Box>
                  <Box component="tbody">{(data.recent ?? []).map((bill: any) => <Box component="tr" key={bill.id} onClick={() => navigate(`/bills/${bill.id}`)} sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'rgba(98,88,217,.045)' }, '& td': { px: 2.2, py: 1.45, borderBottom: `1px solid ${tokens.border}` } }}>
                    <Box component="td" sx={{ fontWeight: 700, fontSize: 11.5, whiteSpace: 'nowrap' }}>{bill.bill_no}</Box>
                    <Box component="td" sx={{ color: tokens.muted, fontSize: 11.5, whiteSpace: 'nowrap' }}>{timeLabel(bill.created_at)}</Box>
                    <Box component="td" sx={{ color: tokens.muted, fontSize: 11.5, maxWidth: 145, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{bill.customer_name}</Box>
                    <Box component="td"><Tag label={bill.payment === 'credit' ? 'Credit' : bill.payment === 'qr' ? 'QR' : 'Cash'} tone={bill.payment === 'credit' ? 'warning' : 'neutral'} outlined /></Box>
                    <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 750, fontSize: 11.5, whiteSpace: 'nowrap' }}>{NPR(bill.total)}</Box>
                  </Box>)}</Box>
                </Box>
              </Box>
              {!data.recent?.length && <EmptyState compact title="No transactions yet" body="New invoices will appear here once a sale is completed." action={{ label: 'Create invoice', onClick: () => navigate('/bill/new') }} />}
            </GlassCard>
          </Box>

          {/* Action centre */}
          <GlassCard sx={{ mt: 2, p: { xs: 2, sm: 2.4 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 1 }}>
              <Box><Typography sx={{ fontSize: 16, fontWeight: 750 }}>Action centre</Typography><Typography sx={{ color: tokens.muted, fontSize: 11.5, mt: .25 }}>Operational items that may need your attention</Typography></Box>
              <Button size="small" onClick={() => navigate('/insights')}>View insights <ArrowForwardRounded sx={{ fontSize: 15, ml: .4 }} /></Button>
            </Box>
            {(data.attention ?? []).length === 0 ? <EmptyState compact title="All clear for now" body="No stock, credit or operational alerts are currently open." /> : (data.attention ?? []).map((item: any, index: number) => <Box key={`${item.title}-${index}`} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25, py: 1.35, borderTop: `1px solid ${tokens.border}` }}>
              <Box sx={{ width: 32, height: 32, borderRadius: '10px', display: 'grid', placeItems: 'center', flexShrink: 0, color: toneColor(item.tone), bgcolor: `${toneColor(item.tone)}14`, '& svg': { fontSize: 17 } }}>{toneIcon(item.tone)}</Box>
              <Box sx={{ minWidth: 0, flex: 1 }}><Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>{item.title}</Typography><Typography sx={{ fontSize: 11.5, color: tokens.muted, mt: .25, lineHeight: 1.5 }}>{item.body}</Typography></Box>
              <Button size="small" onClick={() => navigate(item.link)} sx={{ minWidth: 'auto', whiteSpace: 'nowrap' }}>{item.action}</Button>
            </Box>)}
          </GlassCard>

          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Typography sx={{ fontSize: 10.5, color: tokens.muted }}>Data shown for {todayISO()}. Profit is sales minus the cost of items sold and recorded expenses.</Typography>
            <DemoNote />
          </Box>
        </>
      )}
      {loading && data && <Box sx={{ mt: 2 }}><Skeleton height={20} width={280} /></Box>}
    </Page>
  );
}
