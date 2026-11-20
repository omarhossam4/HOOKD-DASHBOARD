/** Pure aggregation for the dashboards. No I/O. */
import { round2 } from "./calc";
import { WEEK_START_DAY } from "./config";
import type { Deal } from "./types";

export type Granularity = "week" | "month";

const DAY = 86_400_000;
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toISO = (d: Date) => d.toISOString().slice(0, 10);

/** First day of the week containing `iso`, using the configured start day. */
export function weekStart(iso: string, startDay = WEEK_START_DAY): string {
  const d = toDate(iso);
  const diff = (d.getUTCDay() - startDay + 7) % 7;
  return toISO(new Date(d.getTime() - diff * DAY));
}

export function periodStart(iso: string, g: Granularity, startDay = WEEK_START_DAY): string {
  return g === "week" ? weekStart(iso, startDay) : `${iso.slice(0, 7)}-01`;
}

function nextPeriod(start: string, g: Granularity): string {
  const d = toDate(start);
  if (g === "week") return toISO(new Date(d.getTime() + 7 * DAY));
  return toISO(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)));
}

function prevPeriod(start: string, g: Granularity): string {
  const d = toDate(start);
  if (g === "week") return toISO(new Date(d.getTime() - 7 * DAY));
  return toISO(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function periodLabel(start: string, g: Granularity): string {
  const d = toDate(start);
  if (g === "month") return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** Default range: the last 12 weeks / months ending today. */
export function defaultRange(g: Granularity, today: string, startDay = WEEK_START_DAY) {
  let start = periodStart(today, g, startDay);
  for (let i = 0; i < 11; i++) start = prevPeriod(start, g);
  return { from: start, to: today };
}

export interface PeriodRow {
  key: string; // period start date (YYYY-MM-DD)
  label: string;
  revenue: number;
  deals: number;
  creatorsCost: number;
  deliveryCost: number;
  profit: number;
  commission: number;
  netProfit: number;
  flex: number;
  daly: number;
  margin: number | null; // % profit / revenue
}

export interface Growth {
  revenue: number | null;
  profit: number | null;
  commission: number | null;
  netProfit: number | null;
  flex: number | null;
  daly: number | null;
}

export interface DashboardData {
  granularity: Granularity;
  from: string;
  to: string;
  periods: PeriodRow[];
  current: PeriodRow | null;
  previous: PeriodRow | null;
  growth: Growth;
  avgDealValue: number;
  scaling: { isScaling: boolean; streak: number };
  byPackage: { package: string; revenue: number; deals: number }[];
  payouts: {
    creators: string[];
    rows: { key: string; label: string; total: number; byCreator: Record<string, number> }[];
    totals: Record<string, number>;
    grandTotal: number;
  };
}

function pctChange(cur: number, prev: number): number | null {
  if (!prev) return null;
  return round2(((cur - prev) / Math.abs(prev)) * 100);
}

const empty = (key: string, label: string): PeriodRow => ({
  key, label, revenue: 0, deals: 0, creatorsCost: 0, deliveryCost: 0,
  profit: 0, commission: 0, netProfit: 0, flex: 0, daly: 0, margin: null,
});

export function buildDashboard(
  deals: Deal[],
  opts: { granularity: Granularity; from: string; to: string; startDay?: number },
): DashboardData {
  const { granularity: g, from, to, startDay = WEEK_START_DAY } = opts;
  const first = periodStart(from, g, startDay);
  const last = periodStart(to, g, startDay);

  // Every period in range, even empty ones, so charts show gaps as zero.
  const map = new Map<string, PeriodRow>();
  for (let p = first, guard = 0; p <= last && guard < 600; p = nextPeriod(p, g), guard++) {
    map.set(p, empty(p, periodLabel(p, g)));
  }

  const pkgMap = new Map<string, { package: string; revenue: number; deals: number }>();
  const payoutMap = new Map<string, Map<string, number>>(); // period -> creator -> amount
  const creatorTotals = new Map<string, number>();
  let rangeRevenue = 0;
  let rangeDeals = 0;

  for (const d of deals) {
    if (d.dealDate < from || d.dealDate > to) continue;
    const row = map.get(periodStart(d.dealDate, g, startDay));
    if (!row) continue;
    row.revenue += d.packagePrice;
    row.deals += 1;
    row.creatorsCost += d.creatorsCost;
    row.deliveryCost += d.deliveryCost;
    row.profit += d.profit;
    row.commission += d.commissionAmount;
    row.netProfit += d.netProfit;
    row.flex += d.flexShare;
    row.daly += d.dalyShare;
    rangeRevenue += d.packagePrice;
    rangeDeals += 1;

    const p = pkgMap.get(d.package) ?? { package: d.package, revenue: 0, deals: 0 };
    p.revenue += d.packagePrice;
    p.deals += 1;
    pkgMap.set(d.package, p);

    const per = payoutMap.get(row.key) ?? new Map<string, number>();
    for (const c of d.creators) {
      per.set(c.creatorName, (per.get(c.creatorName) ?? 0) + c.creatorPrice);
      creatorTotals.set(c.creatorName, (creatorTotals.get(c.creatorName) ?? 0) + c.creatorPrice);
    }
    payoutMap.set(row.key, per);
  }

  const periods = [...map.values()].map((r) => ({
    ...r,
    revenue: round2(r.revenue),
    creatorsCost: round2(r.creatorsCost),
    deliveryCost: round2(r.deliveryCost),
    profit: round2(r.profit),
    commission: round2(r.commission),
    netProfit: round2(r.netProfit),
    flex: round2(r.flex),
    daly: round2(r.daly),
    margin: r.revenue ? round2((r.profit / r.revenue) * 100) : null,
  }));

  const current = periods.at(-1) ?? null;
  const previous = periods.length > 1 ? periods[periods.length - 2] : null;
  const g0 = (k: keyof PeriodRow) =>
    current && previous ? pctChange(current[k] as number, previous[k] as number) : null;

  // "Scaling" = revenue rose three periods in a row (needs 4 data points).
  let streak = 0;
  for (let i = periods.length - 1; i > 0 && periods[i].revenue > periods[i - 1].revenue; i--) streak++;

  const creators = [...creatorTotals.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
  const payoutRows = periods.map((p) => {
    const per = payoutMap.get(p.key) ?? new Map<string, number>();
    const byCreator: Record<string, number> = {};
    let total = 0;
    for (const c of creators) {
      const v = round2(per.get(c) ?? 0);
      byCreator[c] = v;
      total += v;
    }
    return { key: p.key, label: p.label, total: round2(total), byCreator };
  });
  const totals: Record<string, number> = {};
  for (const c of creators) totals[c] = round2(creatorTotals.get(c) ?? 0);

  return {
    granularity: g,
    from,
    to,
    periods,
    current,
    previous,
    growth: {
      revenue: g0("revenue"),
      profit: g0("profit"),
      commission: g0("commission"),
      netProfit: g0("netProfit"),
      flex: g0("flex"),
      daly: g0("daly"),
    },
    avgDealValue: rangeDeals ? round2(rangeRevenue / rangeDeals) : 0,
    scaling: { isScaling: streak >= 3, streak },
    byPackage: [...pkgMap.values()].map((p) => ({ ...p, revenue: round2(p.revenue) })).sort((a, b) => b.revenue - a.revenue),
    payouts: {
      creators,
      rows: payoutRows,
      totals,
      grandTotal: round2([...creatorTotals.values()].reduce((s, v) => s + v, 0)),
    },
  };
}
