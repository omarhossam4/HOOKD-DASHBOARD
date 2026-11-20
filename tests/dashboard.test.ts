import { describe, expect, it } from "vitest";
import { buildDashboard, defaultRange, weekStart } from "../lib/dashboard";
import type { Deal } from "../lib/types";

function deal(date: string, price: number, extra: Partial<Deal> = {}): Deal {
  return {
    dealId: `D-${date}-${price}`, createdAt: "", dealDate: date, brandName: "B", package: "Starter", videos: 3,
    packagePrice: price, itemsReceived: 0, creatorsCount: 1, creatorsCost: price / 2, deliveryCost: 0,
    profit: price / 2, commissionPct: 0, commissionAmount: 0, netProfit: price / 2, flexShare: price / 4,
    dalyShare: price / 4, notes: "",
    creators: [{ dealId: "x", dealDate: date, brandName: "B", creatorName: "Karam", creatorPrice: price / 2, deliveryCost: 0 }],
    ...extra,
  };
}

describe("weekStart (Saturday)", () => {
  it("maps any day to the preceding Saturday", () => {
    expect(weekStart("2026-11-14", 6)).toBe("2026-11-14"); // Saturday
    expect(weekStart("2026-11-18", 6)).toBe("2026-11-14"); // Wednesday
    expect(weekStart("2026-11-20", 6)).toBe("2026-11-14"); // Friday
    expect(weekStart("2026-11-21", 6)).toBe("2026-11-21"); // next Saturday
  });
  it("respects a different start day (Monday)", () => {
    expect(weekStart("2026-11-18", 1)).toBe("2026-11-16");
  });
});

describe("defaultRange", () => {
  it("covers 12 weeks / 12 months", () => {
    const w = buildDashboard([], { granularity: "week", ...defaultRange("week", "2026-11-18", 6), startDay: 6 });
    const m = buildDashboard([], { granularity: "month", ...defaultRange("month", "2026-11-18") });
    expect(w.periods).toHaveLength(12);
    expect(m.periods).toHaveLength(12);
    expect(m.periods[0].key).toBe("2025-12-01");
    expect(m.periods.at(-1)?.key).toBe("2026-11-01");
  });
});

describe("buildDashboard", () => {
  const deals = [
    deal("2026-11-02", 1000), deal("2026-11-09", 2000), deal("2026-11-16", 3000), deal("2026-11-17", 1000),
  ];
  const opts = { granularity: "week" as const, from: "2026-10-24", to: "2026-11-18", startDay: 6 };

  it("buckets deals into Saturday-start weeks and zero-fills gaps", () => {
    const d = buildDashboard(deals, opts);
    expect(d.periods.map((p) => p.key)).toEqual(["2026-10-24", "2026-10-31", "2026-11-07", "2026-11-14"]);
    expect(d.periods.map((p) => p.revenue)).toEqual([0, 1000, 2000, 4000]);
    expect(d.periods.map((p) => p.deals)).toEqual([0, 1, 1, 2]);
  });

  it("computes growth vs previous period, average deal value and scaling", () => {
    const d = buildDashboard(deals, opts);
    expect(d.current?.revenue).toBe(4000);
    expect(d.growth.revenue).toBe(100);
    expect(d.avgDealValue).toBe(1750);
    expect(d.scaling).toEqual({ isScaling: true, streak: 3 });
  });

  it("returns null growth when the previous period is zero, and not scaling when revenue falls", () => {
    const d = buildDashboard([deal("2026-11-16", 500)], opts);
    expect(d.growth.revenue).toBeNull();
    const falling = buildDashboard([deal("2026-11-02", 3000), deal("2026-11-16", 100)], opts);
    expect(falling.scaling.isScaling).toBe(false);
  });

  it("aggregates package revenue, payouts and margin", () => {
    const d = buildDashboard(deals, opts);
    expect(d.byPackage).toEqual([{ package: "Starter", revenue: 7000, deals: 4 }]);
    expect(d.payouts.totals.Karam).toBe(3500);
    expect(d.payouts.grandTotal).toBe(3500);
    expect(d.current?.margin).toBe(50);
  });

  it("ignores deals outside the range", () => {
    const d = buildDashboard([deal("2025-01-01", 9999)], opts);
    expect(d.byPackage).toEqual([]);
    expect(d.periods.every((p) => p.revenue === 0)).toBe(true);
  });
});
