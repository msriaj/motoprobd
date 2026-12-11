import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, logout } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";

async function doLogout() {
  "use server";
  await logout();
  redirect("/admin/login");
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const pendingOrders = await db.order.count({ where: { status: "PENDING" } });
  return <AdminShell user={user} pendingOrders={pendingOrders} logout={doLogout}>{children}</AdminShell>;
}
