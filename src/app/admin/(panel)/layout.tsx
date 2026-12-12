import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, logout } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";
import { getSite } from "@/lib/cms";

async function doLogout() {
  "use server";
  await logout();
  redirect("/admin/login");
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [pendingOrders, site] = await Promise.all([db.order.count({ where: { status: "PENDING" } }), getSite()]);
  return <AdminShell user={user} pendingOrders={pendingOrders} logout={doLogout} brand={{ name: site.name, logoUrl: site.logoUrl }}>{children}</AdminShell>;
}
