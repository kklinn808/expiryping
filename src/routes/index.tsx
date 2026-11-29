import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Apple, Beef, CalendarIcon, Croissant, CupSoda, Milk, Package, ScanLine, ShoppingBasket, Soup, Camera, ChefHat, Leaf, Loader2, PiggyBank, Plus, Radio, Refrigerator, Share2, Sparkles, Trash2, TriangleAlert, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import {
  confirmPending, deleteItem, discardExpired, getRescueRecipes, listItems, markConsumed, scanGroceries, setShared, updatePending,
} from "@/lib/fridge.functions";
import { CATEGORIES, SHELF_LIFE_DAYS, daysLeft, estimateExpiry, normaliseCategory, savings, todayISO, urgency, type Category } from "@/lib/shelf-life";
import { fileToDataUrl } from "@/components/fridge/image-utils";
import type { FridgeItem } from "@/lib/fridge.server";

const itemsQuery = queryOptions({ queryKey: ["fridge-items"], queryFn: () => listItems() });
// Hide the incomplete community sharing UI for the showcase; retain its implementation.
const SHOW_COMMUNITY_SHARING = false;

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
  const expired = withDays.filter((i) => i.days < 0).length;
  const red = withDays.filter((i) => i.days >= 0 && urgency(i.days) === "red").length;
  const yellow = withDays.filter((i) => urgency(i.days) === "yellow").length;
  const saved = savings(consumed);
  const expiring = withDays.filter((i) => i.days >= 0 && i.days <= 3);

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
            label="Expiry alerts"
            value={
              <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                {expired > 0 && <span className="text-danger">{expired} <span className="text-sm text-muted-foreground">expired</span></span>}
                <span className="text-danger">{red}</span>
                <span className="text-base text-muted-foreground">urgent</span>
                <span className="text-warn">{yellow}</span>
                <span className="text-base text-muted-foreground">soon</span>
              </span>
            }
          />
          <Stat icon={<PiggyBank className="size-5" />} label="Est. saved" value={`S$${saved.sgd.toFixed(2)}`} />
          <Stat icon={<Leaf className="size-5" />} label="Est. CO₂ avoided" value={`${saved.co2Kg} kg`} />
        </section>

        <AddGroceries pending={pending} />
        <Inventory items={withDays} />
        <Recipes key={JSON.stringify(expiring.map((i) => [i.id, i.name, i.expiry_date, i.days]))} expiring={expiring} />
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

const categoryIcon: Record<string, typeof Apple> = {
  Produce: Apple, Dairy: Milk, "Meat & Seafood": Beef, "Cooked Food": Soup, Bakery: Croissant,
  Packaged: Package, Beverages: CupSoda, Other: ShoppingBasket,
};

function Thumb({ item, size = "size-16" }: { item: FridgeItem; size?: string }) {
  const Icon = categoryIcon[item.category] ?? ShoppingBasket;
  return item.image_thumb ? (
    <img src={item.image_thumb} alt={item.name} loading="lazy" className={`${size} shrink-0 rounded-xl border object-cover`} />
  ) : (
    <div className={`${size} grid shrink-0 place-items-center rounded-xl border bg-muted text-muted-foreground`}><Icon className="size-1/2" /></div>
  );
}

const isoToDate = (iso: string) => new Date(`${iso}T00:00:00`);
const fmtDate = (iso: string) => format(isoToDate(iso), "EEE, d MMM yyyy");

