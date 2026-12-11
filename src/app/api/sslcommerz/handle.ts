import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validatePayment, sslConfigured } from "@/lib/sslcommerz";
import { markOrderPaid, markOrderPaymentFailed } from "@/lib/services/orders";

const app = () => process.env.APP_URL ?? "http://localhost:3000";

async function form(req: Request) {
  const fd = await req.formData();
  return { tranId: String(fd.get("tran_id") ?? ""), valId: String(fd.get("val_id") ?? ""), status: String(fd.get("status") ?? "") };
}

/** Validates with SSLCommerz and books the order. Returns order id if paid. */
async function confirm(tranId: string, valId: string): Promise<boolean> {
  if (!tranId || !valId) return false;
  const v = await validatePayment(valId);
  if (!v.ok || v.tranId !== tranId || v.amount === undefined) return false;
  await markOrderPaid(tranId, valId, v.amount);
  return true;
}

async function orderUrl(tranId: string, payment: string) {
  const o = tranId ? await db.order.findUnique({ where: { tranId }, select: { id: true } }) : null;
  return new URL(o ? `/order/${o.id}?payment=${payment}` : "/", app());
}

export async function success(req: Request) {
  const { tranId, valId } = await form(req);
  let ok = false;
  try { ok = await confirm(tranId, valId); } catch (e) { console.error("SSLCommerz success error", e); }
  if (!ok) await markOrderPaymentFailed(tranId);
  return NextResponse.redirect(await orderUrl(tranId, ok ? "success" : "failed"), 303);
}

export async function failOrCancel(req: Request, kind: "failed" | "cancelled") {
  const { tranId } = await form(req);
  await markOrderPaymentFailed(tranId);
  return NextResponse.redirect(await orderUrl(tranId, kind), 303);
}

export async function ipn(req: Request) {
  if (!sslConfigured()) return NextResponse.json({ ok: false, error: "not configured" }, { status: 400 });
  const { tranId, valId, status } = await form(req);
  try {
    if (status === "VALID" || status === "VALIDATED") await confirm(tranId, valId);
    else if (status === "FAILED" || status === "CANCELLED") await markOrderPaymentFailed(tranId);
  } catch (e) { console.error("SSLCommerz IPN error", e); return NextResponse.json({ ok: false }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
