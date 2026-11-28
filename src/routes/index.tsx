import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, ChefHat, Leaf, Loader2, PiggyBank, Radio, Refrigerator, Share2, Sparkles, Trash2, TriangleAlert, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  confirmPending, deleteItem, getRescueRecipes, listItems, markConsumed, scanGroceries, setShared, updatePending,
} from "@/lib/fridge.functions";
import { CATEGORIES, daysLeft, savings, todayISO, urgency, type Source } from "@/lib/shelf-life";
import { fileToDataUrl } from "@/components/fridge/image-utils";
import type { FridgeItem } from "@/lib/fridge.server";

const itemsQuery = queryOptions({ queryKey: ["fridge-items"], queryFn: () => listItems() });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ExpiryPing — Smart fridge inventory" },
      { name: "description", content: "Scan groceries, track expiry dates and rescue food before it goes to waste." },
      { property: "og:title", content: "ExpiryPing — Smart fridge inventory" },
      { property: "og:description", content: "Scan groceries, track expiry dates and rescue food before it goes to waste." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(itemsQuery),
  component: Index,
  errorComponent: ({ error }) => (
    <div className="p-10 text-center text-muted-foreground">Couldn't load your fridge. {error instanceof Error ? error.message : ""}</div>
  ),
  notFoundComponent: () => <div className="p-10 text-center">Not found</div>,
});

const urgencyClass = {
  red: "bg-danger/15 text-danger border-danger/30",
  yellow: "bg-warn/20 text-foreground border-warn/50",
  green: "bg-fresh/15 text-fresh border-fresh/30",
} as const;

function Index() {
  const { data: items } = useSuspenseQuery(itemsQuery);
  const today = todayISO();
  const pending = items.filter((i) => i.status === "pending");
  const fridge = items.filter((i) => i.status === "in_fridge");
  const consumed = items.filter((i) => i.status === "consumed");
  const withDays = fridge.map((i) => ({ ...i, days: daysLeft(i.expiry_date, today) }));
  const red = withDays.filter((i) => urgency(i.days) === "red").length;
  const yellow = withDays.filter((i) => urgency(i.days) === "yellow").length;
  const saved = savings(consumed);

  return (
    <div className="min-h-screen">
      <header className="bg-ice text-primary-foreground">
        <div className="mx-auto max-w-6xl px-6 pt-8 pb-24">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground"><Radio className="size-5" /></div>
            <span className="font-display text-xl font-bold tracking-tight">ExpiryPing</span>
          </div>
          <h1 className="mt-10 max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Your fridge, pinging you before food goes to waste.
          </h1>
        </div>
      </header>

      <main className="mx-auto -mt-16 max-w-6xl space-y-10 px-6 pb-20">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Dashboard">
          <Stat icon={<Refrigerator className="size-5" />} label="Items tracked" value={String(fridge.length)} />
          <Stat
            icon={<TriangleAlert className="size-5" />}
            label="Expiring soon"
            value={
              <span className="flex items-baseline gap-3">
                <span className="text-danger">{red}</span>
                <span className="text-base text-muted-foreground">urgent</span>
                <span className="text-warn">{yellow}</span>
                <span className="text-base text-muted-foreground">soon</span>
              </span>
            }
          />
          <Stat icon={<PiggyBank className="size-5" />} label="Est. saved" value={`S$${saved.sgd.toFixed(2)}`} />
          <Stat icon={<Leaf className="size-5" />} label="CO₂ reduced" value={`${saved.co2Kg} kg`} />
        </section>

        <AddGroceries pending={pending} />
        <Inventory items={withDays} />
        <Recipes expiring={withDays.filter((i) => i.days < 2)} />
      </main>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">{icon}{label}</div>
      <div className="mt-3 font-mono text-3xl font-medium">{value}</div>
    </div>
  );
}

function SectionTitle({ n, title, sub }: { n: string; title: string; sub: string }) {
  return (
    <div className="mb-5">
      <span className="font-mono text-xs text-primary">{n}</span>
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      <p className="text-sm text-muted-foreground">{sub}</p>
    </div>
  );
}

const sourceLabel: Record<Source, string> = { purchase_date: "Purchase Date", printed_label: "Printed Label" };

