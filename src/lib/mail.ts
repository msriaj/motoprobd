import nodemailer from "nodemailer";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { SITE, tk } from "@/lib/site";
import { toNum } from "@/lib/format";

/** SMTP + which order emails go out. Stored in Setting "mail". The password never leaves the server. */
export type MailSettings = {
  enabled: boolean;
  host: string; port: number; secure: boolean; user: string; pass: string;
  fromName: string; fromEmail: string;
  adminEmails: string; // comma separated
  onNewOrder: boolean; onConfirmed: boolean; onShipped: boolean; onCancelled: boolean; onDelivered: boolean;
  reviewUrl: string; // Google review link in the delivered email
};
export const MAIL_DEFAULTS: MailSettings = {
  enabled: false, host: "", port: 587, secure: false, user: "", pass: "",
  fromName: SITE.name, fromEmail: "", adminEmails: "",
  onNewOrder: true, onConfirmed: true, onShipped: true, onCancelled: true, onDelivered: true,
  reviewUrl: "https://search.google.com/local/writereview?placeid=ChIJrXNsOgDDVTcR1MMbyGq6XtM",
};

export async function getMail(): Promise<MailSettings> {
  const row = await db.setting.findUnique({ where: { key: "mail" } });
  return { ...MAIL_DEFAULTS, ...((row?.value ?? {}) as Partial<MailSettings>) };
}
export async function saveMail(m: MailSettings) {
  const v = m as unknown as Prisma.InputJsonValue;
  await db.setting.upsert({ where: { key: "mail" }, create: { key: "mail", value: v }, update: { value: v } });
}

export const adminList = (m: MailSettings) => m.adminEmails.split(/[,\s;]+/).map((e) => e.trim()).filter((e) => /^\S+@\S+\.\S+$/.test(e));

export async function sendMail(m: MailSettings, to: string | string[], subject: string, html: string) {
  if (!m.host || !m.fromEmail) throw new Error("Fill in the SMTP server and the From email first");
  const t = nodemailer.createTransport({
    host: m.host, port: m.port, secure: m.secure,
    auth: m.user ? { user: m.user, pass: m.pass } : undefined,
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 20_000,
  });
  await t.sendMail({ from: { name: m.fromName || SITE.name, address: m.fromEmail }, to, subject, html, text: toText(html) });
}

// ---------- templates ----------
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const toText = (html: string) => html.replace(/<br\s*\/?>/g, "\n").replace(/<\/(p|tr|h1|h2|div)>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, "\n\n").trim();
const URL_BASE = `https://${SITE.domain}`;
const AREA: Record<string, string> = { INSIDE_DHAKA: "Inside Dhaka", OUTSIDE_DHAKA: "Outside Dhaka", PICKUP: "Showroom pickup" };
const PAY: Record<string, string> = { COD: "Cash on delivery", SSLCOMMERZ: "Paid online" };

export function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Helvetica,Arial,sans-serif;color:#18181b">
<div style="max-width:560px;margin:0 auto;padding:24px 12px">
<div style="background:#dc2626;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-size:20px;font-weight:bold">${esc(SITE.name)}</div>
<div style="background:#fff;padding:20px;border-radius:0 0 12px 12px">
<h1 style="margin:0 0 12px;font-size:18px">${esc(title)}</h1>${body}</div>
<p style="font-size:12px;color:#71717a;text-align:center;margin:16px 0 0">${esc(SITE.name)} · ${esc(SITE.address)}<br><a href="${URL_BASE}" style="color:#71717a">${esc(SITE.domain)}</a></p>
</div></body></html>`;
}

type MailOrder = Prisma.OrderGetPayload<{ include: { items: true } }>;

function itemsTable(o: MailOrder) {
  const rows = o.items.map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #f4f4f5">${esc(i.name)} × ${i.qty}</td><td style="padding:6px 0;border-bottom:1px solid #f4f4f5;text-align:right;white-space:nowrap">${tk(toNum(i.price) * i.qty)}</td></tr>`).join("");
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0">${rows}
<tr><td style="padding:6px 0;color:#71717a">Delivery</td><td style="padding:6px 0;text-align:right">${tk(toNum(o.deliveryCharge))}</td></tr>
<tr><td style="padding:6px 0;font-weight:bold">Total</td><td style="padding:6px 0;text-align:right;font-weight:bold">${tk(toNum(o.total))}</td></tr></table>`;
}
const p = (s: string) => `<p style="margin:0 0 10px;font-size:14px;line-height:1.5">${s}</p>`;
const trackBtn = `<p style="margin:16px 0 0"><a href="${URL_BASE}/track" style="display:inline-block;background:#18181b;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px">Track your order</a></p>`;

export type OrderEvent = "NEW" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";

export function orderEmail(ev: OrderEvent, o: MailOrder, reviewUrl = MAIL_DEFAULTS.reviewUrl): { subject: string; html: string } {
  const hi = p(`Hi ${esc(o.name)},`);
  const info = p(`Order <b>${esc(o.orderNo)}</b> · ${esc(PAY[o.paymentMethod] ?? o.paymentMethod)} · ${esc(AREA[o.area] ?? o.area)}`);
  switch (ev) {
    case "CONFIRMED":
      return { subject: `Order ${o.orderNo} confirmed`, html: layout("Your order is confirmed", hi + p("Thanks for your order. We've confirmed it and are getting it ready.") + info + itemsTable(o) + trackBtn) };
    case "SHIPPED":
      return { subject: `Order ${o.orderNo} is on its way`, html: layout("Your order is on its way", hi + p(o.area === "PICKUP" ? "Your order is ready for pickup at our showroom." : "Your order has been handed to the courier.") + info + itemsTable(o) + trackBtn) };
    case "DELIVERED": {
      const review = /^https:\/\//.test(reviewUrl) ? `<div style="margin:16px 0 0;padding:16px;border:1px solid #e4e4e7;border-radius:10px;text-align:center">
