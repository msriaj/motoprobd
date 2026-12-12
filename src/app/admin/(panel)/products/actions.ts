"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { slugify } from "@/lib/format";
import { changeStock } from "@/lib/services/stock";
import { saveProductPhoto } from "@/lib/uploads";

const productSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  sku: z.string().trim().toUpperCase().default(""), // blank = made automatically
  barcode: z.string().trim().optional().transform((v) => v || null),
  categoryId: z.string().min(1, "Choose a category"),
  brand: z.string().trim().default(""),
  compatibleBikes: z.string().trim().default(""),
  description: z.string().trim().default(""),
  costPrice: z.coerce.number().min(0).default(0), // only used when creating; afterwards cost comes from purchases (keeps the books right)
  salePrice: z.coerce.number().positive("Sale price must be more than 0"),
  comparePrice: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().positive().nullable()),
  warrantyMonths: z.coerce.number().int().min(0).default(0),
  sizes: z.string().trim().default("").transform((v) => v.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean).join(", ")),
  reorderLevel: z.coerce.number().int().min(0),
  isActive: z.boolean(),
  featured: z.boolean(),
  metaTitle: z.string().trim().max(70, "Meta title: 70 characters at most").default(""),
  metaDescription: z.string().trim().max(170, "Meta description: 170 characters at most").default(""),
});

function parse(fd: FormData) {
  const o = Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string"));
  const d = productSchema.parse({ ...o, isActive: fd.get("isActive") === "on", featured: fd.get("featured") === "on" });
  if (d.comparePrice !== null && d.comparePrice <= d.salePrice) d.comparePrice = null; // an "old price" lower than the price makes no sense
  return d;
}

/** SKU from the category, e.g. Brake System → BRA-0007 (next free number). */
async function autoSku(categoryId: string) {
  const c = await db.category.findUniqueOrThrow({ where: { id: categoryId } });
  const prefix = c.slug.replace(/[^a-z]/g, "").slice(0, 3).toUpperCase() || "PRD";
  const n = await db.product.count({ where: { sku: { startsWith: `${prefix}-` } } });
  for (let i = n + 1; ; i++) {
    const sku = `${prefix}-${String(i).padStart(4, "0")}`;
    if (!(await db.product.findUnique({ where: { sku } }))) return sku;
  }
}

/** New photo uploaded → resized copies; "remove" ticked → no photo; otherwise keep the current one. */
async function photo(fd: FormData, sku: string, current: string | null) {
  if (fd.get("photo_remove") === "on") return null;
  return (await saveProductPhoto(fd.get("photo"), sku)) ?? current;
}

export async function createProduct(fd: FormData) {
  const user = await requireUser(MANAGERS);
  let id = "", err = "";
  try {
    const d = parse(fd);
    if (!d.sku) d.sku = await autoSku(d.categoryId);
    const opening = Math.max(0, Math.floor(Number(fd.get("openingStock") || 0)));
    const imageUrl = await photo(fd, d.sku, null);
    const p = await db.$transaction(async (tx) => {
      const p = await tx.product.create({ data: { ...d, imageUrl, slug: `${slugify(`${d.brand} ${d.name}`)}-${d.sku.toLowerCase()}` } });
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
  try {
    const d = parse(fd);
    const cur = await db.product.findUniqueOrThrow({ where: { id } });
    if (!d.sku) d.sku = cur.sku;
    const { costPrice: _ignored, ...rest } = d; // cost is changed by Purchases / stock adjustments, not by editing
    void _ignored;
    await db.product.update({ where: { id }, data: { ...rest, imageUrl: await photo(fd, d.sku, cur.imageUrl) } });
  }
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
