import { describe, expect, it } from "vitest";
import { alertUrgency, singaporeToday, toFridgeAlert } from "@/lib/fridge-alerts";

describe("device expiry calendar and urgency", () => {
  it("uses Singapore's date at midnight, even when UTC is still yesterday", () => {
    expect(singaporeToday(new Date("2026-11-28T15:59:59Z"))).toBe("2026-11-28");
    expect(singaporeToday(new Date("2026-11-28T16:00:00Z"))).toBe("2026-11-29");
  });
  it("marks dates before today as expired", () => {
    expect(alertUrgency(-1)).toBe("expired");
  });
  it("marks zero to one days remaining as critical", () => {
    expect(alertUrgency(0)).toBe("critical");
    expect(alertUrgency(1)).toBe("critical");
  });
  it("marks two to three days remaining as warning", () => {
    expect(alertUrgency(2)).toBe("warning");
    expect(alertUrgency(3)).toBe("warning");
  });
  it("marks more than three days remaining as safe", () => {
    expect(alertUrgency(4)).toBe("safe");
  });
  it("returns exactly the requested fields and counts calendar days across a month boundary", () => {
    expect(toFridgeAlert({ id: "item-1", name: "Milk", expiry_date: "2026-12-01" }, "2026-11-29")).toEqual({
      id: "item-1", name: "Milk", expiry_date: "2026-12-01", days_left: 2, urgency: "warning",
    });
  });
});