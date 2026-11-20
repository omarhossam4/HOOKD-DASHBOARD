import { handle, readJson } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";
import { deleteDeal, updateDeal } from "@/lib/sheets";
import type { DealInput } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  return handle(async () => ({ deal: await updateDeal(id, await readJson<DealInput>(req)) }));
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  return handle(async () => {
    if (!(await deleteDeal(id))) throw new NotFoundError(`Deal ${id} was not found.`);
    return { ok: true };
  });
}
