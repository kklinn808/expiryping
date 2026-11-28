import { timingSafeEqual } from "node:crypto";
import { singaporeToday, toFridgeAlert, type AlertItem } from "./fridge-alerts";

async function loadAlertItems(): Promise<AlertItem[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Page through every matching row instead of silently truncating at the API row cap.
  const items: AlertItem[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabaseAdmin
      .from("fridge_items")
      .select("id,name,expiry_date")
      .eq("status", "in_fridge")
      .eq("alert_enabled", true)
      .order("expiry_date", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error("Unable to load fridge alerts");
    items.push(...(data ?? []));
    if (!data || data.length < pageSize) return items;
  }
}

export async function handleFridgeAlerts(request: Request, secret: string | undefined): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  const given = request.headers.get("x-device-secret");
  if (!secret || !given) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  }
  const expectedBytes = Buffer.from(secret, "utf8");
  const givenBytes = Buffer.from(given, "utf8");
  if (expectedBytes.length !== givenBytes.length || !timingSafeEqual(expectedBytes, givenBytes)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  }
  if (request.method !== "GET") {
    return Response.json({ error: "method not allowed" }, { status: 405, headers: { ...headers, Allow: "GET" } });
  }
  try {
    const today = singaporeToday();
    const items = await loadAlertItems();
    return Response.json({ items: items.map((item) => toFridgeAlert(item, today)) }, { headers });
  } catch {
    // Never send or log database errors, credentials, or the device header.
    return Response.json({ error: "unable to retrieve alerts" }, { status: 500, headers });
  }
}