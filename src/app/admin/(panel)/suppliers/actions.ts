"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { paySupplier } from "@/lib/services/purchases";

const supplierSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  phone: z.string().trim().default(""),
  address: z.string().trim().default(""),
});

export async function saveSupplier(fd: FormData) {
  await requireUser(MANAGERS);
  const id = String(fd.get("id") ?? "");
  let err = "";
  try {
    const d = supplierSchema.parse(Object.fromEntries(fd));
    if (id) await db.supplier.update({ where: { id }, data: d }); else await db.supplier.create({ data: d });
  } catch (e) { err = errMsg(e); }
  const path = id ? `/admin/suppliers/${id}` : "/admin/suppliers";
  if (err) back(path, { err });
  back(path, { ok: "Supplier saved" });
}

export async function recordSupplierPayment(supplierId: string, fd: FormData) {
  await requireUser(MANAGERS);
  let err = "";
  try {
    const user = await requireUser(MANAGERS);
    await paySupplier({ supplierId, amount: Number(fd.get("amount")), accountId: String(fd.get("accountId") ?? ""), note: String(fd.get("note") ?? "") }, user.id);
  } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/suppliers/${supplierId}`, { err });
  back(`/admin/suppliers/${supplierId}`, { ok: "Payment recorded" });
}