function ExpiryPicker({ value, onChange, label }: { value: string; onChange: (iso: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="lg" aria-label={label} className="h-12 w-full justify-start border-2 border-primary/40 text-left font-medium">
          <CalendarIcon className="text-primary" /> {fmtDate(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={isoToDate(value)} defaultMonth={isoToDate(value)} initialFocus className="p-3 pointer-events-auto"
          onSelect={(d) => { if (d) { onChange(format(d, "yyyy-MM-dd")); setOpen(false); } }} />
      </PopoverContent>
    </Popover>
  );
}

function AddGroceries({ pending }: { pending: FridgeItem[] }) {
  const qc = useQueryClient();
  const uploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const hydrated = useHydrated();
  const scan = useServerFn(scanGroceries);
  const confirm = useServerFn(confirmPending);
  const invalidate = () => qc.invalidateQueries({ queryKey: ["fridge-items"] });

  const scanM = useMutation({
    mutationFn: (v: { image: string; thumb: string }) =>
      scan({ data: { image: v.image, thumb: v.thumb, modes: ["purchase_date", "printed_label"] } }),
    onSuccess: (r) => {
      if (r.error) toast.error(r.error);
      else if (r.added === 0) toast.message("No food product found in that photo.");
      else toast.success(`${r.added} product${r.added > 1 ? "s" : ""} identified — check the expiry date`);
      void invalidate();
    },
    onError: () => toast.error("Upload failed. Please try again."),
  });
  const confirmM = useMutation({
    mutationFn: () => confirm(),
    onSuccess: (r) => {
      toast.success(`${r.confirmed} item${r.confirmed === 1 ? "" : "s"} added to your fridge.`);
      void invalidate();
    },
    onError: () => toast.error("Couldn't add items to your fridge. Please try again."),
  });

  async function onFile(f: File | undefined) {
    if (!f) return;
    const [image, thumb] = await Promise.all([fileToDataUrl(f), fileToDataUrl(f, 160)]);
    scanM.mutate({ image, thumb });
  }
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => { void onFile(e.target.files?.[0]); e.target.value = ""; };

  return (
    <section className="rounded-3xl border bg-card p-6 shadow-sm">
      <SectionTitle n="01" title="Add Groceries" sub="Scan your groceries and confirm their expiry dates before adding them to your fridge." />
      <input ref={uploadRef} type="file" accept="image/*" className="hidden" aria-label="Product photo" onChange={onChange} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Camera capture" onChange={onChange} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" className="h-14 px-6 text-base whitespace-normal text-center [&_svg]:size-3.5" onClick={() => uploadRef.current?.click()} disabled={!hydrated || scanM.isPending}>
          {scanM.isPending ? <Loader2 className="animate-spin" /> : <ScanLine />} Scan or Upload Photo
        </Button>
        <Button size="lg" variant="outline" className="h-14 whitespace-normal text-center [&_svg]:size-3.5" onClick={() => cameraRef.current?.click()} disabled={!hydrated || scanM.isPending}>
          <Camera /> Use camera
        </Button>
        {scanM.isPending && <span className="self-center text-sm text-muted-foreground">Identifying product…</span>}
      </div>

      {pending.length > 0 && (
        <div className="mt-6">
          <Badge variant="secondary" className="mb-3">Review Items</Badge>
          <div className="grid gap-4 md:grid-cols-2">{pending.map((p) => <PendingCard key={p.id} item={p} />)}</div>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button size="lg" className="whitespace-normal text-center [&_svg]:size-3.5" disabled={confirmM.isPending} onClick={() => confirmM.mutate()}>
              {confirmM.isPending ? <Loader2 className="animate-spin" /> : <Plus />} {confirmM.isPending ? "Adding..." : "Add to Fridge"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function PendingCard({ item }: { item: FridgeItem }) {
  const qc = useQueryClient();
  const [row, setRow] = useState(item);
  const save = useServerFn(updatePending);
  const del = useServerFn(deleteItem);
  const saveM = useMutation({
    mutationFn: (r: FridgeItem) => save({ data: { id: r.id, name: r.name, category: r.category as Category, source: r.source, purchase_date: r.purchase_date, expiry_date: r.expiry_date } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fridge-items"] }),
    onError: () => toast.error("Couldn't save that change"),
  });
  const delM = useMutation({ mutationFn: () => del({ data: { id: item.id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["fridge-items"] }) });
  const commit = (patch: Partial<FridgeItem>) => { const next = { ...row, ...patch }; setRow(next); saveM.mutate(next); };
  const suggested = estimateExpiry(row.purchase_date, normaliseCategory(row.category));
  const sel = "h-10 w-full rounded-md border bg-background px-2 text-sm";
  return (
    <div className="rounded-2xl border p-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
        <Thumb item={row} size="size-20" />
        <div className="min-w-0 space-y-2">
          <Input aria-label="Item name" value={row.name} onChange={(e) => setRow({ ...row, name: e.target.value })} onBlur={() => row.name && commit({})} />
          <select aria-label="Category" className={sel} value={row.category}
            onChange={(e) => { const c = normaliseCategory(e.target.value); commit({ category: c, expiry_date: estimateExpiry(row.purchase_date, c), source: "purchase_date" }); }}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <Button variant="ghost" size="icon" aria-label={`Remove ${row.name}`} onClick={() => delM.mutate()}><Trash2 /></Button>
      </div>
      <div className="mt-3">
        <Label className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">Expiry date</Label>
        <ExpiryPicker label={`Expiry date for ${row.name}`} value={row.expiry_date} onChange={(d) => commit({ expiry_date: d, source: "printed_label" })} />
        <p className="mt-1 text-xs text-muted-foreground">
          {row.expiry_date === suggested
            ? `Suggested from typical ${row.category} shelf life (${SHELF_LIFE_DAYS[normaliseCategory(row.category)]} days).`
            : <>Set by you. <button type="button" className="underline" onClick={() => commit({ expiry_date: suggested, source: "purchase_date" })}>Use suggestion ({fmtDate(suggested)})</button></>}
        </p>
      </div>
    </div>
  );
}

function Inventory({ items }: { items: (FridgeItem & { days: number })[] }) {
  const qc = useQueryClient();
  const [community, setCommunity] = useState(false);
  const consume = useServerFn(markConsumed);
  const share = useServerFn(setShared);
  const discard = useServerFn(discardExpired);
  const inv = () => qc.invalidateQueries({ queryKey: ["fridge-items"] });
  const consumeM = useMutation({ mutationFn: (id: string) => consume({ data: { id } }), onSuccess: () => { toast.success("Marked as consumed."); void inv(); }, onError: () => { toast.error("Couldn't mark this item as consumed. Check its expiry date."); void inv(); } });
  const shareM = useMutation({ mutationFn: (v: { id: string; shared: boolean }) => share({ data: v }), onSuccess: (_r, v) => { toast.success(v.shared ? "Posted to the Community Sharing board" : "Removed from the board"); void inv(); }, onError: () => { toast.error("Couldn't update sharing. Check the expiry date."); void inv(); } });
  const discardM = useMutation({ mutationFn: (id: string) => discard({ data: { id } }), onSuccess: () => { toast.success("Expired item removed from your fridge."); void inv(); }, onError: () => { toast.error("Couldn't remove the item. Please try again."); void inv(); } });
  const busy = consumeM.isPending || shareM.isPending || discardM.isPending;
  const shown = SHOW_COMMUNITY_SHARING && community ? items.filter((i) => i.shared && i.days >= 0) : items;

  return (
    <section className="rounded-3xl border bg-card p-6 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <SectionTitle n="02" title="My Fridge Inventory" sub="Sorted by what expires first." />
        {SHOW_COMMUNITY_SHARING && (
          <div className="flex items-center gap-2 rounded-full border px-4 py-2">
            <Switch id="community" checked={community} onCheckedChange={setCommunity} />
            <Label htmlFor="community">Community Sharing board</Label>
          </div>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          {SHOW_COMMUNITY_SHARING && community ? "Nothing shared with neighbours yet." : "Your fridge is empty. Scan some groceries above."}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {shown.map((i) => (
            <li key={i.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 md:grid-cols-[auto_minmax(0,1fr)_110px_auto]">
              <Thumb item={i} size="size-14" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium">{i.name}</span>
                  <Badge variant="outline">{i.category}</Badge>
                  {SHOW_COMMUNITY_SHARING && i.shared && i.days >= 0 && <Badge className="bg-accent text-accent-foreground">Shared</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Expires {fmtDate(i.expiry_date)}</p>
              </div>
              <span className={`w-fit rounded-full border px-3 py-1 font-mono text-sm ${urgencyClass[urgency(i.days)]}`}>
                {i.days < 0 ? "Expired" : i.days === 0 ? "Today" : `${i.days}d left`}
              </span>
              <div className="col-span-3 flex gap-2 md:col-span-1">
                {i.days < 0 ? (
                  <Button size="sm" variant="destructive" disabled={busy} onClick={() => { if (window.confirm(`Throw away ${i.name} and remove it from your fridge inventory?`)) discardM.mutate(i.id); }}><Trash2 /> Throw away</Button>
                ) : (
                  <>
                    <Button size="sm" disabled={busy} onClick={() => consumeM.mutate(i.id)}><Check /> Consumed</Button>
                    {SHOW_COMMUNITY_SHARING && (
                      <Button size="sm" disabled={busy} variant={i.shared ? "secondary" : "outline"} onClick={() => shareM.mutate({ id: i.id, shared: !i.shared })}>
                        <Share2 /> {i.shared ? "Unshare" : "Share with Neighbor"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Recipes({ expiring }: { expiring: (FridgeItem & { days: number })[] }) {
  const gen = useServerFn(getRescueRecipes);
  const m = useMutation({
    mutationFn: () => gen({ data: { items: expiring.map((e) => e.id).slice(0, 20) } }),
    onSuccess: (r) => { if (r.error) toast.error(r.error); },
    onError: () => toast.error("Couldn't generate recipes. Please try again."),
  });
  const recipes = m.data?.recipes ?? [];
  return (
    <section className="rounded-3xl border bg-ice p-6 text-primary-foreground shadow-sm">
      <span className="font-mono text-xs text-accent">03</span>
      <h2 className="text-2xl font-bold tracking-tight">AI Rescue Recipes</h2>
      <p className="text-sm opacity-80">Discover AI-powered recipe suggestions using groceries nearing expiry to reduce food waste.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {expiring.map((e) => (
          <Badge key={e.id} variant="outline" className={e.days <= 1 ? "bg-danger/90 text-destructive-foreground border-danger" : "bg-warn text-foreground border-warn"}>
            {e.name} · {e.days === 0 ? "Today" : `${e.days}d left`}
          </Badge>
        ))}
        {expiring.length === 0 && <span className="text-sm opacity-80">No groceries nearing expiry. Check back when ingredients need rescuing.</span>}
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
