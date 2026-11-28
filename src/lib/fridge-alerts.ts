import { daysLeft } from "./shelf-life";

export type AlertUrgency = "expired" | "critical" | "warning" | "safe";
export type AlertItem = {
  id: string;
  name: string;
  expiry_date: string;
};

export function singaporeToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  const year = part("year");
  const month = part("month");
  const day = part("day");
  if (!year || !month || !day) throw new Error("Unable to calculate calendar date");
  return `${year}-${month}-${day}`;
}

export function alertUrgency(days: number): AlertUrgency {
  if (days < 0) return "expired";
  if (days <= 1) return "critical";
  if (days <= 3) return "warning";
  return "safe";
}

export function toFridgeAlert(item: AlertItem, today: string) {
  const days_left = daysLeft(item.expiry_date, today);
  return {
    id: item.id,
    name: item.name,
    expiry_date: item.expiry_date,
    days_left,
    urgency: alertUrgency(days_left),
  };
}