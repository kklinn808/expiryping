import { describe, expect, it } from "vitest";
import { daysLeft, estimateExpiry, savings, todayISO, urgency } from "@/lib/shelf-life";

describe("shelf life", () => {
  it("estimates expiry from purchase date by category", () => {
    expect(estimateExpiry("2026-11-28", "Meat & Seafood")).toBe("2026-11-30");
  });
  it("counts days left", () => {
    expect(daysLeft("2026-12-01", "2026-11-28")).toBe(3);
  });
  it("colour-codes days left", () => {
    expect(urgency(1)).toBe("red");
    expect(urgency(3)).toBe("yellow");
    expect(urgency(4)).toBe("green");
  });
  it("uses the Singapore calendar across midnight", () => {
    expect(todayISO(new Date("2026-11-28T15:59:59Z"))).toBe("2026-11-28");
    expect(todayISO(new Date("2026-11-28T16:00:00Z"))).toBe("2026-11-29");
  });
  it("counts only food consumed within zero to three days of expiry", () => {
    const updated_at = "2026-11-28T16:00:00Z";
    const item = (expiry_date: string) => ({ price_sgd: 4, weight_kg: 1, expiry_date, updated_at });
    expect(savings([item("2026-11-28"), item("2026-11-29"), item("2026-11-30"), item("2026-12-02"), item("2026-12-03")])).toEqual({ sgd: 12, co2Kg: 7.5 });
  });
  it("does not count records without a valid consumption timestamp", () => {
    expect(savings([{ price_sgd: 4, weight_kg: 1, expiry_date: "2026-11-29", updated_at: "invalid" }])).toEqual({ sgd: 0, co2Kg: 0 });
  });
});
