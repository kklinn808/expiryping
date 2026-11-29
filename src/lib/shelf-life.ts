// Client-safe helpers: shelf-life estimates, days left and savings maths.
export const CATEGORIES = [
  "Produce",
  "Dairy",
  "Meat & Seafood",
  "Cooked Food",
  "Bakery",
  "Packaged",
  "Beverages",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];
export type Source = "purchase_date" | "printed_label";

/** Typical fridge shelf life in days, used when no expiry label is printed. */
export const SHELF_LIFE_DAYS: Record<Category, number> = {
  Produce: 5,
  Dairy: 7,
  "Meat & Seafood": 2,
  "Cooked Food": 3,
  Bakery: 4,
  Packaged: 30,
  Beverages: 10,
  Other: 5,
};

/** kg CO2e avoided per kg of food not wasted. */
export const CO2_PER_KG = 2.5;

export function normaliseCategory(c: string | null | undefined): Category {
  const hit = CATEGORIES.find((x) => x.toLowerCase() === (c ?? "").toLowerCase());
  return hit ?? "Other";
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function estimateExpiry(purchaseDate: string, category: Category): string {
  return addDays(purchaseDate, SHELF_LIFE_DAYS[category]);
}

export function daysLeft(expiryDate: string, today: string): number {
  const ms = Date.parse(`${expiryDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export type Urgency = "red" | "yellow" | "green";
/** Red: 1 day or less (or expired). Yellow: 2–3 days. Green: more. */
export function urgency(days: number): Urgency {
  if (days <= 1) return "red";
  if (days <= 3) return "yellow";
  return "green";
}

export function savings(consumed: { price_sgd: number; weight_kg: number; expiry_date: string; updated_at: string }[]) {
  // Freeze eligibility at consumption, not at the current date.
  const rescued = consumed.filter((i) => {
    const consumedAt = new Date(i.updated_at);
    if (!Number.isFinite(consumedAt.getTime())) return false;
    const days = daysLeft(i.expiry_date, todayISO(consumedAt));
    return days >= 0 && days <= 3;
  });
  const sgd = rescued.reduce((s, i) => s + Number(i.price_sgd), 0);
  const kg = rescued.reduce((s, i) => s + Number(i.weight_kg), 0);
  return { sgd: Math.round(sgd * 100) / 100, co2Kg: Math.round(kg * CO2_PER_KG * 10) / 10 };
}

export function todayISO(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
