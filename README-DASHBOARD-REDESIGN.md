# ByaparIQ dashboard redesign

## What changed

The home dashboard has been rebuilt as an executive business overview rather than a stack of generic KPI cards.

- Four compact metric cards: revenue, estimated profit, operating expenses and low-stock items.
- A dark, high-contrast 14-day revenue performance panel with week-over-week comparison, daily average and best day.
- A Business Intelligence panel that generates explainable observations from the existing `/api/home` response.
- Quick workflow tiles for expenses, purchases, item creation and invoices.
- Ranked top-performing items with relative revenue bars.
- A recent transactions table and a dedicated action centre for operational alerts.
- Responsive grids for phone, tablet and desktop widths.

## Insight calculations

All dashboard insights use data already returned by `/api/home`; no fabricated or external values are added.

- Weekly movement compares the sum of the latest 7 daily revenue values with the previous 7 daily values.
- Daily average is the 14-day revenue total divided by the number of returned daily observations.
- Best day is the highest revenue observation in the returned 14-day series.
- Today's profit contribution is `today.profit / today.sales * 100`, shown only when sales are greater than zero.
- Stock and operational alerts use the existing `today.lowStock` and `attention` fields.

These are operational indicators, not financial forecasts. The dashboard labels profit as estimated and notes that the insights are indicative.

## Run locally

```bash
npm install
npm run dev
```

The dependency installation and browser rendering were not verified in this environment. The updated TSX file passed TypeScript transpilation syntax diagnostics.
