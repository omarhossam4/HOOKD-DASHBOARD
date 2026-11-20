"use client";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Card } from "@/components/ui/card";
import type { DashboardData } from "@/lib/dashboard";
import { cn, fmtMoney, fmtNum } from "@/lib/utils";
import { COLORS, ChartCard, Kpi, compact } from "./widgets";

const PIE = [COLORS.indigo, COLORS.teal, COLORS.amber, COLORS.rose, COLORS.sky, COLORS.violet];

export function RevenueView({ data }: { data: DashboardData }) {
  const { current, previous, growth, scaling } = data;
  const unit = data.granularity === "week" ? "week" : "month";
  const money = (v: unknown) => fmtMoney(Number(v));

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "rounded-lg border px-4 py-3 text-sm font-medium",
          scaling.isScaling ? "border-success/30 bg-success/10 text-success" : "bg-muted text-muted-foreground",
        )}
      >
        {scaling.isScaling
          ? `📈 Scaling: revenue has grown ${scaling.streak} ${unit}s in a row.`
          : `Not scaling yet: revenue needs to rise 3 ${unit}s in a row (current streak: ${scaling.streak}).`}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label={`Revenue this ${unit}`} value={fmtMoney(current?.revenue ?? 0)} sub={current?.label} />
        <Kpi label={`Previous ${unit}`} value={fmtMoney(previous?.revenue ?? 0)} sub={previous?.label} />
        <Kpi label="Growth" value={growth.revenue == null ? "—" : `${growth.revenue > 0 ? "+" : ""}${fmtNum(growth.revenue)}%`} change={growth.revenue} />
        <Kpi label={`Deals this ${unit}`} value={fmtNum(current?.deals ?? 0)} sub={`${fmtNum(previous?.deals ?? 0)} previous`} />
        <Kpi label="Avg deal value" value={fmtMoney(data.avgDealValue)} sub="whole range" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title={`Revenue per ${unit}`}>
          <ResponsiveContainer>
            <BarChart data={data.periods}>
              <CartesianGrid vertical={false} stroke={COLORS.grid} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={compact} tick={{ fontSize: 11 }} width={44} />
              <Tooltip formatter={money} />
              <Bar dataKey="revenue" name="Revenue" fill={COLORS.indigo} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={`Deals per ${unit}`}>
          <ResponsiveContainer>
            <BarChart data={data.periods}>
              <CartesianGrid vertical={false} stroke={COLORS.grid} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
              <Tooltip />
              <Bar dataKey="deals" name="Deals" fill={COLORS.teal} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard title="Revenue by package">
        {data.byPackage.length === 0 ? (
          <p className="py-20 text-center text-sm text-muted-foreground">No deals in this range.</p>
        ) : (
          <ResponsiveContainer>
            <PieChart>
              <Pie data={data.byPackage} dataKey="revenue" nameKey="package" innerRadius={55} outerRadius={90} paddingAngle={2}>
                {data.byPackage.map((_, i) => (
                  <Cell key={i} fill={PIE[i % PIE.length]} />
                ))}
              </Pie>
              <Tooltip formatter={money} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
}

export function EmptyHint({ show }: { show: boolean }) {
  if (!show) return null;
  return <Card className="text-center text-sm text-muted-foreground">No deals in this date range yet.</Card>;
}
