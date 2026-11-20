import { handle } from "@/lib/api";
import { isValidISODate } from "@/lib/calc";
import { buildDashboard, defaultRange, type Granularity } from "@/lib/dashboard";
import { ValidationError } from "@/lib/errors";
import { listDeals } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    const q = new URL(req.url).searchParams;
    const g = (q.get("granularity") === "month" ? "month" : "week") as Granularity;
    const today = new Date().toISOString().slice(0, 10);
    const def = defaultRange(g, today);
    const from = q.get("from") || def.from;
    const to = q.get("to") || def.to;
    if (!isValidISODate(from) || !isValidISODate(to)) throw new ValidationError("Invalid date range.");
    if (from > to) throw new ValidationError("The start date must be before the end date.");
    return buildDashboard(await listDeals(), { granularity: g, from, to });
  });
}
