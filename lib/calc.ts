/**
 * All money math lives here. Pure functions only (no I/O) so it can be shared
 * by the browser (live preview) and the server (authoritative calculation).
 */
import { ValidationError } from "./errors";
import type { CreatorInput, Deal, DealCreator, DealInput, Package, Totals } from "./types";

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function safe(n: unknown): number {
  const x = typeof n === "number" ? n : Number(n);
  return Number.isFinite(x) ? x : 0;
}

export function computeTotals(args: {
  packagePrice: number;
  creators: Pick<CreatorInput, "price" | "delivery">[];
  commissionPct: number;
}): Totals {
  const revenue = round2(safe(args.packagePrice));
  const creatorsCost = round2(args.creators.reduce((s, c) => s + safe(c.price), 0));
  const deliveryCost = round2(args.creators.reduce((s, c) => s + safe(c.delivery), 0));
  const profit = round2(revenue - creatorsCost - deliveryCost);
  const commissionAmount = round2(profit * (safe(args.commissionPct) / 100));
  const netProfit = round2(profit - commissionAmount);
  const flexShare = round2(netProfit / 2);
  const dalyShare = round2(netProfit - flexShare); // keeps flex + daly == net exactly
  return { revenue, creatorsCost, deliveryCost, profit, commissionAmount, netProfit, flexShare, dalyShare };
}

/** Returns an error message if `count` is not allowed for the package, else null. */
export function validateCreatorCount(
  pkg: Pick<Package, "package" | "minCreators" | "maxCreators">,
  count: number,
): string | null {
  const { minCreators: min, maxCreators: max } = pkg;
  if (count >= min && count <= max) return null;
  const need = min === max ? `exactly ${min}` : `${min} to ${max}`;
  return `${pkg.package} needs ${need} creator${max === 1 ? "" : "s"} (you selected ${count}).`;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidISODate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function requireMoney(v: unknown, label: string): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n < 0) throw new ValidationError(`${label} must be a number of 0 or more.`);
  return n;
}

/** Throws ValidationError on bad input. Returns a cleaned copy. */
export function validateDealInput(input: DealInput, pkg: Package | undefined): DealInput {
  const brandName = String(input.brandName ?? "").trim();
  if (!brandName) throw new ValidationError("Brand name is required.");
  if (!isValidISODate(String(input.dealDate ?? ""))) throw new ValidationError("Deal date is invalid.");
  if (!pkg) throw new ValidationError(`Unknown package "${input.package}".`);
  if (!Array.isArray(input.creators)) throw new ValidationError("Creators are required.");

  const countError = validateCreatorCount(pkg, input.creators.length);
  if (countError) throw new ValidationError(countError);

  const seen = new Set<string>();
  const creators = input.creators.map((c, i) => {
    const name = String(c.name ?? "").trim();
    if (!name) throw new ValidationError(`Creator #${i + 1} needs a name.`);
    const key = name.toLowerCase();
    if (seen.has(key)) throw new ValidationError(`Creator "${name}" is listed twice.`);
    seen.add(key);
    return {
      name,
      price: requireMoney(c.price, `${name}'s price`),
      delivery: requireMoney(c.delivery, `${name}'s delivery cost`),
    };
  });

  const commissionPct = Number(input.commissionPct);
  if (!Number.isFinite(commissionPct) || commissionPct < 0 || commissionPct > 100)
    throw new ValidationError("Commission % must be between 0 and 100.");

  const packagePrice =
    input.packagePrice === undefined || input.packagePrice === null
      ? pkg.price
      : requireMoney(input.packagePrice, "Deal price");

  let videos = pkg.videos;
  if (input.videos !== undefined && input.videos !== null) {
    videos = Number(input.videos);
    if (!Number.isInteger(videos) || videos < 0) throw new ValidationError("Number of videos must be a whole number of 0 or more.");
  }

  return {
    dealDate: input.dealDate,
    brandName,
    package: pkg.package,
    packagePrice,
    videos,
    itemsReceived: requireMoney(input.itemsReceived ?? 0, "Items received"),
    commissionPct,
    notes: String(input.notes ?? "").trim(),
    creators,
  };
}

/** Validate + recompute everything, producing the rows to write. */
export function buildDeal(
  rawInput: DealInput,
  pkg: Package | undefined,
  meta: { dealId: string; createdAt: string },
): Deal {
  const input = validateDealInput(rawInput, pkg);
  const p = pkg as Package;
  const t = computeTotals({ packagePrice: input.packagePrice ?? p.price, creators: input.creators, commissionPct: input.commissionPct });

  const creators: DealCreator[] = input.creators.map((c) => ({
    dealId: meta.dealId,
    dealDate: input.dealDate,
    brandName: input.brandName,
    creatorName: c.name,
    creatorPrice: c.price,
    deliveryCost: c.delivery,
  }));

  return {
    dealId: meta.dealId,
    createdAt: meta.createdAt,
    dealDate: input.dealDate,
    brandName: input.brandName,
    package: p.package,
    videos: input.videos ?? p.videos,
    packagePrice: input.packagePrice ?? p.price,
    itemsReceived: input.itemsReceived,
    creatorsCount: creators.length,
    creatorsCost: t.creatorsCost,
    deliveryCost: t.deliveryCost,
    profit: t.profit,
    commissionPct: input.commissionPct,
    commissionAmount: t.commissionAmount,
    netProfit: t.netProfit,
    flexShare: t.flexShare,
    dalyShare: t.dalyShare,
    notes: input.notes ?? "",
    creators,
  };
}

/** e.g. D-20261118-K7Q2 */
export function makeDealId(dealDate: string, rand: () => string): string {
  return `D-${dealDate.replaceAll("-", "")}-${rand()}`;
}
