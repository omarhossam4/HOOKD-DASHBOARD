"use client";
import { useEffect, useState } from "react";
import { ProfitView } from "@/components/dashboard/profit-view";
import { RevenueView } from "@/components/dashboard/revenue-view";
import { Card, PageTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorBox, Loading } from "@/components/ui/states";
import { WEEK_START_DAY } from "@/lib/config";
import type { DashboardData, Granularity } from "@/lib/dashboard";
import { api, cn } from "@/lib/utils";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-full border border-line bg-card p-1">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={cn("rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wide transition-colors", value === o.v ? "bg-primary text-primary-foreground" : "text-foreground/70 hover:text-foreground")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function DashboardsPage() {
  const [g, setG] = useState<Granularity>("week");
  const [tab, setTab] = useState<"revenue" | "profit">("revenue");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const q = new URLSearchParams({ granularity: g });
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    api<DashboardData>(`/api/dashboard?${q}`)
      .then((d) => !cancelled && setData(d))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [g, from, to, reload]);

  // Switching week/month goes back to the default 12-period range.
  const switchG = (v: Granularity) => {
    setG(v);
    setFrom("");
    setTo("");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle eyebrow="Performance">Dash<span className="text-primary">boards</span></PageTitle>
        <Segmented value={g} onChange={switchG} options={[{ v: "week", label: "Weekly" }, { v: "month", label: "Monthly" }]} />
      </div>

      <Card className="flex flex-wrap items-end gap-3">
        <div>
          <div className="mb-1 text-xs text-muted-foreground">From</div>
          <Input type="date" value={from || data?.from || ""} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        </div>
        <div>
          <div className="mb-1 text-xs text-muted-foreground">To</div>
          <Input type="date" value={to || data?.to || ""} onChange={(e) => setTo(e.target.value)} className="w-40" />
        </div>
        {(from || to) && (
          <button onClick={() => { setFrom(""); setTo(""); }} className="pb-2 text-sm font-medium text-primary underline">
            Reset to last 12 {g}s
          </button>
        )}
        {g === "week" && <p className="ml-auto pb-2 text-xs text-muted-foreground">Weeks start on {DAY_NAMES[WEEK_START_DAY]}</p>}
      </Card>

      <Segmented value={tab} onChange={setTab} options={[{ v: "revenue", label: "Revenue" }, { v: "profit", label: "Profit" }]} />

      {error ? (
        <ErrorBox message={error} onRetry={() => setReload((n) => n + 1)} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className={cn("transition-opacity", loading && "opacity-50")}>
          {tab === "revenue" ? <RevenueView data={data} /> : <ProfitView data={data} />}
        </div>
      )}
    </div>
  );
}
