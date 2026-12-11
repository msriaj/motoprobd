import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { ProductForm } from "../ProductForm";
import { createProduct } from "../actions";

export default async function NewProduct({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const cats = await db.category.findMany({ orderBy: { name: "asc" } });
  return (<><PageHeader title="Add product" /><Flash err={one(sp.err)} /><ProductForm action={createProduct} categories={cats} brands={(await db.brand.findMany({ orderBy: { name: "asc" }, select: { name: true } })).map((b) => b.name)} /></>);
}
