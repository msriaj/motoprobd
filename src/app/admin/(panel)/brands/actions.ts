"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { revalidatePath } from "next/cache";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const schema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Brand name is required").max(60),
  logoUrl: z.string().trim().max(300).refine((v) => !v || /^\/brands\/[\w.-]+$/.test(v) || /^https:\/\/[^/]/.test(v), "Logo must be a /brands/… path or an https:// link").optional(),
  featured: z.string().optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).default(100),
});

export async function saveBrand(fd: FormData) {
  await requireUser(MANAGERS);
  let msg = "";
  try {
    const d = schema.parse(Object.fromEntries(fd));
    const data = { name: d.name, slug: slugify(d.name), logoUrl: d.logoUrl || null, featured: d.featured === "on", sortOrder: d.sortOrder };
    if (d.id) {
      const old = await db.brand.findUniqueOrThrow({ where: { id: d.id } });
      await db.$transaction([
        db.brand.update({ where: { id: d.id }, data }),
        // keep products pointing at the renamed brand
        ...(old.name !== d.name ? [db.product.updateMany({ where: { brand: { equals: old.name, mode: "insensitive" } }, data: { brand: d.name } })] : []),
      ]);
      msg = `Saved ${d.name}`;
    } else {
      await db.brand.create({ data });
      msg = `Added ${d.name}`;
    }
  } catch (e) {
    back("/admin/brands", { err: errMsg(e).includes("Unique") ? "A brand with that name already exists" : errMsg(e) });
  }
  revalidatePath("/brands");
  back("/admin/brands", { ok: msg });
}

export async function deleteBrand(fd: FormData) {
  await requireUser(MANAGERS);
  const id = String(fd.get("id"));
  const b = await db.brand.findUnique({ where: { id } });
  if (!b) back("/admin/brands", { err: "Brand not found" });
  const used = await db.product.count({ where: { brand: { equals: b!.name, mode: "insensitive" } } });
  if (used) back("/admin/brands", { err: `${b!.name} is used by ${used} product(s); change those first` });
  await db.brand.delete({ where: { id } });
  revalidatePath("/brands");
  back("/admin/brands", { ok: `Deleted ${b!.name}` });
}
