import type { Prisma } from "@prisma/client";

type Num = number | string | Prisma.Decimal | null | undefined;

export function toNum(v: Num): number {
  if (v === null || v === undefined) return 0;
  return typeof v === "number" ? v : Number(v.toString());
}

export function taka(v: Num): string {
  const n = toNum(v);
  return (n < 0 ? "−৳" : "৳") + Math.abs(n).toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function dt(d: Date | string): string {
  return new Date(d).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export function dateOnly(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric" });
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Start of a day in Asia/Dhaka (UTC+6) as a UTC Date. */
export function dhakaDayStart(d = new Date()): Date {
  const shifted = new Date(d.getTime() + 6 * 3600_000);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - 6 * 3600_000);
}

export function dhakaMonthStart(d = new Date()): Date {
  const shifted = new Date(d.getTime() + 6 * 3600_000);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) - 6 * 3600_000);
}

/** Parse a yyyy-mm-dd input as Dhaka midnight. */
export function parseDhakaDate(s: string | undefined, fallback: Date): Date {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return fallback;
  return new Date(new Date(s + "T00:00:00Z").getTime() - 6 * 3600_000);
}

export function toInputDate(d: Date): string {
  return new Date(d.getTime() + 6 * 3600_000).toISOString().slice(0, 10);
}
