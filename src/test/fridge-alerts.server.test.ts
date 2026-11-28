// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleFridgeAlerts } from "@/lib/fridge-alerts.server";

const db = vi.hoisted(() => {
  const query = {
    select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(),
  };
  return { from: vi.fn(), query };
});
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: db.from },
}));

// Synthetic test fixture only; never read real environment credentials in these tests.
const fixture = "test-only-device-credential";
const request = (credential?: string, method = "GET") => new Request("https://example.test/api/public/fridge-alerts", {
  method,
  headers: credential === undefined ? {} : { "x-device-secret": credential },
});

beforeEach(() => {
  vi.clearAllMocks();
  db.from.mockReturnValue(db.query);
  db.query.select.mockReturnValue(db.query);
  db.query.eq.mockReturnValue(db.query);
  db.query.order.mockReturnValue(db.query);
  db.query.range.mockResolvedValue({ data: [], error: null });
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-28T16:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("read-only device handler", () => {
  it("rejects missing device authentication before querying", async () => {
    const response = await handleFridgeAlerts(request(), fixture);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(db.from).not.toHaveBeenCalled();
  });
  it("rejects incorrect authentication before querying", async () => {
    const response = await handleFridgeAlerts(request("incorrect-test-credential"), fixture);
    expect(response.status).toBe(401);
    expect(db.from).not.toHaveBeenCalled();
  });
  it("fails closed when the dedicated device secret is not configured", async () => {
    const response = await handleFridgeAlerts(request(fixture), undefined);
    expect(response.status).toBe(401);
    expect(db.from).not.toHaveBeenCalled();
  });
  it("only queries in_fridge items with alerts enabled", async () => {
    const response = await handleFridgeAlerts(request(fixture), fixture);
    expect(response.status).toBe(200);
    expect(db.from).toHaveBeenCalledWith("fridge_items");
    expect(db.query.eq).toHaveBeenCalledWith("status", "in_fridge");
    expect(db.query.eq).toHaveBeenCalledWith("alert_enabled", true);
    expect(db.query.select).toHaveBeenCalledWith("id,name,expiry_date");
    expect(await response.json()).toEqual({ items: [] });
  });
  it("returns authorized JSON with Singapore-calendar days and no caching", async () => {
    db.query.range.mockResolvedValue({ data: [{ id: "item-1", name: "Milk", expiry_date: "2026-11-29" }], error: null });
    const response = await handleFridgeAlerts(request(fixture), fixture);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(await response.json()).toEqual({ items: [{ id: "item-1", name: "Milk", expiry_date: "2026-11-29", days_left: 0, urgency: "critical" }] });
  });
  it("rejects write methods without querying", async () => {
    const response = await handleFridgeAlerts(request(fixture, "POST"), fixture);
    expect(response.status).toBe(405);
    expect(db.from).not.toHaveBeenCalled();
  });
  it("returns generic errors without disclosing database details", async () => {
    db.query.range.mockResolvedValue({ data: null, error: { message: "synthetic internal failure" } });
    const response = await handleFridgeAlerts(request(fixture), fixture);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "unable to retrieve alerts" });
  });
  it("reads subsequent pages instead of truncating matching items", async () => {
    const firstPage = Array.from({ length: 500 }, (_, i) => ({ id: `item-${i}`, name: "Milk", expiry_date: "2026-11-29" }));
    db.query.range.mockResolvedValueOnce({ data: firstPage, error: null });
    db.query.range.mockResolvedValueOnce({ data: [{ id: "last", name: "Eggs", expiry_date: "2026-11-30" }], error: null });
    const response = await handleFridgeAlerts(request(fixture), fixture);
    const body = await response.json() as { items: unknown[] };
    expect(body.items).toHaveLength(501);
    expect(db.query.range).toHaveBeenNthCalledWith(1, 0, 499);
    expect(db.query.range).toHaveBeenNthCalledWith(2, 500, 999);
  });
});