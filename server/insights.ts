import { db } from './db';

type Row = Record<string, any>;

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shift = (base: string, days: number) => {
  const d = new Date(`${base}T12:00:00`);
  d.setDate(d.getDate() + days);
  return iso(d);
};
export const todayKey = () => iso(new Date());
const round = (n: number, p = 0) => Math.round(n * 10 ** p) / 10 ** p;
const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const ELASTICITY: Record<string, number> = {
  retail: -1.4,
  cafe: -1.1,
  pharmacy: -0.7,
  wholesale: -1.2,
  service: -0.9,
  ecommerce: -1.5,
};

/* ------------------------------------------------------------------ */
/* series utilities                                                    */
/* ------------------------------------------------------------------ */

export function dayMap(businessType: string, days: number): Map<string, Row> {
  const from = shift(todayKey(), -(days - 1));
  const rows = db
    .prepare(
      `SELECT substr(created_at,1,10) AS d,
              SUM(total) AS revenue,
              SUM(discount) AS discount,
              SUM(vat) AS vat,
              COUNT(*) AS bills
         FROM bills
        WHERE business_type = ? AND status IN ('paid','credit') AND substr(created_at,1,10) >= ?
        GROUP BY d`,
    )
    .all(businessType, from) as Row[];
  const profitRows = db
    .prepare(
      `SELECT substr(b.created_at,1,10) AS d, SUM(bi.qty * bi.cost) AS cogs
         FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
        WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?
        GROUP BY d`,
    )
    .all(businessType, from) as Row[];
  const map = new Map<string, Row>();
  for (let i = 0; i < days; i++) {
    map.set(shift(from, i), { d: shift(from, i), revenue: 0, discount: 0, vat: 0, bills: 0, cogs: 0, profit: 0 });
  }
  rows.forEach((r) => {
    const row = map.get(r.d);
    if (row) Object.assign(row, { revenue: r.revenue ?? 0, discount: r.discount ?? 0, vat: r.vat ?? 0, bills: r.bills ?? 0 });
  });
  profitRows.forEach((r) => {
    const row = map.get(r.d);
    if (row) row.cogs = r.cogs ?? 0;
  });
  map.forEach((row) => (row.profit = row.revenue - row.cogs));
  return map;
}

export function seriesFor(businessType: string, days: number) {
  return [...dayMap(businessType, days).values()].map((r) => ({
    date: r.d,
    revenue: round(r.revenue),
    profit: round(r.profit),
    bills: r.bills,
  }));
}

export function itemSeries(businessType: string, days: number, productId?: number, categoryId?: number) {
  const from = shift(todayKey(), -(days - 1));
  const params: any[] = [businessType, from];
  let filter = '';
  if (productId) {
    filter = ' AND bi.product_id = ?';
    params.push(productId);
  } else if (categoryId) {
    filter = ' AND p.category_id = ?';
    params.push(categoryId);
  }
  const rows = db
    .prepare(
      `SELECT substr(b.created_at,1,10) AS d, SUM(bi.qty) AS qty, SUM(bi.total) AS revenue
         FROM bill_items bi
         JOIN bills b ON b.id = bi.bill_id
         LEFT JOIN products p ON p.id = bi.product_id
        WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?${filter}
        GROUP BY d`,
    )
    .all(...params) as Row[];
  const map = new Map<string, { date: string; qty: number; revenue: number }>();
  for (let i = 0; i < days; i++) {
    const d = shift(from, i);
    map.set(d, { date: d, qty: 0, revenue: 0 });
  }
  rows.forEach((r) => {
    const hit = map.get(r.d);
    if (hit) Object.assign(hit, { qty: r.qty ?? 0, revenue: r.revenue ?? 0 });
  });
  return [...map.values()];
}

/* ------------------------------------------------------------------ */
/* forecast                                                            */
/* ------------------------------------------------------------------ */

