import { z } from "zod";
import { Trash2, Plus } from "lucide-react";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { taka, dateOnly, dhakaMonthStart, parseDhakaDate, toInputDate } from "@/lib/format";
import { PageHeader, Flash, Empty } from "@/components/ui";
import { type SP, one, back, errMsg } from "@/lib/flash";
import { createExpense, deleteExpense as removeExpense, EXPENSE_CATEGORIES } from "@/lib/services/expenses";
import { ensureChart } from "@/lib/services/ledger";


async function addExpense(fd: FormData) {
  "use server";
  const user = await requireUser(MANAGERS);
  let err = "";
  try {
    const d = z.object({ category: z.string().min(1), amount: z.coerce.number().positive("Amount must be more than 0"), note: z.string().default(""), date: z.string(), paidFromId: z.string().min(1, "Choose where it was paid from") }).parse(Object.fromEntries(fd));
    await db.$transaction((tx) => createExpense(tx, { category: d.category, amount: d.amount, note: d.note, date: parseDhakaDate(d.date, new Date()), paidFromId: d.paidFromId, userId: user.id }));
  } catch (e) { err = errMsg(e); }
  if (err) back("/admin/expenses", { err });
  revalidatePath("/admin/expenses");
  back("/admin/expenses", { ok: "Expense added" });
}

async function deleteExpense(id: string) {
  "use server";
  await requireUser(["ADMIN"]);
  await db.$transaction((tx) => removeExpense(tx, id));
  back("/admin/expenses", { ok: "Expense deleted" });
}

export default async function Expenses({ searchParams }: { searchParams: SP }) {
  const user = await requireUser(MANAGERS);
  const sp = await searchParams;
  const from = parseDhakaDate(one(sp.from), dhakaMonthStart());
  await ensureChart();
  const [list, money] = await Promise.all([
    db.expense.findMany({ where: { date: { gte: from } }, orderBy: { date: "desc" }, include: { user: true, paidFrom: true } }),
    db.account.findMany({ where: { isMoney: true, active: true, system: { notIn: ["COD_REC", "SSL_CLEAR"] } }, orderBy: { code: "asc" } }),
  ]);
  const total = list.reduce((s, e) => s + Number(e.amount), 0);
  return (
    <>
      <PageHeader title="Expenses" sub={`Since ${dateOnly(from)}: ${taka(total)}`} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <form action={addExpense} className="card mb-4 grid gap-2 md:grid-cols-6">
        <input className="input" type="date" name="date" defaultValue={toInputDate(new Date())} required />
        <select className="input" name="category" aria-label="Category">{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="input" name="paidFromId" aria-label="Paid from">{money.map((a) => <option key={a.id} value={a.id}>From: {a.name}</option>)}</select>
        <input className="input" name="amount" type="number" step="0.01" min="1" placeholder="Amount ৳" required />
        <input className="input" name="note" placeholder="Note" />
        <button className="btn"><Plus size={16} /> Add expense</button>
      </form>
      <form className="mb-3 flex items-end gap-2"><div><label className="label">Show from</label><input className="input" type="date" name="from" defaultValue={toInputDate(from)} /></div><button className="btn-dark">Show</button></form>
      {list.length ? (
        <div className="card overflow-x-auto p-0"><table className="tbl"><thead><tr><th>Date</th><th>Category</th><th>Paid from</th><th>Note</th><th>By</th><th className="text-right">Amount</th><th></th></tr></thead><tbody>
          {list.map((e) => (
            <tr key={e.id}><td>{dateOnly(e.date)}</td><td>{e.category}</td><td className="text-xs">{e.paidFrom?.name ?? "—"}</td><td className="text-xs">{e.note}</td><td className="text-xs">{e.user?.name ?? "—"}</td><td className="text-right font-semibold">{taka(e.amount)}</td>
              <td>{user.role === "ADMIN" && <form action={deleteExpense.bind(null, e.id)}><button className="rounded-md p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete expense"><Trash2 size={15} /></button></form>}</td></tr>
          ))}
        </tbody></table></div>
      ) : <Empty>No expenses in this period.</Empty>}
    </>
  );
}