function AddGroceries({ pending }: { pending: FridgeItem[] }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [modes, setModes] = useState<Source[]>(["purchase_date", "printed_label"]);
  const [preview, setPreview] = useState<string | null>(null);
  const hydrated = useHydrated();
  const scan = useServerFn(scanGroceries);
  const confirm = useServerFn(confirmPending);
  const invalidate = () => qc.invalidateQueries({ queryKey: ["fridge-items"] });

  const scanM = useMutation({
    mutationFn: (image: string) => scan({ data: { image, modes } }),
    onSuccess: (r) => {
      if (r.error) toast.error(r.error);
      else if (r.added === 0) toast.message("No food items found in that image.");
      else toast.success(`${r.added} item${r.added > 1 ? "s" : ""} ready to verify`);
      void invalidate();
    },
    onError: () => toast.error("Upload failed. Please try again."),
  });
  const confirmM = useMutation({
    mutationFn: () => confirm(),
    onSuccess: (r) => { toast.success(`Beep! ${r.confirmed} item(s) added to your fridge`); setPreview(null); void invalidate(); },
  });

  async function onFile(f: File | undefined) {
    if (!f) return;
    const url = await fileToDataUrl(f);
    setPreview(url);
    scanM.mutate(url);
  }

  return (
    <section className="rounded-3xl border bg-card p-6 shadow-sm">
      <SectionTitle n="01" title="Add Groceries" sub="Snap a receipt, a food photo or an expiry label." />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Label className="mb-2 block text-xs uppercase tracking-wide text-muted-foreground">Tracking mode (pick one or both)</Label>
          <ToggleGroup type="multiple" variant="outline" value={modes} onValueChange={(v) => v.length && setModes(v as Source[])}>
            <ToggleGroupItem value="purchase_date" className="px-4">Estimate from Purchase Date</ToggleGroupItem>
            <ToggleGroupItem value="printed_label" className="px-4">Read Printed Expiry Label</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Grocery image"
          onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        <Button size="lg" onClick={() => fileRef.current?.click()} disabled={!hydrated || scanM.isPending}>
          {scanM.isPending ? <Loader2 className="animate-spin" /> : <Camera />} Upload / capture photo
        </Button>
      </div>

      {(preview || pending.length > 0) && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="overflow-hidden rounded-2xl border bg-muted">
            {preview ? <img src={preview} alt="Scanned groceries" className="h-full max-h-80 w-full object-contain" />
              : <div className="grid h-48 place-items-center text-sm text-muted-foreground">No image this session</div>}
          </div>
          <div className="min-w-0">
            <div className="mb-3 flex items-center gap-2">
              <Badge variant="secondary">Pending Verification</Badge>
              {scanM.isPending && <span className="text-sm text-muted-foreground">Reading image…</span>}
            </div>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-muted text-left text-xs uppercase text-muted-foreground">
                  <tr><th className="p-2">Item</th><th className="p-2">Category</th><th className="p-2">Source</th><th className="p-2">Purchased</th><th className="p-2">Expiry</th><th /></tr>
                </thead>
                <tbody>{pending.map((p) => <PendingRow key={p.id} item={p} />)}</tbody>
              </table>
            </div>
            <Button className="mt-4 w-full sm:w-auto" variant="default" size="lg" disabled={pending.length === 0 || confirmM.isPending} onClick={() => confirmM.mutate()}>
              <Radio /> Simulate Fridge Button Press
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function PendingRow({ item }: { item: FridgeItem }) {
  const qc = useQueryClient();
  const [row, setRow] = useState(item);
  const save = useServerFn(updatePending);
  const del = useServerFn(deleteItem);
  const saveM = useMutation({
    mutationFn: (r: FridgeItem) => save({ data: { id: r.id, name: r.name, category: r.category as (typeof CATEGORIES)[number], source: r.source, purchase_date: r.purchase_date, expiry_date: r.expiry_date } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fridge-items"] }),
    onError: () => toast.error("Couldn't save that change"),
  });
  const delM = useMutation({ mutationFn: () => del({ data: { id: item.id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["fridge-items"] }) });
  const commit = (patch: Partial<FridgeItem>) => { const next = { ...row, ...patch }; setRow(next); saveM.mutate(next); };
  const sel = "h-9 rounded-md border bg-background px-2 text-sm";
  return (
    <tr className="border-t">
      <td className="p-2"><Input className="min-w-40" aria-label="Item name" value={row.name} onChange={(e) => setRow({ ...row, name: e.target.value })} onBlur={() => row.name && commit({})} /></td>
      <td className="p-2"><select aria-label="Category" className={sel} value={row.category} onChange={(e) => commit({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></td>
      <td className="p-2"><select aria-label="Source" className={sel} value={row.source} onChange={(e) => commit({ source: e.target.value as Source })}>{(["purchase_date", "printed_label"] as const).map((s) => <option key={s} value={s}>{sourceLabel[s]}</option>)}</select></td>
      <td className="p-2"><Input type="date" aria-label="Purchase date" value={row.purchase_date} onChange={(e) => e.target.value && commit({ purchase_date: e.target.value })} /></td>
      <td className="p-2"><Input type="date" aria-label="Expiry date" value={row.expiry_date} onChange={(e) => e.target.value && commit({ expiry_date: e.target.value })} /></td>
      <td className="p-2"><Button variant="ghost" size="icon" aria-label={`Remove ${row.name}`} onClick={() => delM.mutate()}><Trash2 /></Button></td>
    </tr>
  );
}

function Inventory({ items }: { items: (FridgeItem & { days: number })[] }) {
  const qc = useQueryClient();
  const [community, setCommunity] = useState(false);
  const consume = useServerFn(markConsumed);
  const share = useServerFn(setShared);
  const inv = () => qc.invalidateQueries({ queryKey: ["fridge-items"] });
  const consumeM = useMutation({ mutationFn: (id: string) => consume({ data: { id } }), onSuccess: () => { toast.success("Nice — food saved!"); void inv(); } });
  const shareM = useMutation({ mutationFn: (v: { id: string; shared: boolean }) => share({ data: v }), onSuccess: (_r, v) => { toast.success(v.shared ? "Posted to the Community Sharing board" : "Removed from the board"); void inv(); } });
  const shown = community ? items.filter((i) => i.shared) : items;

  return (
    <section className="rounded-3xl border bg-card p-6 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <SectionTitle n="02" title="My Fridge Inventory" sub="Sorted by what expires first." />
        <div className="flex items-center gap-2 rounded-full border px-4 py-2">
          <Switch id="community" checked={community} onCheckedChange={setCommunity} />
          <Label htmlFor="community">Community Sharing board</Label>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          {community ? "Nothing shared with neighbours yet." : "Your fridge is empty. Scan some groceries above."}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {shown.map((i) => (
            <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 md:grid-cols-[minmax(0,1fr)_110px_auto]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium">{i.name}</span>
                  <Badge variant="outline">{i.category}</Badge>
                  <Badge variant="secondary">{i.source === "printed_label" ? "From Label" : "From Receipt"}</Badge>
                  {i.shared && <Badge className="bg-accent text-accent-foreground">Shared</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Bought {i.purchase_date} · Expires {i.expiry_date}</p>
              </div>
              <span className={`w-fit rounded-full border px-3 py-1 font-mono text-sm ${urgencyClass[urgency(i.days)]}`}>
                {i.days < 0 ? `${-i.days}d ago` : i.days === 0 ? "today" : `${i.days}d left`}
              </span>
              <div className="col-span-2 flex gap-2 md:col-span-1">
                <Button size="sm" onClick={() => consumeM.mutate(i.id)}><Check /> Consumed</Button>
                <Button size="sm" variant={i.shared ? "secondary" : "outline"} onClick={() => shareM.mutate({ id: i.id, shared: !i.shared })}>
                  <Share2 /> {i.shared ? "Unshare" : "Share with Neighbor"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Recipes({ expiring }: { expiring: FridgeItem[] }) {
  const gen = useServerFn(getRescueRecipes);
  const m = useMutation({
    mutationFn: () => gen({ data: { items: expiring.map((e) => e.name).slice(0, 20) } }),
    onSuccess: (r) => { if (r.error) toast.error(r.error); },
  });
  const recipes = m.data?.recipes ?? [];
  return (
    <section className="rounded-3xl border bg-ice p-6 text-primary-foreground shadow-sm">
      <span className="font-mono text-xs text-accent">03</span>
      <h2 className="text-2xl font-bold tracking-tight">AI Rescue Recipes</h2>
      <p className="text-sm opacity-80">Two 15-minute dishes using items expiring in under 2 days.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {expiring.map((e) => <Badge key={e.id} className="bg-danger/90 text-destructive-foreground">{e.name}</Badge>)}
        {expiring.length === 0 && <span className="text-sm opacity-80">Nothing urgent right now — great job.</span>}
      </div>
      <Button className="mt-5 bg-accent text-accent-foreground hover:bg-accent/90" disabled={expiring.length === 0 || m.isPending} onClick={() => m.mutate()}>
        {m.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />} Generate rescue recipes
      </Button>
      {recipes.length > 0 && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {recipes.map((r) => (
            <article key={r.title} className="rounded-2xl bg-card p-5 text-card-foreground">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><ChefHat className="size-4" /> {r.minutes} min</div>
              <h3 className="mt-1 text-lg font-bold">{r.title}</h3>
              <p className="mt-2 text-sm"><span className="font-medium">Rescues:</span> {r.uses.join(", ")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{r.ingredients.join(" · ")}</p>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">{r.steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
