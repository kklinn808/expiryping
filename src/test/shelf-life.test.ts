import { describe, expect, it } from "vitest";
import { daysLeft, estimateExpiry, savings, urgency } from "@/lib/shelf-life";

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
  it("sums SGD saved and CO2", () => {
    expect(savings([{ price_sgd: 4, weight_kg: 1 }, { price_sgd: 2.5, weight_kg: 0.2 }])).toEqual({ sgd: 6.5, co2Kg: 3 });
  });
});