<p style="margin:0 0 6px;font-size:15px;font-weight:bold">How did we do?</p>
<p style="margin:0 0 6px;font-size:22px;color:#f59e0b;letter-spacing:2px">★★★★★</p>
<p style="margin:0 0 12px;font-size:13px;color:#52525b">A short Google review helps other riders find us.</p>
<a href="${esc(reviewUrl)}" style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:bold">Rate us on Google</a></div>` : "";
      return { subject: `Order ${o.orderNo} delivered`, html: layout("Your order was delivered", hi + p(o.area === "PICKUP" ? "Thanks for picking up your order." : "Your order has been delivered. We hope everything fits well.") + info + itemsTable(o) + review) };
    }
    case "CANCELLED":
      return { subject: `Order ${o.orderNo} cancelled`, html: layout("Your order was cancelled", hi + p(`Your order <b>${esc(o.orderNo)}</b> has been cancelled.`)
        + (o.cancelReason ? `<div style="margin:0 0 12px;padding:12px 14px;background:#f4f4f5;border-radius:8px;font-size:14px;line-height:1.5"><b>Reason:</b> ${esc(o.cancelReason)}</div>` : "") + (o.refundAmount ? p(`Refund: <b>${tk(toNum(o.refundAmount))}</b>${o.refundMethod ? ` (${esc(o.refundMethod)})` : ""}.`) : "") + itemsTable(o)) };
    case "NEW":
      return { subject: `New order ${o.orderNo} · ${tk(toNum(o.total))}`, html: layout(`New order ${o.orderNo}`,
        p(`<b>${esc(o.name)}</b> · ${esc(o.phone)}${o.email ? ` · ${esc(o.email)}` : ""}`) + p(`${esc(o.address)}<br>${esc(AREA[o.area] ?? o.area)} · ${esc(PAY[o.paymentMethod] ?? o.paymentMethod)} (${esc(o.paymentStatus)})`)
        + (o.note ? p(`<b>Note:</b> ${esc(o.note)}`) : "") + itemsTable(o)
        + `<p style="margin:16px 0 0"><a href="${URL_BASE}/admin/orders/${esc(o.id)}" style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px">Open order</a></p>`) };
  }
}

const FLAG: Record<OrderEvent, keyof MailSettings> = { NEW: "onNewOrder", CONFIRMED: "onConfirmed", SHIPPED: "onShipped", DELIVERED: "onDelivered", CANCELLED: "onCancelled" };

/** Sends the order email if it's switched on. Never throws: a mail problem must not break an order. */
export async function notifyOrder(ev: OrderEvent, orderId: string) {
  try {
    const m = await getMail();
    if (!m.enabled || !m[FLAG[ev]]) return;
    const o = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!o) return;
    const to = ev === "NEW" ? adminList(m) : o.email ? [o.email] : [];
    if (!to.length) return;
    const { subject, html } = orderEmail(ev, o, m.reviewUrl);
    await sendMail(m, to, subject, html);
  } catch (e) {
    console.error(`Order email ${ev} for ${orderId} failed:`, e instanceof Error ? e.message : e);
  }
}
