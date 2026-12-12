import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { ProductForm } from "../ProductForm";
import { getSite } from "@/lib/cms";
import { createProduct } from "../actions";

export default async function NewProduct({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const cats = await db.category.findMany({ orderBy: { name: "asc" } });
  return (<><PageHeader title="Add product" crumbs={[{ label: "Products", href: "/admin/products" }]} /><Flash err={one(sp.err)} /><ProductForm siteName={(await getSite()).name} action={createProduct} categories={cats.map((c) => ({ id: c.id, name: c.name }))} brands={(await db.brand.findMany({ orderBy: { name: "asc" }, select: { name: true } })).map((b) => b.name)} /></>);
}
