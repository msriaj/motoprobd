import { NextResponse } from "next/server";
import { shopSuggest } from "@/lib/services/productSearch";

/** GET /api/search?q=pad+pulsar — live suggestions for the shop search box (public; no cost prices). */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  const data = q.length < 2 ? { total: 0, items: [] } : await shopSuggest(q, 6);
  return NextResponse.json(data, { headers: { "Cache-Control": "public, max-age=60" } });
}