export function forecast(businessType: string, opts: { productId?: number; categoryId?: number; horizon: number }) {
  const history = itemSeries(businessType, 120, opts.productId, opts.categoryId);
  const values = history.map((h) => h.qty);
  const dates = history.map((h) => h.date);
  const n = values.length;
  const use = Math.min(56, n);

  // rolling base over the last 28 days (zero days included: an item that did not
  // sell on a day genuinely sold zero)
  const recent = values.slice(-28);
  const base = mean(recent);

  // weekday factors from the last 8 weeks
  const weekdaySums = new Array(7).fill(0);
  const weekdayCounts = new Array(7).fill(0);
  for (let i = n - use; i < n; i++) {
    const wd = new Date(`${dates[i]}T12:00:00`).getDay();
    weekdaySums[wd] += values[i];
    weekdayCounts[wd] += 1;
  }
  const overall = mean(weekdaySums.map((s, i) => (weekdayCounts[i] ? s / weekdayCounts[i] : base)));
  const weekdayFactor = weekdaySums.map((s, i) => clamp(weekdayCounts[i] ? s / weekdayCounts[i] / (overall || 1) : 1, 0.55, 1.7));

  // gentle trend from the last 28 days vs the 28 before that
  const prev = values.slice(-56, -28);
  const trendPctPerDay = clamp(prev.length ? (mean(recent) / (mean(prev) || 1) - 1) / 28 : 0, -0.012, 0.012);

  const fitted = values.slice(-28).map((v, i) => {
    const date = dates[n - 28 + i];
    const wd = new Date(`${date}T12:00:00`).getDay();
    const t = i - 27;
    return base * weekdayFactor[wd] * (1 + trendPctPerDay * t);
  });
  const residuals = values.slice(-28).map((v, i) => v - fitted[i]);
  const sd = Math.sqrt(mean(residuals.map((r) => r * r))) || Math.max(1, base * 0.25);

  // backtest on the last four complete weeks, scored on weekly totals.
  // A shop plans per week, and daily noise largely cancels out over 7 days.
  const train = values.slice(-56, -28);
  const trainMean = mean(train);
  const trainSums = new Array(7).fill(0);
  const trainCounts = new Array(7).fill(0);
  for (let i = n - 56; i < n - 28; i++) {
    const wd = new Date(`${dates[i]}T12:00:00`).getDay();
    trainSums[wd] += values[i];
    trainCounts[wd] += 1;
  }
  const trainOverall = mean(trainSums.map((s, i) => (trainCounts[i] ? s / trainCounts[i] : trainMean)));
  const trainFactor = trainSums.map((s, i) => clamp(trainCounts[i] ? s / trainCounts[i] / (trainOverall || 1) : 1, 0.55, 1.7));

  let errSum = 0;
  let weeks = 0;
  for (let w = 0; w < 4; w++) {
    const start = n - 28 + w * 7;
    let actual = 0;
    let predicted = 0;
    for (let i = start; i < start + 7 && i < n; i++) {
      const wd = new Date(`${dates[i]}T12:00:00`).getDay();
      actual += values[i];
      predicted += trainMean * trainFactor[wd];
    }
    if (actual > 0 || predicted > 0) {
      errSum += Math.abs(actual - predicted) / Math.max(1, (actual + predicted) / 2);
      weeks++;
    }
  }
  const mape = weeks ? (errSum / weeks) * 100 : 100;
  const accuracy = base < 0.6 ? 'Low' : mape <= 16 ? 'Good' : mape <= 30 ? 'Fair' : 'Low';

  const lastActual = history.slice(-28);
  const out: { date: string; actual: number | null; forecast: number | null; lo: number | null; hi: number | null }[] = lastActual.map((h) => ({
    date: h.date,
    actual: round(h.qty, 1),
    forecast: null,
    lo: null,
    hi: null,
  }));
  for (let h = 1; h <= opts.horizon; h++) {
    const date = shift(todayKey(), h);
    const wd = new Date(`${date}T12:00:00`).getDay();
    const point = Math.max(0, base * weekdayFactor[wd] * (1 + trendPctPerDay * h));
    const width = 1.35 * sd * Math.sqrt(1 + h / 14);
    const prevPoint = out[out.length - 1];
    if (prevPoint && prevPoint.forecast === null) prevPoint.forecast = round(prevPoint.actual ?? 0, 1);
    out.push({
      date,
      actual: null,
      forecast: round(point, 1),
      lo: round(Math.max(0, point - width), 1),
      hi: round(point + width, 1),
    });
  }
  const totalQty = out.filter((o) => o.actual === null).reduce((s, o) => s + (o.forecast ?? 0), 0);
  const avgPrice = itemSeries(businessType, 30, opts.productId, opts.categoryId).reduce((s, r) => s + r.revenue, 0) /
    Math.max(1, itemSeries(businessType, 30, opts.productId, opts.categoryId).reduce((s, r) => s + r.qty, 0));

  return {
    series: out,
    accuracy,
    mape: round(mape),
    dailyAverage: round(base, 1),
    expectedUnits: round(totalQty),
    expectedValue: round(totalQty * (avgPrice || 0)),
    horizon: opts.horizon,
    basis: {
      daysOfHistory: n,
      method: 'Weekday pattern plus recent trend, checked against the last four weeks',
      note: 'Uses your own sales records. Promotions, festivals, weather and new competitors are not in the data, so treat this as a planning range, not a promise.',
    },
  };
}

