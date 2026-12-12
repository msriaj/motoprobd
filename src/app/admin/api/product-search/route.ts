import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { searchProducts } from "@/lib/services/productSearch";

/** GET /admin/api/product-search?q=pad+pulsar[&active=1] — used by the ProductPicker in admin forms. */
export async function GET(req: Request) {
  await requireUser();
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").slice(0, 80);
  const hits = await searchProducts(q, { limit: 20, activeOnly: u.searchParams.get("active") === "1" });
  return NextResponse.json(hits, { headers: { "Cache-Control": "no-store" } });
}
