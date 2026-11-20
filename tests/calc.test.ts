import { describe, expect, it } from "vitest";
import { buildDeal, computeTotals, isValidISODate, makeDealId, round2, validateCreatorCount } from "../lib/calc";
import { ValidationError } from "../lib/errors";
import type { DealInput, Package } from "../lib/types";

const growth: Package = { package: "Growth", videos: 6, minCreators: 2, maxCreators: 2, price: 6600 };
const performance: Package = { package: "Performance", videos: 12, minCreators: 3, maxCreators: 4, price: 11400 };

describe("computeTotals", () => {
  it("calculates profit, commission, net and 50/50 split", () => {
    const t = computeTotals({
      packagePrice: 6600,
      creators: [
        { price: 1500, delivery: 100 },
        { price: 1500, delivery: 100 },
      ],
      commissionPct: 18,
    });
    expect(t.creatorsCost).toBe(3000);
    expect(t.deliveryCost).toBe(200);
    expect(t.profit).toBe(3400);
    expect(t.commissionAmount).toBe(612);
    expect(t.netProfit).toBe(2788);
    expect(t.flexShare).toBe(1394);
    expect(t.dalyShare).toBe(1394);
  });

  it("handles negative profit (commission is negative too, shares still sum to net)", () => {
    const t = computeTotals({ packagePrice: 3300, creators: [{ price: 4000, delivery: 0 }], commissionPct: 18 });
    expect(t.profit).toBe(-700);
    expect(t.flexShare + t.dalyShare).toBeCloseTo(t.netProfit, 2);
  });

  it("keeps flex + daly exactly equal to net when it does not split evenly", () => {
    const t = computeTotals({ packagePrice: 100.01, creators: [], commissionPct: 0 });
    expect(round2(t.flexShare + t.dalyShare)).toBe(t.netProfit);
  });

  it("treats blanks / NaN as zero", () => {
    const t = computeTotals({ packagePrice: 1000, creators: [{ price: NaN, delivery: undefined as unknown as number }], commissionPct: NaN });
    expect(t.profit).toBe(1000);
    expect(t.netProfit).toBe(1000);
  });

  it("0% commission passes everything to net", () => {
    expect(computeTotals({ packagePrice: 500, creators: [], commissionPct: 0 }).netProfit).toBe(500);
  });
});

describe("validateCreatorCount", () => {
  it("enforces exact counts", () => {
    expect(validateCreatorCount(growth, 2)).toBeNull();
    expect(validateCreatorCount(growth, 1)).toMatch(/exactly 2/);
    expect(validateCreatorCount(growth, 3)).not.toBeNull();
  });
  it("enforces ranges", () => {
    expect(validateCreatorCount(performance, 3)).toBeNull();
    expect(validateCreatorCount(performance, 4)).toBeNull();
    expect(validateCreatorCount(performance, 2)).toMatch(/3 to 4/);
    expect(validateCreatorCount(performance, 5)).not.toBeNull();
  });
});

describe("isValidISODate", () => {
  it("accepts real dates only", () => {
    expect(isValidISODate("2026-11-18")).toBe(true);
    expect(isValidISODate("2026-02-30")).toBe(false);
    expect(isValidISODate("18/11/2026")).toBe(false);
  });
});

describe("buildDeal", () => {
  const input: DealInput = {
    dealDate: "2026-11-18",
    brandName: "  Acme ",
    package: "Growth",
    itemsReceived: 4,
    commissionPct: 18,
    creators: [
      { name: "Karam", price: 1500, delivery: 100 },
      { name: "Ziad", price: 1500, delivery: 100 },
    ],
  };
  const meta = { dealId: "D-20261118-ABCD", createdAt: "2026-11-18T10:00:00.000Z" };

  it("recomputes everything from the package price, ignoring client numbers", () => {
    const d = buildDeal({ ...input, ...({ packagePrice: 999999, profit: 1 } as object) }, growth, meta);
    expect(d.packagePrice).toBe(6600);
    expect(d.videos).toBe(6);
    expect(d.profit).toBe(3400);
    expect(d.brandName).toBe("Acme");
    expect(d.creatorsCount).toBe(2);
    expect(d.creators).toHaveLength(2);
    expect(d.creators[0]).toMatchObject({ dealId: meta.dealId, brandName: "Acme", creatorName: "Karam" });
  });

  it("rejects wrong creator count, duplicates, bad commission and unknown package", () => {
    expect(() => buildDeal({ ...input, creators: [input.creators[0]] }, growth, meta)).toThrow(ValidationError);
    expect(() => buildDeal({ ...input, creators: [input.creators[0], { ...input.creators[0], name: "karam" }] }, growth, meta)).toThrow(/twice/);
    expect(() => buildDeal({ ...input, commissionPct: 120 }, growth, meta)).toThrow(ValidationError);
    expect(() => buildDeal(input, undefined, meta)).toThrow(ValidationError);
    expect(() => buildDeal({ ...input, brandName: " " }, growth, meta)).toThrow(/Brand/);
    expect(() => buildDeal({ ...input, creators: [{ name: "A", price: -5, delivery: 0 }, input.creators[1]] }, growth, meta)).toThrow(ValidationError);
  });
});

describe("makeDealId", () => {
  it("formats D-YYYYMMDD-XXXX", () => {
    expect(makeDealId("2026-11-18", () => "K7Q2")).toBe("D-20261118-K7Q2");
  });
});
