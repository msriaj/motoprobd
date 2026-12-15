import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hit, clientIp } from "@/lib/ratelimit";
import { type SP, one } from "@/lib/flash";
import { Breadcrumb, PageTitle } from "@/components/shop/bits";

export const metadata = {
  title: "Track your order",
  description: "Check the status of your MotoPro order with your order number and phone number.",
  alternates: { canonical: "/track" },
};

async function track(fd: FormData) {
  "use server";
  const orderNo = String(fd.get("orderNo") ?? "").trim().toUpperCase();
  const phone = String(fd.get("phone") ?? "").replace(/\s|-/g, "");
  if (!hit(`track:${await clientIp()}`, 10, 15 * 60_000).ok) redirect("/track?err=busy");
  const o = await db.order.findFirst({ where: { orderNo, phone } });
  redirect(o ? `/order/${o.id}` : "/track?err=1");
}

export default async function Track({ searchParams }: { searchParams: SP }) {
  const err = one((await searchParams).err);
  return (
    <>
    <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Track order" }]} />
    <PageTitle sub="Enter your order number and the mobile number used at checkout">Track your Order</PageTitle>
    <div className="mx-auto max-w-md px-4">
      <form action={track} className="space-y-4">
        {err && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{err === "busy" ? "Too many tries. Please wait 15 minutes or call us." : "No order found with that number and phone."}</p>}
        <div><label className="gp-label">Order number</label><input className="gp-input" name="orderNo" placeholder="ORD-000123" required /></div>
        <div><label className="gp-label">Mobile number</label><input className="gp-input" name="phone" placeholder="01XXXXXXXXX" required /></div>
        <button className="gp-btn h-12 w-full">Track</button>
      </form>
    </div>
    </>
  );
}
