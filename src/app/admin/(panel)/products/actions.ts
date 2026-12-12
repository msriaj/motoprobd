"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { slugify } from "@/lib/format";
import { changeStock } from "@/lib/services/stock";

const productSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  sku: z.string().trim().min(1, "SKU is required").toUpperCase(),
  barcode: z.string().trim().optional().transform((v) => v || null),
  categoryId: z.string().min(1, "Choose a category"),
  brand: z.string().trim().default(""),
  compatibleBikes: z.string().trim().default(""),
  description: z.string().trim().default(""),
  costPrice: z.coerce.number().min(0),
  salePrice: z.coerce.number().positive("Sale price must be more than 0"),
  comparePrice: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().positive().nullable()),
  warrantyMonths: z.coerce.number().int().min(0).default(0),
  sizes: z.string().trim().default("").transform((v) => v.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean).join(", ")),
  reorderLevel: z.coerce.number().int().min(0),
  imageUrl: z.string().trim().refine((v) => /^\/products\/[\w.-]+$/.test(v) || /^https:\/\/[^/]/.test(v), "Image must be a /products/… path or an https:// link").optional().or(z.literal("")).transform((v) => v || null),
  isActive: z.boolean(),
  featured: z.boolean(),
});

function parse(fd: FormData) {
  const o = Object.fromEntries(fd);
  return productSchema.parse({ ...o, isActive: fd.get("isActive") === "on", featured: fd.get("featured") === "on" });
}

export async function createProduct(fd: FormData) {
  const user = await requireUser(MANAGERS);
  let id = "", err = "";
  try {
    const d = parse(fd);
    const opening = Math.max(0, Math.floor(Number(fd.get("openingStock") || 0)));
    const p = await db.$transaction(async (tx) => {
      const p = await tx.product.create({ data: { ...d, slug: `${slugify(`${d.brand} ${d.name}`)}-${d.sku.toLowerCase()}` } });
      if (opening > 0) await changeStock(tx, { productId: p.id, change: opening, type: "OPENING", note: "Opening stock", userId: user.id });
      return p;
    });
    id = p.id;
  } catch (e) { err = errMsg(e).includes("Unique") ? "SKU or barcode already exists" : errMsg(e); }
  if (err) back("/admin/products/new", { err });
  revalidatePath("/admin/products");
  back(`/admin/products/${id}`, { ok: "Product created" });
}

export async function updateProduct(id: string, fd: FormData) {
  await requireUser(MANAGERS);
  let err = "";
  try { await db.product.update({ where: { id }, data: parse(fd) }); }
  catch (e) { err = errMsg(e).includes("Unique") ? "SKU or barcode already exists" : errMsg(e); }
  if (err) back(`/admin/products/${id}`, { err });
  revalidatePath("/admin/products"); revalidatePath("/shop");
  back(`/admin/products/${id}`, { ok: "Saved" });
}

export async function adjustStock(id: string, fd: FormData) {
  const user = await requireUser(MANAGERS);
  let err = "";
  try {
    const qty = Number(fd.get("qty"));
    const direction = String(fd.get("direction"));
    const dir = direction === "out" ? -1 : 1;
    const reason = String(fd.get("reason") || "Adjustment");
    const unitCost = fd.get("unitCost") ? Number(fd.get("unitCost")) : null;
    if (!Number.isInteger(qty) || qty <= 0) throw new Error("Enter a whole number above 0");
    if (unitCost !== null && !(unitCost >= 0)) throw new Error("Cost must be 0 or more");
    await db.$transaction(async (tx) => {
      // Stock already owned before using MotoPro: set its cost first (weighted average) so it's valued in the books.
      if (direction === "opening" && unitCost !== null) {
        const p = await tx.product.findUniqueOrThrow({ where: { id } });
        const old = Math.max(p.stock, 0);
        await tx.product.update({ where: { id }, data: { costPrice: Math.round(((old * Number(p.costPrice) + qty * unitCost) / (old + qty)) * 100) / 100 } });
      }
      await changeStock(tx, { productId: id, change: dir * qty, type: direction === "opening" ? "OPENING" : "ADJUSTMENT", note: reason, userId: user.id });
    });
  } catch (e) { err = errMsg(e); }
  if (err) back(`/admin/products/${id}`, { err });
  back(`/admin/products/${id}`, { ok: "Stock updated" });
}

export async function saveCategory(fd: FormData) {
  await requireUser(MANAGERS);
  const name = String(fd.get("name") ?? "").trim();
  const id = String(fd.get("id") ?? "");
  let err = "";
  try {
    if (name.length < 2) throw new Error("Name is required");
    if (id) await db.category.update({ where: { id }, data: { name } });
    else await db.category.create({ data: { name, slug: slugify(name) } });
  } catch (e) { err = errMsg(e).includes("Unique") ? "Category already exists" : errMsg(e); }
  if (err) back("/admin/categories", { err });
  back("/admin/categories", { ok: "Category saved" });
}
