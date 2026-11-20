import { handle } from "@/lib/api";
import { getCreators, getPackages, listBrands } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const [packages, creators, brands] = await Promise.all([getPackages(), getCreators(), listBrands()]);
    return { packages, creators: creators.filter((c) => c.active).map((c) => c.name), brands };
  });
}
