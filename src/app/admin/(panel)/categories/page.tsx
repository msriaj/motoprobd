import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { saveCategory } from "../products/actions";

export default async function Categories({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const cats = await db.category.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
  return (
    <>
      <PageHeader title="Categories" />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <form action={saveCategory} className="card mb-4 flex max-w-md gap-2"><input className="input" name="name" placeholder="New category name" required /><button className="btn">Add</button></form>
      <div className="card max-w-2xl p-0"><table className="tbl"><thead><tr><th>Name</th><th>Products</th><th>Rename</th></tr></thead><tbody>
        {cats.map((c) => (
          <tr key={c.id}><td className="font-medium">{c.name}</td><td>{c._count.products}</td>
            <td><form action={saveCategory} className="flex gap-2"><input type="hidden" name="id" value={c.id} /><input className="input py-1" name="name" defaultValue={c.name} /><button className="btn-ghost py-1">Save</button></form></td></tr>
        ))}
      </tbody></table></div>
    </>
  );
}
