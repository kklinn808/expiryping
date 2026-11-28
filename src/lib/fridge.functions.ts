import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { CATEGORIES } from "./shelf-life";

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
    const { error } = await supabaseAdmin.from("fridge_items").update({ status: "consumed", shared: false }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setShared = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id, shared: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("fridge_items").update({ shared: data.shared }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getRescueRecipes = createServerFn({ method: "POST" })
  .validator((d) => z.object({ items: z.array(z.string().max(80)).min(1).max(20) }).parse(d))
  .handler(async ({ data }) => {
    const { rescueRecipes } = await import("./fridge.server");
    try {
      return { recipes: await rescueRecipes(data.items), error: null as string | null };
    } catch (e) {
      console.error("recipes failed", e);
      return { recipes: [], error: "Couldn't generate recipes right now. Try again shortly." };
    }
  });
