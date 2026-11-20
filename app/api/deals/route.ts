import { handle, readJson } from "@/lib/api";
import { addDeal, listDeals } from "@/lib/sheets";
import type { DealInput } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => ({ deals: await listDeals() }));
}

export async function POST(req: Request) {
  return handle(async () => ({ deal: await addDeal(await readJson<DealInput>(req)) }));
}
