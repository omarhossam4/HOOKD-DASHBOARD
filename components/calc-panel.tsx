import { Card, CardTitle } from "@/components/ui/card";
import { cn, fmtMoney } from "@/lib/utils";
import type { Totals } from "@/lib/types";

function Row({ label, value, bold, negative }: { label: string; value: number; bold?: boolean; negative?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between py-1.5 text-sm", bold && "font-semibold")}>
      <span className={bold ? "" : "text-muted-foreground"}>{label}</span>
      <span className={cn("tabular-nums", negative && "text-destructive")}>{fmtMoney(value)}</span>
    </div>
  );
}

export function CalcPanel({ totals, commissionPct }: { totals: Totals; commissionPct: number }) {
  const t = totals;
  return (
    <Card>
      <CardTitle>Live calculation</CardTitle>
      <Row label="Revenue (package price)" value={t.revenue} />
      <Row label="Creators cost" value={-t.creatorsCost} />
      <Row label="Delivery cost" value={-t.deliveryCost} />
      <div className="my-1 border-t" />
      <Row label="Profit" value={t.profit} bold negative={t.profit < 0} />
      <Row label={`Commission (${commissionPct || 0}%)`} value={-t.commissionAmount} />
      <div className="my-1 border-t" />
      <Row label="Net profit" value={t.netProfit} bold negative={t.netProfit < 0} />
      <Row label="Flex share (50%)" value={t.flexShare} negative={t.flexShare < 0} />
      <Row label="Daly share (50%)" value={t.dalyShare} negative={t.dalyShare < 0} />
    </Card>
  );
}
