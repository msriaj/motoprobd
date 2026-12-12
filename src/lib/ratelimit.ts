import "server-only";
import { headers } from "next/headers";

/**
 * Small in-memory rate limiter (fixed window). Good for one server process, which is how MotoPro is deployed.
 * If you ever run several app instances, move this to Postgres or Redis.
 */
const buckets = new Map<string, { n: number; reset: number }>();

export function hit(key: string, limit: number, windowMs: number): { ok: boolean; retryInMin: number } {
  const now = Date.now();
  if (buckets.size > 5000) for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  const b = buckets.get(key);
  if (!b || b.reset < now) { buckets.set(key, { n: 1, reset: now + windowMs }); return { ok: true, retryInMin: 0 }; }
  b.n++;
  return { ok: b.n <= limit, retryInMin: Math.ceil((b.reset - now) / 60000) };
}

export function clear(key: string) { buckets.delete(key); }

/** Visitor IP as seen behind nginx (X-Forwarded-For / X-Real-IP), "local" when absent. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
}
