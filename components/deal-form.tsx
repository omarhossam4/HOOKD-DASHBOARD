"use client";
import { Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CalcPanel } from "@/components/calc-panel";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Stepper } from "@/components/ui/stepper";
import { ErrorBox, Loading } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { computeTotals, isValidISODate, validateCreatorCount } from "@/lib/calc";
import { DEFAULT_COMMISSION_PCT, OTHERS_LABEL } from "@/lib/config";
import type { Deal, DealInput, Package } from "@/lib/types";
import { api, cn, fmtMoney, todayISO } from "@/lib/utils";

interface Meta {
  packages: Package[];
  creators: string[];
  brands: string[];
}

interface Row {
  id: number;
  name: string;
  other: boolean;
  price: number | "";
  delivery: number | "";
}

let nextId = 1;
const newRow = (name: string, other: boolean, price: number | "" = "", delivery: number | "" = ""): Row => ({
  id: nextId++,
  name,
  other,
  price,
  delivery,
});

interface Props {
  /** Pass a deal to edit it instead of creating a new one. */
  deal?: Deal;
  onSaved?: (deal: Deal) => void;
}

export function DealForm({ deal, onSaved }: Props) {
  const toast = useToast();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loadError, setLoadError] = useState("");

  const [brand, setBrand] = useState(deal?.brandName ?? "");
  const [date, setDate] = useState(deal?.dealDate ?? todayISO());
  const [pkgName, setPkgName] = useState(deal?.package ?? "");
  const [rows, setRows] = useState<Row[]>([]);
  const [items, setItems] = useState<number | "">(deal?.itemsReceived ?? "");
  const [price, setPrice] = useState<number | "">(deal?.packagePrice ?? "");
  const [videos, setVideos] = useState<number | "">(deal?.videos ?? "");
  const [commission, setCommission] = useState<number | "">(deal?.commissionPct ?? DEFAULT_COMMISSION_PCT);
  const [notes, setNotes] = useState(deal?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  function load() {
    setLoadError("");
    api<Meta>("/api/meta")
      .then((m) => {
        setMeta(m);
        setPkgName((cur) => {
          const name = cur || m.packages[0]?.package || "";
          const first = m.packages.find((x) => x.package === name);
          setPrice((p) => (p === "" ? (first?.price ?? "") : p));
          setVideos((v) => (v === "" ? (first?.videos ?? "") : v));
          return name;
        });
      })
      .catch((e: Error) => setLoadError(e.message));
  }
  useEffect(load, []);

  // Prefill creators when editing, once we know which names are "known" creators.
  useEffect(() => {
    if (!deal || !meta) return;
    setRows(
      deal.creators.map((c) =>
        newRow(c.creatorName, !meta.creators.some((n) => n.toLowerCase() === c.creatorName.toLowerCase()), c.creatorPrice, c.deliveryCost),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta]);

  const pkg = meta?.packages.find((p) => p.package === pkgName);
  const known = rows.filter((r) => !r.other);
  const others = rows.filter((r) => r.other);

  const totals = useMemo(
    () =>
      computeTotals({
        packagePrice: Number(price) || 0,
        creators: rows.map((r) => ({ price: Number(r.price) || 0, delivery: Number(r.delivery) || 0 })),
        commissionPct: Number(commission) || 0,
      }),
    [price, rows, commission],
  );

  /* ---------- validation ---------- */
  const errors: string[] = [];
  const countError = pkg ? validateCreatorCount(pkg, rows.length) : null;
  if (!brand.trim()) errors.push("Enter a brand name.");
  if (!isValidISODate(date)) errors.push("Pick a valid deal date.");
  if (!pkg) errors.push("Choose a package.");
  if (countError) errors.push(countError);
  if (price === "" || Number(price) < 0) errors.push("Enter the deal price.");
  if (videos === "" || !Number.isInteger(Number(videos)) || Number(videos) < 0) errors.push("Enter the number of videos.");
  if (others.some((o) => !o.name.trim())) errors.push("Type a name for every “Other” creator.");
  const names = rows.map((r) => r.name.trim().toLowerCase()).filter(Boolean);
  if (new Set(names).size !== names.length) errors.push("The same creator is listed twice.");
  if (commission === "" || Number(commission) < 0 || Number(commission) > 100) errors.push("Commission must be 0–100%.");
  const canSubmit = errors.length === 0 && !submitting;

  /* ---------- handlers ---------- */
  const toggleKnown = (name: string) =>
    setRows((rs) =>
      rs.some((r) => !r.other && r.name === name)
        ? rs.filter((r) => !(r.name === name && !r.other))
        : [...rs, newRow(name, false)],
    );
  const toggleOthers = () =>
    setRows((rs) => (rs.some((r) => r.other) ? rs.filter((r) => !r.other) : [...rs, newRow("", true)]));
  const update = (id: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id: number) => setRows((rs) => rs.filter((r) => r.id !== id));

  function reset() {
    setBrand("");
    setDate(todayISO());
    setRows([]);
    setPrice(pkg?.price ?? "");
    setVideos(pkg?.videos ?? "");
    setItems("");
    setCommission(DEFAULT_COMMISSION_PCT);
    setNotes("");
    setSubmitError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError("");
    const body: DealInput = {
      dealDate: date,
      brandName: brand.trim(),
      package: pkgName,
      itemsReceived: Number(items) || 0,
      commissionPct: Number(commission),
      packagePrice: Number(price),
      videos: Number(videos),
      notes: notes.trim(),
      creators: rows.map((r) => ({ name: r.name.trim(), price: Number(r.price) || 0, delivery: Number(r.delivery) || 0 })),
    };
    try {
      const res = deal
        ? await api<{ deal: Deal }>(`/api/deals/${deal.dealId}`, { method: "PUT", body: JSON.stringify(body) })
        : await api<{ deal: Deal }>("/api/deals", { method: "POST", body: JSON.stringify(body) });
      toast(deal ? "Deal updated." : `Deal saved: ${res.deal.dealId}`);
      if (!deal) {
        reset();
        load(); // refresh brand autocomplete
      }
      onSaved?.(res.deal);
    } catch (err) {
      setSubmitError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) return <ErrorBox message={loadError} onRetry={load} />;
  if (!meta) return <Loading label="Connecting to Google Sheets…" />;

  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-5 py-2.5 text-xs font-bold uppercase tracking-wide transition-colors",
      active ? "border-primary bg-primary text-primary-foreground" : "border-foreground/30 hover:border-primary hover:text-primary",
    );

  return (
    <form onSubmit={submit} className={cn("grid gap-5", !deal && "lg:grid-cols-[1fr_340px]")}>
      <div className="space-y-5">
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="brand">Brand name</Label>
              <Input id="brand" list="brands" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Nike" autoComplete="off" />
              <datalist id="brands">
                {meta.brands.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="date">Deal date</Label>
              <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div>
            <Label htmlFor="pkg">Package</Label>
            <Select
              id="pkg"
              value={pkgName}
              onChange={(e) => {
                setPkgName(e.target.value);
                const next = meta.packages.find((p) => p.package === e.target.value);
                setPrice(next?.price ?? "");
                setVideos(next?.videos ?? "");
              }}
            >
              {meta.packages.map((p) => (
                <option key={p.package} value={p.package}>
                  {p.package}
                </option>
              ))}
            </Select>
            {pkg && (
              <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-muted p-3 text-center text-sm">
                <div><div className="text-xs text-muted-foreground">Videos</div><div className="font-semibold">{pkg.videos}</div></div>
                <div>
                  <div className="text-xs text-muted-foreground">Creators</div>
                  <div className="font-semibold">{pkg.minCreators === pkg.maxCreators ? pkg.minCreators : `${pkg.minCreators}–${pkg.maxCreators}`}</div>
                </div>
                <div><div className="text-xs text-muted-foreground">List price</div><div className="font-semibold">{fmtMoney(pkg.price)}</div></div>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Deal price (EGP)</Label>
            <Stepper value={price} step={100} onChange={setPrice} ariaLabel="Deal price" />
            {pkg && price !== "" && Number(price) !== pkg.price && (
              <p className="mt-1 text-xs text-muted-foreground">
                Custom price · list price is {fmtMoney(pkg.price)}.{" "}
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setPrice(pkg.price)}>
                  Reset
                </button>
              </p>
            )}
          </div>
          <div>
            <Label>Number of videos</Label>
            <Stepper value={videos} onChange={setVideos} ariaLabel="Number of videos" />
            {pkg && videos !== "" && Number(videos) !== pkg.videos && (
              <p className="mt-1 text-xs text-muted-foreground">
                Custom count · package has {pkg.videos}.{" "}
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setVideos(pkg.videos)}>
                  Reset
                </button>
              </p>
            )}
          </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <CardTitle className="mb-2">Creators ({rows.length}{pkg ? ` selected` : ""})</CardTitle>
            <div className="flex flex-wrap gap-2">
              {meta.creators.map((n) => (
                <button type="button" key={n} onClick={() => toggleKnown(n)} className={chip(known.some((r) => r.name === n))}>
                  {n}
                </button>
              ))}
              <button type="button" onClick={toggleOthers} className={chip(others.length > 0)}>
                {OTHERS_LABEL}
              </button>
            </div>
            {countError && <p className="mt-2 text-sm font-medium text-destructive">{countError}</p>}
          </div>

          {rows.length > 0 && (
            <div className="space-y-3">
              {rows.map((r) => (
                <div key={r.id} className="rounded-xl border border-line p-3">
                  <div className="mb-2 flex items-center gap-2">
                    {r.other ? (
                      <Input value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} placeholder="Creator name" aria-label="Other creator name" className="h-9" />
                    ) : (
                      <span className="text-sm font-semibold">{r.name}</span>
                    )}
                    {r.other && (
                      <button type="button" aria-label="Remove creator" onClick={() => remove(r.id)} className="rounded p-1.5 text-muted-foreground hover:bg-muted">
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="mb-1 text-xs text-muted-foreground">Creator price (EGP)</div>
                      <Stepper value={r.price} step={100} onChange={(v) => update(r.id, { price: v })} ariaLabel={`${r.name} price`} />
                    </div>
                    <div>
                      <div className="mb-1 text-xs text-muted-foreground">Delivery cost (EGP)</div>
                      <Stepper value={r.delivery} step={10} onChange={(v) => update(r.id, { delivery: v })} ariaLabel={`${r.name} delivery cost`} />
                    </div>
                  </div>
                </div>
              ))}
              {others.length > 0 && (
                <Button variant="outline" size="sm" onClick={() => setRows((rs) => [...rs, newRow("", true)])}>
                  <Plus className="h-4 w-4" /> Add another “Other”
                </Button>
              )}
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Items received from brand</Label>
              <Stepper value={items} onChange={setItems} ariaLabel="Items received" />
            </div>
            <div>
              <Label>Commission %</Label>
              <Stepper value={commission} onChange={setCommission} max={100} ariaLabel="Commission percent" />
            </div>
          </div>
          <div>
            <Label htmlFor="notes">Notes (optional)</Label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-line bg-background px-4 py-3 text-sm transition-colors focus:border-primary focus:outline-none"
            />
          </div>
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <CalcPanel totals={totals} commissionPct={Number(commission) || 0} />
        {submitError && <ErrorBox message={submitError} />}
        {!canSubmit && errors.length > 0 && !submitting && (
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
            {errors.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
        <Button type="submit" className="w-full" disabled={!canSubmit}>
          {submitting ? "Saving…" : deal ? "Save changes" : "Save deal"}
        </Button>
      </div>
    </form>
  );
}