/* ------------------------------------------------------------------ */
/* alerts                                                              */
/* ------------------------------------------------------------------ */

function statusFor(key: string) {
  const row = db.prepare('SELECT status FROM alert_state WHERE key = ?').get(key) as Row | undefined;
  return row?.status ?? 'New';
}

export function alerts(businessType: string) {
  const out: Row[] = [];
  const days = 60;
  const map = dayMap(businessType, days);
  const rows = [...map.values()];
  const values = rows.map((r) => r.revenue);
  const baseline = values.slice(0, days - 12);
  const bMean = mean(baseline);
  const bSd = Math.sqrt(mean(baseline.map((v) => (v - bMean) ** 2))) || bMean * 0.15;

  // 1. unusual sales days in the last 12 days
  rows.slice(-12).forEach((r) => {
    const z = (r.revenue - bMean) / (bSd || 1);
    const changePct = bMean ? ((r.revenue - bMean) / bMean) * 100 : 0;
    if (Math.abs(z) >= 1.5 && Math.abs(changePct) >= 25) {
      const key = `sales-${businessType}-${r.d}`;
      const around = rows
        .filter((x) => Math.abs(new Date(x.d).getTime() - new Date(r.d).getTime()) <= 8 * 864e5)
        .map((x) => ({ date: x.d, value: round(x.revenue), flagged: x.d === r.d }));
      const weekday = new Date(`${r.d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' });
      const contributors: Row[] = [];
      const itemCompare = db
        .prepare(
          `SELECT bi.name, SUM(CASE WHEN substr(b.created_at,1,10) = ? THEN bi.qty ELSE 0 END) AS onDay,
                  SUM(CASE WHEN substr(b.created_at,1,10) <> ? THEN bi.qty ELSE 0 END) / 11.0 AS usualDay
             FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
            WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?
            GROUP BY bi.name ORDER BY (onDay - usualDay) ASC LIMIT 3`,
        )
        .all(r.d, r.d, businessType, shift(todayKey(), -11)) as Row[];
      itemCompare.forEach((it) => {
        if ((it.onDay ?? 0) < (it.usualDay ?? 0)) {
          contributors.push({
            label: it.name,
            evidence: `Sold ${round(it.onDay ?? 0)} on that day, against a usual ${round(it.usualDay ?? 0)} a day.`,
          });
        }
      });
      const billCount = db
        .prepare(`SELECT COUNT(*) AS c FROM bills WHERE business_type = ? AND substr(created_at,1,10) = ? AND status <> 'held'`)
        .get(businessType, r.d) as Row;
      contributors.push({
        label: 'Number of bills',
        evidence: `${billCount.c} bills were made on that ${weekday}. Your average for the past two months is ${round(mean(baseline.map((_, i) => rows[i].bills)))} a day.`,
      });
      const sameWeekday = rows.filter((x) => x.d !== r.d && new Date(`${x.d}T12:00:00`).getDay() === new Date(`${r.d}T12:00:00`).getDay());
      if (changePct < 0 && sameWeekday.length) {
        contributors.push({
          label: `Other ${weekday}s`,
          evidence: `Your other ${weekday} sales in the last two months averaged Rs ${round(mean(sameWeekday.map((x) => x.revenue))).toLocaleString('en-IN')}. A quiet shop, a short opening day or a road closure would look like this.`,
        });
      }
      const friendly = new Date(`${r.d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      out.push({
        key,
        kind: 'sales',
        title: changePct < 0 ? `Sales dropped on ${friendly}` : `Sales jumped on ${friendly}`,
        sentence: `${weekday} sales were Rs ${round(r.revenue).toLocaleString('en-IN')} - about ${Math.abs(round(changePct))}% ${changePct < 0 ? 'below' : 'above'} a usual day.`,
        date: r.d,
        changePct: round(changePct),
        severity: Math.abs(z) > 3 ? 'High' : 'Medium',
        series: around,
        contributors,
        status: statusFor(key),
        link: '/analytics',
      });
    }
  });

  // 2. expense spike by category, last 30 days vs previous 30
  const expFrom = shift(todayKey(), -59);
  const exp = db
    .prepare(
      `SELECT category,
              SUM(CASE WHEN substr(created_at,1,10) >= ? THEN amount ELSE 0 END) AS current,
              SUM(CASE WHEN substr(created_at,1,10) < ? THEN amount ELSE 0 END) AS previous
         FROM expenses WHERE business_type = ? AND substr(created_at,1,10) >= ?
        GROUP BY category`,
    )
    .all(shift(todayKey(), -29), shift(todayKey(), -29), businessType, expFrom) as Row[];
  [...exp]
    .filter((e) => (e.previous ?? 0) > 0 && (e.current ?? 0) > (e.previous ?? 0) * 1.35 && e.current - e.previous > 1200)
    .sort((a, b) => (b.current - b.previous) - (a.current - a.previous))
    .slice(0, 2)
    .forEach((e) => {
      const key = `expense-${businessType}-${e.category}`;
      const changePct = ((e.current - e.previous) / e.previous) * 100;
      const items = db
        .prepare(
          `SELECT category, amount, note, substr(created_at,1,10) AS d FROM expenses
            WHERE business_type = ? AND category = ? AND substr(created_at,1,10) >= ?
            ORDER BY amount DESC LIMIT 3`,
        )
        .all(businessType, e.category, shift(todayKey(), -35)) as Row[];
      out.push({
        key,
        kind: 'expense',
        title: `${e.category} cost more this month`,
        sentence: `You spent Rs ${round(e.current).toLocaleString('en-IN')} on ${e.category.toLowerCase()} in the last 30 days, about ${round(changePct)}% more than the 30 days before.`,
        date: items[0]?.d ?? todayKey(),
        changePct: round(changePct),
        severity: changePct > 80 ? 'High' : 'Medium',
        series: items
          .slice()
          .reverse()
          .map((it) => ({ date: it.d, value: round(it.amount), flagged: it.amount === items[0].amount })),
        contributors: items.map((it) => ({
          label: it.note || e.category,
          evidence: `Rs ${round(it.amount).toLocaleString('en-IN')} recorded on ${it.d}.`,
        })),
        status: statusFor(key),
        link: '/expenses',
      });
    });

  // 3. stock cover: items that sell faster than they can be replaced
  const cover = db
    .prepare(
      `SELECT p.id, p.name, p.stock, p.unit, p.low_stock,
              COALESCE(SUM(CASE WHEN b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ? THEN bi.qty ELSE 0 END),0) / 30.0 AS perDay
         FROM products p
         LEFT JOIN bill_items bi ON bi.product_id = p.id
         LEFT JOIN bills b ON b.id = bi.bill_id
        WHERE p.business_type = ? AND p.active = 1 AND p.stock > 0
        GROUP BY p.id HAVING perDay > 0.2 AND p.stock / perDay < 4
        ORDER BY p.stock / perDay ASC LIMIT 2`,
    )
    .all(shift(todayKey(), -29), businessType) as Row[];
  cover.forEach((p) => {
    const key = `stock-${businessType}-${p.id}`;
    const daily = round(p.perDay, 1);
    const daysLeft = round(p.stock / p.perDay, 1);
    const price = db.prepare('SELECT price, low_stock FROM products WHERE id = ?').get(p.id) as Row;
    out.push({
      key,
      kind: 'stock',
      title: `${p.name} may run out in ${Math.max(1, Math.floor(daysLeft))} days`,
      sentence: `You sell about ${daily} ${p.unit} a day and have ${round(p.stock)} left. At this pace the shelf is empty before the next restock.`,
      date: todayKey(),
      changePct: -round(clamp(100 - (daysLeft / 7) * 100, 0, 100)),
      severity: daysLeft < 2 ? 'High' : 'Medium',
      series: itemSeries(businessType, 14, p.id).map((s) => ({ date: s.date, value: round(s.qty, 1), flagged: false })),
      contributors: [
        { label: 'Stock on hand', evidence: `${round(p.stock)} ${p.unit}, against a reorder level of ${round(price.low_stock)}.` },
        { label: 'Sales pace', evidence: `${daily} ${p.unit} sold per day over the last 30 days.` },
      ],
      status: statusFor(key),
      link: '/stock',
    });
  });

  // show the two strongest unusual sales days, then the rest by date
  const sales = out
    .filter((a) => a.kind === 'sales')
    .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
    .slice(0, 2);
  const rest = out.filter((a) => a.kind !== 'sales');
  return [...sales, ...rest]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 6)
    .map((a, i) => ({ ...a, id: a.key, index: i }));
}

/* ------------------------------------------------------------------ */
/* what-if                                                             */
/* ------------------------------------------------------------------ */

export function whatIf(
  businessType: string,
  input: { priceChange: number; discountChange: number; marketingBudget: number; restockUnits: number; productId?: number; elasticity?: number; marketingLift?: number },
) {
  const settings = db.prepare('SELECT marketing_budget FROM settings WHERE id = 1').get() as Row;
  const baseBudget = settings?.marketing_budget ?? 3000;
  const days = 30;
  const stats = db
    .prepare(
      `SELECT SUM(bi.total) AS revenue, SUM(bi.qty) AS units, SUM(bi.qty * bi.cost) AS cogs
         FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
        WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?
        ${input.productId ? 'AND bi.product_id = ?' : ''}`,
    )
    .get(...[businessType, shift(todayKey(), -(days - 1)), ...(input.productId ? [input.productId] : [])]) as Row;
  const revenue = stats?.revenue ?? 0;
  const units = stats?.units ?? 0;
  const cogs = stats?.cogs ?? 0;
  const baseDiscount = db
    .prepare(
      `SELECT SUM(discount) AS d FROM bills WHERE business_type = ? AND status IN ('paid','credit') AND substr(created_at,1,10) >= ?`,
    )
    .get(businessType, shift(todayKey(), -(days - 1))) as Row;
  const discountNowPct = revenue ? ((baseDiscount?.d ?? 0) / revenue) * 100 : 0;

  const elasticity = input.elasticity ?? ELASTICITY[businessType] ?? -1.2;
  const marketingLift = input.marketingLift ?? 0.009;
  const priceFactor = 1 + input.priceChange / 100;
  const discountFactor = 1 - input.discountChange / 100;

  const unitsAfterPrice = units * (1 + (input.priceChange / 100) * elasticity);
  const unitsAfterDiscount = unitsAfterPrice * (1 + (input.discountChange / 100) * 1.8);
  const budgetDelta = input.marketingBudget - baseBudget;
  const marketingUplift = clamp((budgetDelta / 1000) * marketingLift, -0.12, 0.22);
  const unitsAfterMarketing = unitsAfterDiscount * (1 + marketingUplift);
  const unitCost = units ? cogs / units : 0;
  const unitPrice = units ? revenue / units : 0;

  const restockRecovered = input.restockUnits * 0.42;
  const unitsAfter = unitsAfterMarketing + restockRecovered;
  const revenueAfter = unitsAfter * unitPrice * priceFactor * discountFactor;
  const cogsAfter = (unitsAfterMarketing * unitCost) + restockRecovered * unitCost;
  const profitAfter = revenueAfter - cogsAfter - input.marketingBudget;
  const profitNow = revenue - cogs - baseBudget;

  const assumptions = [
    `Price change of ${input.priceChange > 0 ? '+' : ''}${input.priceChange}% assumes every 1% price rise reduces units by about ${Math.abs(round(elasticity, 1))}%. This is a rule of thumb, not measured from your shop.`,
    `Extra discount of ${input.discountChange} percentage points assumes about 1.8% more units sold per point.`,
    `Marketing of Rs ${input.marketingBudget.toLocaleString('en-IN')} against your usual Rs ${baseBudget.toLocaleString('en-IN')} assumes about ${(marketingLift * 100).toFixed(1)}% more sales per extra Rs 1,000, capped at 22%.`,
    input.restockUnits > 0
      ? `${input.restockUnits} extra units are assumed to recover sales you are currently losing on low stock (about 42% would have sold within the month).`
      : 'No restock was added, so stockouts stay as they are.',
    'Festivals, competitors and weather are not included. Costs stay at the last 30 days.',
  ];

  return {
    now: { revenue: round(revenue), profit: round(profitNow), units: round(units) },
    after: { revenue: round(revenueAfter), profit: round(profitAfter), units: round(unitsAfter) },
    delta: {
      revenue: round(revenueAfter - revenue),
      profit: round(profitAfter - profitNow),
      units: round(unitsAfter - units),
    },
    inputs: { ...input, baseBudget, discountNowPct: round(discountNowPct, 1) },
    assumptions,
    confidence: units > 200 ? 'Fair' : 'Low',
  };
}

/* ------------------------------------------------------------------ */
/* suggestions                                                         */
/* ------------------------------------------------------------------ */

export function suggestions(businessType: string) {
  const out: Row[] = [];
  const state = (key: string) => {
    const row = db.prepare('SELECT status FROM suggestion_state WHERE key = ?').get(key) as Row | undefined;
    return row?.status ?? 'open';
  };
  const days = 30;
  const from = shift(todayKey(), -(days - 1));

  const low = db
    .prepare(
      `SELECT p.id, p.name, p.stock, p.low_stock, p.unit, p.cost, p.price,
              COALESCE((SELECT SUM(bi.qty) FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
                        WHERE bi.product_id = p.id AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?),0) / 30.0 AS perDay
         FROM products p WHERE p.business_type = ? AND p.active = 1 AND p.stock <= p.low_stock * 1.4
        ORDER BY perDay DESC LIMIT 2`,
    )
    .all(from, businessType) as Row[];
  low.forEach((p) => {
    const key = `reorder-${p.id}`;
    const qty = Math.max(6, Math.ceil((p.perDay || 1) * 21));
    out.push({
      key,
      title: `Reorder ${p.name}`,
      why: `You have ${round(p.stock)} ${p.unit} left and sell about ${round(p.perDay, 1)} a day. Three weeks of cover is ${qty} ${p.unit}.`,
      impactLow: round(qty * p.price * 0.55),
      impactHigh: round(qty * p.price * 0.85),
      effort: 'Low',
      confidence: p.perDay > 2 ? 'Good' : 'Fair',
      cta: 'Create purchase',
      link: '/purchases/new',
      status: state(key),
    });
  });

  const creditRows = db
    .prepare(
      `SELECT c.id,
              SUM(b.total) - COALESCE((SELECT SUM(cp.amount) FROM customer_payments cp WHERE cp.customer_id = c.id),0) AS due
         FROM customers c JOIN bills b ON b.customer_id = c.id AND b.payment = 'credit' AND b.status = 'credit'
        WHERE c.business_type = ?
        GROUP BY c.id HAVING due > 0`,
    )
    .all(businessType) as Row[];
  const credit = { people: creditRows.length, due: creditRows.reduce((s, r) => s + r.due, 0) };
  if (credit?.people) {
    const key = 'credit-reminder';
    out.push({
      key,
      title: 'Send a credit reminder before Friday',
      why: `${credit.people} customers still owe money. Reminders sent in the evening are usually paid within a week.`,
      impactLow: round((credit.due ?? 0) * 0.25),
      impactHigh: round((credit.due ?? 0) * 0.55),
      effort: 'Low',
      confidence: 'Fair',
      cta: 'Open customers',
      link: '/customers',
      status: state(key),
    });
  }

  const slow = db
    .prepare(
      `SELECT p.id, p.name, p.stock, p.price,
              COALESCE(SUM(bi.qty),0) AS sold
         FROM products p LEFT JOIN bill_items bi ON bi.product_id = p.id
         LEFT JOIN bills b ON b.id = bi.bill_id AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?
        WHERE p.business_type = ? AND p.stock > 0
        GROUP BY p.id HAVING sold < 6 AND p.stock > 5
        ORDER BY p.stock DESC LIMIT 1`,
    )
    .all(from, businessType) as Row[];
  slow.forEach((p) => {
    const key = `slow-${p.id}`;
    out.push({
      key,
      title: `Bundle ${p.name} with a fast seller`,
      why: `Only ${round(p.sold)} sold in 30 days, while ${round(p.stock)} sit in stock. A small bundle turns shelf space back into cash without cutting the listed price.`,
      impactLow: round(p.price * 4),
      impactHigh: round(p.price * 9),
      effort: 'Medium',
      confidence: 'Fair',
      cta: 'Open item',
      link: `/items/${p.id}`,
      status: state(key),
    });
  });

  const best = db
    .prepare(
      `SELECT CAST(strftime('%w', created_at) AS INTEGER) AS wd, SUM(total) AS revenue
         FROM bills WHERE business_type = ? AND status IN ('paid','credit') AND substr(created_at,1,10) >= ?
        GROUP BY wd ORDER BY revenue DESC LIMIT 1`,
    )
    .get(businessType, shift(todayKey(), -55)) as Row;
  if (best) {
    const key = 'best-day-post';
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    out.push({
      key,
      title: `Post your offer on ${names[best.wd]} morning`,
      why: `${names[best.wd]} is your strongest sales day. A post the same morning reaches people while they are already deciding where to go.`,
      impactLow: 900,
      impactHigh: 2600,
      effort: 'Low',
      confidence: 'Fair',
      cta: 'Draft a post',
      link: '/marketing',
      status: state(key),
    });
  }

  const expiring = db
    .prepare(
      `SELECT id, name, expiry, stock, price FROM products
        WHERE business_type = ? AND expiry IS NOT NULL AND stock > 0
          AND expiry <= date('now', '+120 day') ORDER BY expiry ASC LIMIT 1`,
    )
    .get(businessType) as Row;
  if (expiring) {
    const key = `expiry-${expiring.id}`;
    out.push({
      key,
      title: `Plan a small discount for ${expiring.name}`,
      why: `This batch expires on ${expiring.expiry} and ${round(expiring.stock)} are still on the shelf. A 10% discount now is cheaper than writing the stock off.`,
      impactLow: round(expiring.stock * expiring.price * 0.35),
      impactHigh: round(expiring.stock * expiring.price * 0.75),
      effort: 'Low',
      confidence: 'Good',
      cta: 'Open item',
      link: `/items/${expiring.id}`,
      status: state(key),
    });
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* analytics + reports                                                 */
/* ------------------------------------------------------------------ */

export function analytics(businessType: string, days: number) {
  const current = seriesFor(businessType, days);
  const previous = seriesFor(businessType, days * 2).slice(0, days);
  const sum = (arr: Row[], field: string) => arr.reduce((s, r) => s + (r[field] ?? 0), 0);
  const expFrom = shift(todayKey(), -(days - 1));
  const expPrevFrom = shift(todayKey(), -(days * 2 - 1));
  const expensesNow = (db
    .prepare(`SELECT SUM(amount) AS a FROM expenses WHERE business_type = ? AND substr(created_at,1,10) >= ?`)
    .get(businessType, expFrom) as Row)?.a ?? 0;
  const expensesPrev = (db
    .prepare(`SELECT SUM(amount) AS a FROM expenses WHERE business_type = ? AND substr(created_at,1,10) >= ? AND substr(created_at,1,10) < ?`)
    .get(businessType, expPrevFrom, expFrom) as Row)?.a ?? 0;

  const weekday = db
    .prepare(
      `SELECT CAST(strftime('%w', created_at) AS INTEGER) AS wd, SUM(total) AS revenue, COUNT(*) AS bills
         FROM bills WHERE business_type = ? AND status IN ('paid','credit') AND substr(created_at,1,10) >= ?
        GROUP BY wd ORDER BY wd`,
    )
    .all(businessType, expFrom) as Row[];

  const byCategory = db
    .prepare(
      `SELECT COALESCE(c.name, 'Uncategorised') AS name, SUM(bi.total) AS revenue, SUM(bi.qty * bi.cost) AS cogs
         FROM bill_items bi
         JOIN bills b ON b.id = bi.bill_id
         LEFT JOIN products p ON p.id = bi.product_id
         LEFT JOIN categories c ON c.id = p.category_id
        WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?
        GROUP BY c.name ORDER BY revenue DESC`,
    )
    .all(businessType, expFrom) as Row[];

  const topItems = db
    .prepare(
      `SELECT bi.name, SUM(bi.qty) AS qty, SUM(bi.total) AS revenue, SUM(bi.qty * (bi.price - bi.cost)) AS profit
         FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
        WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?
        GROUP BY bi.name ORDER BY revenue DESC LIMIT 8`,
    )
    .all(businessType, expFrom) as Row[];

  const payments = db
    .prepare(
      `SELECT payment, SUM(total) AS amount, COUNT(*) AS bills FROM bills
        WHERE business_type = ? AND status IN ('paid','credit') AND substr(created_at,1,10) >= ?
        GROUP BY payment`,
    )
    .all(businessType, expFrom) as Row[];

  const revenue = sum(current, 'revenue');
  const prevRevenue = sum(previous, 'revenue');
  const cogs = db
    .prepare(
      `SELECT SUM(bi.qty * bi.cost) AS c FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
        WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= ?`,
    )
    .get(businessType, expFrom) as Row;
  const profit = revenue - (cogs?.c ?? 0) - expensesNow;

  return {
    range: { days, from: expFrom, to: todayKey() },
    kpis: {
      revenue: round(revenue),
      revenuePrev: round(prevRevenue),
      revenueChangePct: prevRevenue ? round(((revenue - prevRevenue) / prevRevenue) * 100, 1) : 0,
      bills: current.reduce((s, r) => s + r.bills, 0),
      avgBill: round(revenue / Math.max(1, current.reduce((s, r) => s + r.bills, 0))),
      grossProfit: round(revenue - (cogs?.c ?? 0)),
      expenses: round(expensesNow),
      expensesPrev: round(expensesPrev),
      netProfit: round(profit),
      marginPct: revenue ? round((profit / revenue) * 100, 1) : 0,
    },
    series: current,
    weekday: weekday.map((w) => ({ weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][w.wd], revenue: round(w.revenue), bills: w.bills })),
    categories: byCategory.map((c) => ({ name: c.name, revenue: round(c.revenue), profit: round(c.revenue - (c.cogs ?? 0)) })),
    topItems: topItems.map((t) => ({ name: t.name, qty: round(t.qty, 1), revenue: round(t.revenue), profit: round(t.profit) })),
    payments: payments.map((p) => ({ payment: p.payment, amount: round(p.amount), bills: p.bills })),
  };
}

export function report(businessType: string, from: string, to: string) {
  const sales = db
    .prepare(
      `SELECT substr(created_at,1,10) AS date, COUNT(*) AS bills, SUM(total) AS revenue, SUM(discount) AS discount, SUM(vat) AS vat
         FROM bills WHERE business_type = ? AND status IN ('paid','credit') AND substr(created_at,1,10) BETWEEN ? AND ?
        GROUP BY date ORDER BY date`,
    )
    .all(businessType, from, to) as Row[];
  const cogs = (db
    .prepare(
      `SELECT SUM(bi.qty * bi.cost) AS c FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
        WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) BETWEEN ? AND ?`,
    )
    .get(businessType, from, to) as Row)?.c ?? 0;
  const purchases = db
    .prepare(
      `SELECT substr(created_at,1,10) AS date, ref, total, paid, status FROM purchases
        WHERE business_type = ? AND substr(created_at,1,10) BETWEEN ? AND ? ORDER BY created_at DESC`,
    )
    .all(businessType, from, to) as Row[];
  const expenses = db
    .prepare(
      `SELECT category, SUM(amount) AS amount FROM expenses
        WHERE business_type = ? AND substr(created_at,1,10) BETWEEN ? AND ? GROUP BY category ORDER BY amount DESC`,
    )
    .all(businessType, from, to) as Row[];
  const byCategory = db
    .prepare(
      `SELECT COALESCE(c.name,'Uncategorised') AS name, SUM(bi.total) AS revenue, SUM(bi.qty) AS qty, SUM(bi.qty * bi.cost) AS cogs
         FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
         LEFT JOIN products p ON p.id = bi.product_id LEFT JOIN categories c ON c.id = p.category_id
        WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) BETWEEN ? AND ?
        GROUP BY c.name ORDER BY revenue DESC`,
    )
    .all(businessType, from, to) as Row[];
  const stock = db
    .prepare(`SELECT COUNT(*) AS items, SUM(stock * cost) AS value, SUM(CASE WHEN stock <= low_stock THEN 1 ELSE 0 END) AS lowCount
                FROM products WHERE business_type = ? AND active = 1`)
    .get(businessType) as Row;

  const revenue = sales.reduce((s, r) => s + (r.revenue ?? 0), 0);
  const expenseTotal = expenses.reduce((s, e) => s + (e.amount ?? 0), 0);
  const purchaseTotal = purchases.reduce((s, p) => s + (p.total ?? 0), 0);

  return {
    range: { from, to },
    summary: {
      revenue: round(revenue),
      bills: sales.reduce((s, r) => s + (r.bills ?? 0), 0),
      cogs: round(cogs),
      grossProfit: round(revenue - cogs),
      expenses: round(expenseTotal),
      netProfit: round(revenue - cogs - expenseTotal),
      purchases: round(purchaseTotal),
      vatCollected: round(sales.reduce((s, r) => s + (r.vat ?? 0), 0)),
      stockValue: round(stock?.value ?? 0),
      lowStock: stock?.lowCount ?? 0,
      items: stock?.items ?? 0,
    },
    sales: sales.map((s) => ({ date: s.date, bills: s.bills, revenue: round(s.revenue), vat: round(s.vat) })),
    byCategory: byCategory.map((c) => ({ name: c.name, revenue: round(c.revenue), qty: round(c.qty, 1), profit: round(c.revenue - (c.cogs ?? 0)) })),
    expenses: expenses.map((e) => ({ category: e.category, amount: round(e.amount) })),
    purchases: purchases.map((p) => ({ date: p.date, ref: p.ref, total: round(p.total), paid: round(p.paid), status: p.status })),
  };
}
