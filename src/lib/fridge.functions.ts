import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { addDays, CATEGORIES, daysLeft, todayISO } from "./shelf-life";

const id = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const listItems = createServerFn({ method: "GET" }).handler(async () => {
  const { listAll } = await import("./fridge.server");
  return listAll();
});

export const scanGroceries = createServerFn({ method: "POST" })
  .validator((d) =>
    z.object({
      image: z.string().startsWith("data:image/").max(6_000_000),
      modes: z.array(z.enum(["purchase_date", "printed_label"])).min(1).max(2),
      thumb: z.string().startsWith("data:image/").max(80_000).nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { scanImage } = await import("./fridge.server");
    try {
      return { added: await scanImage(data.image, data.modes, data.thumb), error: null as string | null };
    } catch (e) {
      console.error("scan failed", e);
      return { added: 0, error: "We couldn't read that image. Try a clearer photo." };
    }
  });

export const updatePending = createServerFn({ method: "POST" })
  .validator((d) =>
    z.object({
      id,
      name: z.string().min(1).max(80),
      category: z.enum(CATEGORIES),
      source: z.enum(["purchase_date", "printed_label"]),
      purchase_date: date,
      expiry_date: date,
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id: rowId, ...rest } = data;
    const { error } = await supabaseAdmin.from("fridge_items").update(rest).eq("id", rowId).eq("status", "pending");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteItem = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("fridge_items").delete().eq("id", data.id).eq("status", "pending");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const confirmPending = createServerFn({ method: "POST" }).handler(async () => {
  const { confirmAllPending } = await import("./fridge.server");
  return { confirmed: await confirmAllPending() };
});

export const markConsumed = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date();
    const { data: rows, error } = await supabaseAdmin.from("fridge_items")
      .update({ status: "consumed", shared: false, updated_at: now.toISOString() })
      .eq("id", data.id).eq("status", "in_fridge").gte("expiry_date", todayISO(now)).select("id,expiry_date");
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("Item is expired or no longer in your fridge.");
    return { ok: true };
  });

export const discardExpired = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.from("fridge_items")
      .delete().eq("id", data.id).eq("status", "in_fridge").lt("expiry_date", todayISO()).select("id");
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("Item is not expired or no longer in your fridge.");
    return { ok: true };
  });

export const setShared = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id, shared: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin.from("fridge_items").update({ shared: data.shared }).eq("id", data.id).eq("status", "in_fridge");
    if (data.shared) query = query.gte("expiry_date", todayISO());
    const { data: rows, error } = await query.select("id");
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("Item is expired or no longer in your fridge.");
    return { ok: true };
  });

export const getRescueRecipes = createServerFn({ method: "POST" })
  .validator((d) => z.object({ items: z.array(id).min(1).max(20) }).parse(d))
  .handler(async ({ data }) => {
    const { rescueRecipes } = await import("./fridge.server");
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const today = todayISO();
      const { data: eligible, error } = await supabaseAdmin.from("fridge_items").select("name,expiry_date")
        .eq("status", "in_fridge").gte("expiry_date", today).lte("expiry_date", addDays(today, 3)).in("id", data.items)
        .order("expiry_date", { ascending: true });
      if (error) throw new Error(error.message);
      const groceries = (eligible ?? []).map((i) => ({ name: i.name, daysLeft: daysLeft(i.expiry_date, today) }));
      if (groceries.length === 0) return { recipes: [], error: "No eligible unexpired food to rescue." };
      return { recipes: await rescueRecipes(groceries), error: null as string | null };
    } catch (e) {
      console.error("recipes failed", e);
      return { recipes: [], error: "Couldn't generate recipes right now. Try again shortly." };
    }
  });
