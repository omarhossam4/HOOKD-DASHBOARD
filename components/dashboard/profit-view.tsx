"use client";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardTitle } from "@/components/ui/card";
import type { DashboardData } from "@/lib/dashboard";
import { cn, fmtMoney, fmtNum } from "@/lib/utils";
import { COLORS, ChartCard, Kpi, compact } from "./widgets";

export function ProfitView({ data }: { data: DashboardData }) {
  const { current, growth, payouts } = data;
  const unit = data.granularity === "week" ? "week" : "month";
  const money = (v: unknown) => fmtMoney(Number(v));
  const c = current;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label={`Profit (${unit})`} value={fmtMoney(c?.profit ?? 0)} change={growth.profit} />
        <Kpi label="Commission" value={fmtMoney(c?.commission ?? 0)} change={growth.commission} />
        <Kpi label="Net profit" value={fmtMoney(c?.netProfit ?? 0)} change={growth.netProfit} />
        <Kpi label="Flex total" value={fmtMoney(c?.flex ?? 0)} change={growth.flex} />
        <Kpi label="Daly total" value={fmtMoney(c?.daly ?? 0)} change={growth.daly} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title={`Profit vs net profit per ${unit}`}>
          <ResponsiveContainer>
            <LineChart data={data.periods}>
              <CartesianGrid vertical={false} stroke={COLORS.grid} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={compact} tick={{ fontSize: 11 }} width={44} />
              <Tooltip formatter={money} />
              <Legend />
              <Line type="monotone" dataKey="profit" name="Profit" stroke={COLORS.indigo} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="netProfit" name="Net profit" stroke={COLORS.teal} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Profit margin % (profit ÷ revenue)">
          <ResponsiveContainer>
            <LineChart data={data.periods}>
              <CartesianGrid vertical={false} stroke={COLORS.grid} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis unit="%" tick={{ fontSize: 11 }} width={44} />
              <Tooltip formatter={(v) => `${fmtNum(Number(v))}%`} />
              <Line type="monotone" dataKey="margin" name="Margin" stroke={COLORS.amber} strokeWidth={2} dot={{ r: 3 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard title={`Where the revenue goes, per ${unit}`} className="[&>div]:h-72">
        <ResponsiveContainer>
          <BarChart data={data.periods}>
            <CartesianGrid vertical={false} stroke={COLORS.grid} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={compact} tick={{ fontSize: 11 }} width={44} />
            <Tooltip formatter={money} />
            <Legend />
            <Bar dataKey="creatorsCost" name="Creators cost" stackId="a" fill={COLORS.rose} />
            <Bar dataKey="deliveryCost" name="Delivery cost" stackId="a" fill={COLORS.amber} />
            <Bar dataKey="commission" name="Commission" stackId="a" fill={COLORS.violet} />
            <Bar dataKey="flex" name="Flex" stackId="a" fill={COLORS.indigo} />
            <Bar dataKey="daly" name="Daly" stackId="a" fill={COLORS.teal} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <Card className="overflow-x-auto">
        <CardTitle>Creator payouts per {unit}</CardTitle>
        {payouts.creators.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No creator payouts in this range.</p>
        ) : (
          <table className="w-full min-w-[480px] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">{unit === "week" ? "Week of" : "Month"}</th>
                {payouts.creators.map((n) => (
                  <th key={n} className="py-2 pr-3 text-right">{n}</th>
                ))}
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {[...payouts.rows].reverse().map((r) => (
                <tr key={r.key} className={cn("border-t", r.total === 0 && "text-muted-foreground")}>
                  <td className="whitespace-nowrap py-2 pr-3">{r.label}</td>
                  {payouts.creators.map((n) => (
                    <td key={n} className="py-2 pr-3 text-right tabular-nums">{r.byCreator[n] ? fmtNum(r.byCreator[n]) : "–"}</td>
                  ))}
                  <td className="py-2 text-right font-medium tabular-nums">{fmtNum(r.total)}</td>
                </tr>
              ))}
              <tr className="border-t-2 font-semibold">
                <td className="py-2 pr-3">Total</td>
                {payouts.creators.map((n) => (
                  <td key={n} className="py-2 pr-3 text-right tabular-nums">{fmtNum(payouts.totals[n])}</td>
                ))}
                <td className="py-2 text-right tabular-nums">{fmtNum(payouts.grandTotal)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
