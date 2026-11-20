"use client";
import { ChevronDown, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { DealForm } from "@/components/deal-form";
import { Button } from "@/components/ui/button";
import { Card, PageTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { ErrorBox, Loading } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import type { Deal } from "@/lib/types";
import { api, cn, fmtMoney } from "@/lib/utils";

export default function DealsPage() {
  const toast = useToast();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [pkg, setPkg] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError("");
    api<{ deals: Deal[] }>("/api/deals")
      .then((r) => setDeals(r.deals))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const packages = useMemo(() => [...new Set((deals ?? []).map((d) => d.package))], [deals]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (deals ?? []).filter(
      (d) =>
        (!q || d.brandName.toLowerCase().includes(q)) &&
        (!pkg || d.package === pkg) &&
        (!from || d.dealDate >= from) &&
        (!to || d.dealDate <= to),
    );
  }, [deals, search, pkg, from, to]);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api(`/api/deals/${deleting.dealId}`, { method: "DELETE" });
      toast("Deal deleted.");
      setDeleting(null);
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-8"><PageTitle eyebrow="All brand deals">Your <span className="text-primary">deals</span></PageTitle></div>

      <Card className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input placeholder="Search brand…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search brand" />
        <Select value={pkg} onChange={(e) => setPkg(e.target.value)} aria-label="Filter by package">
          <option value="">All packages</option>
          {packages.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </Card>

      {error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : !deals ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <Card className="py-10 text-center text-sm text-muted-foreground">
          {deals.length === 0 ? "No deals yet. Add your first one from “New Deal”." : "No deals match these filters."}
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="w-8 p-3" />
                <th className="p-3">Date</th>
                <th className="p-3">Brand</th>
                <th className="p-3">Package</th>
                <th className="p-3 text-right">Revenue</th>
                <th className="p-3 text-right">Profit</th>
                <th className="p-3 text-right">Net profit</th>
                <th className="w-24 p-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => {
                const isOpen = open === d.dealId;
                return (
                  <Fragment key={d.dealId}>
                    <tr className="cursor-pointer border-t hover:bg-muted/50" onClick={() => setOpen(isOpen ? null : d.dealId)}>
                      <td className="p-3 text-muted-foreground">{isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
                      <td className="whitespace-nowrap p-3">{d.dealDate}</td>
                      <td className="p-3 font-medium">{d.brandName}</td>
                      <td className="p-3">{d.package}</td>
                      <td className="p-3 text-right tabular-nums">{fmtMoney(d.packagePrice)}</td>
                      <td className={cn("p-3 text-right tabular-nums", d.profit < 0 && "text-destructive")}>{fmtMoney(d.profit)}</td>
                      <td className={cn("p-3 text-right tabular-nums", d.netProfit < 0 && "text-destructive")}>{fmtMoney(d.netProfit)}</td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="sm" aria-label="Edit deal" onClick={() => setEditing(d)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" aria-label="Delete deal" onClick={() => setDeleting(d)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="border-t bg-muted/40">
                        <td />
                        <td colSpan={7} className="p-4">
                          <div className="mb-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
                            <span>ID: <b>{d.dealId}</b></span>
                            <span>Videos: <b>{d.videos}</b></span>
                            <span>Items received: <b>{d.itemsReceived}</b></span>
                            <span>Commission: <b>{d.commissionPct}% ({fmtMoney(d.commissionAmount)})</b></span>
                            <span>Flex: <b>{fmtMoney(d.flexShare)}</b></span>
                            <span>Daly: <b>{fmtMoney(d.dalyShare)}</b></span>
                          </div>
                          <table className="w-full max-w-lg text-xs">
                            <thead className="text-left text-muted-foreground">
                              <tr><th className="py-1">Creator</th><th className="py-1 text-right">Price</th><th className="py-1 text-right">Delivery</th></tr>
                            </thead>
                            <tbody>
                              {d.creators.map((c) => (
                                <tr key={c.creatorName} className="border-t">
                                  <td className="py-1.5">{c.creatorName}</td>
                                  <td className="py-1.5 text-right tabular-nums">{fmtMoney(c.creatorPrice)}</td>
                                  <td className="py-1.5 text-right tabular-nums">{fmtMoney(c.deliveryCost)}</td>
                                </tr>
                              ))}
                              <tr className="border-t font-semibold">
                                <td className="py-1.5">Total</td>
                                <td className="py-1.5 text-right tabular-nums">{fmtMoney(d.creatorsCost)}</td>
                                <td className="py-1.5 text-right tabular-nums">{fmtMoney(d.deliveryCost)}</td>
                              </tr>
                            </tbody>
                          </table>
                          {d.notes && <p className="mt-3 text-xs text-muted-foreground">Notes: {d.notes}</p>}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={`Edit deal: ${editing?.brandName ?? ""}`} className="sm:max-w-3xl">
        {editing && (
          <DealForm
            key={editing.dealId}
            deal={editing}
            onSaved={() => {
              setEditing(null);
              load();
            }}
          />
        )}
      </Dialog>

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete this deal?">
        <p className="mb-5 text-sm text-muted-foreground">
          “{deleting?.brandName}” ({deleting?.dealDate}) and its creator rows will be removed from the Google Sheet. This cannot be undone.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="destructive" onClick={confirmDelete} disabled={busy}>{busy ? "Deleting…" : "Delete"}</Button>
        </div>
      </Dialog>
    </div>
  );
}
