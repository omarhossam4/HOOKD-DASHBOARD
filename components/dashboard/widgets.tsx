"use client";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { cn, fmtPct } from "@/lib/utils";

export const COLORS = {
  indigo: "#d6ff45",
  teal: "#f4f2ed",
  amber: "#ffb020",
  rose: "#ff5c7a",
  sky: "#5cc8ff",
  violet: "#a78bfa",
  grid: "rgba(244,242,237,0.08)",
};

export function Delta({ value }: { value: number | null }) {
  if (value == null) return <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Minus className="h-3 w-3" /> no prior data</span>;
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold", up ? "text-success" : "text-destructive")}>
      <Icon className="h-3.5 w-3.5" />
      {fmtPct(value)}
    </span>
  );
}

export function Kpi({ label, value, change, sub }: { label: string; value: string; change?: number | null; sub?: string }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
      <div className="mt-2 text-xl font-black tabular-nums sm:text-2xl">{value}</div>
      <div className="mt-1 h-4">{change !== undefined ? <Delta value={change} /> : sub && <span className="text-xs text-muted-foreground">{sub}</span>}</div>
    </Card>
  );
}

export function ChartCard({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardTitle>{title}</CardTitle>
      <div className="h-64 w-full">{children}</div>
    </Card>
  );
}

export const compact = (n: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
