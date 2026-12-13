import React, { useState } from 'react';
import { Box, Chip, Typography } from '@mui/material';
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined';
import ArrowDownwardOutlined from '@mui/icons-material/ArrowDownwardOutlined';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { useApi } from '../lib/api';
import { NPR, dateLabel, number, percent } from '../lib/format';
import { BarChart, BarList, LineChart } from '../components/Charts';
import { DemoNote, ErrorState, LoadingState, Page, Panel, SectionHeader, SummaryBand, Tag, EstimateTag } from '../components/ui';
import { tokens } from '../theme';

export function AnalyticsPage() {
  const navigate = useNavigate();
  const { businessType, meta } = useApp();
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useApi<any>(`/analytics?days=${days}`, [days, businessType]);

  const series = (data?.series ?? []).map((s: any) => ({ label: dateLabel(s.date).replace(/ \d{4}$/, ''), value: s.revenue }));
  const weekday = (data?.weekday ?? []).map((w: any) => ({ label: w.weekday, value: w.revenue }));
  const payments = data?.payments ?? [];

  return (
    <Page
      title="Analytics"
      eyebrow="What the numbers are doing"
      subtitle="A calm look at trends and comparisons. No scores, no grades."
      actions={<DemoNote />}
    >
      <Box sx={{ display: 'flex', gap: 0.75, mb: 2.5 }}>
        {[7, 30, 90].map((d) => (
          <Chip key={d} label={`Last ${d} days`} onClick={() => setDays(d)} variant={days === d ? 'filled' : 'outlined'} sx={{ backgroundColor: days === d ? tokens.greenTint : '#fff', color: days === d ? tokens.green : tokens.ink, fontWeight: days === d ? 600 : 500, borderColor: days === d ? tokens.green : tokens.borderStrong }} />
        ))}
      </Box>

      {loading && !data && <LoadingState rows={7} />}
      {error && !data && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <>
          <SummaryBand
            items={[
              {
                label: 'Sales',
                value: NPR(data.kpis.revenue),
                note: (
                  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: data.kpis.revenueChangePct >= 0 ? tokens.success : tokens.danger }}>
                    {data.kpis.revenueChangePct >= 0 ? <ArrowUpwardOutlined sx={{ fontSize: 15 }} /> : <ArrowDownwardOutlined sx={{ fontSize: 15 }} />}
                    {percent(data.kpis.revenueChangePct)} against the previous {days} days
                  </Box>
                ),
              },
              { label: 'Bills', value: number(data.kpis.bills), note: `Average bill ${NPR(data.kpis.avgBill)}` },
              { label: 'Gross profit', value: NPR(data.kpis.grossProfit), note: 'Sales minus cost of items' },
              { label: 'Net profit', value: NPR(data.kpis.netProfit), note: `${data.kpis.marginPct}% margin after expenses` },
            ]}
          />

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.6fr 1fr' }, gap: 2.5, mt: 2.5, alignItems: 'start' }}>
            <Panel>
              <SectionHeader title="Sales over time" note={`Last ${days} days, by day`} />
              <LineChart data={series} height={250} format={(v) => `Rs ${new Intl.NumberFormat('en-IN').format(Math.round(v))}`} />
              <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1 }}>
                Look for the shape, not the exact point: a steady line with a low day is usually a closure or a rainy afternoon.
              </Typography>
            </Panel>
            <Panel>
              <SectionHeader title="Best day of the week" note="Money taken in this period." />
              <BarChart data={weekday} height={220} format={(v) => `Rs ${new Intl.NumberFormat('en-IN').format(Math.round(v))}`} />
              <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                Use the top day for offers and posts. It is the day people already think of you.
              </Typography>
            </Panel>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2.5, mt: 2.5 }}>
            <Panel>
              <SectionHeader title="Where the money comes from" note="By item group, in this period." />
              <BarList data={(data.categories ?? []).map((c: any) => ({ label: c.name, value: c.revenue, note: `Profit ${NPR(c.profit)}` }))} format={(v) => NPR(v)} />
            </Panel>
            <Panel>
              <SectionHeader title="How people paid" note="Cash, QR and credit." />
              <BarList
                data={payments.map((p: any) => ({ label: p.payment === 'qr' ? 'QR payment' : p.payment === 'credit' ? 'Credit (udharo)' : 'Cash', value: p.amount, note: `${p.bills} bills` }))}
                format={(v) => NPR(v)}
              />
              <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>
                Credit is money you have earned but not received. Check Customers for who owes it.
              </Typography>
            </Panel>
          </Box>

          <Panel pad={0} sx={{ mt: 2.5 }}>
            <Box sx={{ p: 3, pb: 1.5 }}>
              <SectionHeader title={`Top ${meta.itemsWord.toLowerCase()}`} note="Sorted by money taken." action={<Typography sx={{ fontSize: 14, color: tokens.muted }}><EstimateTag /></Typography>} />
            </Box>
            <Box sx={{ overflowX: 'auto' }}>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                <Box component="thead">
                  <Box component="tr">
                    {['Item', 'Sold', 'Money taken', 'Profit', 'Share'].map((h, i) => (
                      <Box component="th" key={h} sx={{ textAlign: i > 0 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, px: 3, py: 1.25, borderBottom: `1px solid ${tokens.border}` }}>{h}</Box>
                    ))}
                  </Box>
                </Box>
                <Box component="tbody">
                  {data.topItems.map((it: any) => (
                    <Box
                      component="tr"
                      key={it.name}
                      onClick={() => navigate('/insights?tab=forecast')}
                      sx={{ cursor: 'pointer', '&:hover': { backgroundColor: '#FCFAF6' }, '& td': { px: 3, py: 1.5, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}
                    >
                      <Box component="td">{it.name}</Box>
                      <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{number(it.qty, 1)}</Box>
                      <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 600 }}>{NPR(it.revenue)}</Box>
                      <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{NPR(it.profit)}</Box>
                      <Box component="td" className="tnum" sx={{ textAlign: 'right' }}>
                        <Tag label={`${Math.round((it.revenue / Math.max(1, data.kpis.revenue)) * 100)}%`} outlined />
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
          </Panel>
        </>
      )}
    </Page>
  );
}
