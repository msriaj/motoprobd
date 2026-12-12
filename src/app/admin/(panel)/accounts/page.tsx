import Link from "next/link";
import { Landmark, ArrowRightLeft, BookOpen, FileText, CircleCheck, TriangleAlert } from "lucide-react";
import { requireUser, MANAGERS } from "@/lib/auth";
import { db } from "@/lib/db";
import { taka, toInputDate, toNum } from "@/lib/format";
import { balances } from "@/lib/services/ledger";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { doTransfer, doOwner, doOpening, doAddAccount } from "./actions";

export default async function Accounts({ searchParams }: { searchParams: SP }) {
  const user = await requireUser(MANAGERS);
  const sp = await searchParams;
  const all = await balances();
  const money = all.filter((a) => a.isMoney);
  const sys = (k: string) => all.find((a) => a.system === k)?.balance ?? 0;
  const totalDr = all.reduce((s, a) => s + a.debit, 0), totalCr = all.reduce((s, a) => s + a.credit, 0);
  const [stock, dues] = await Promise.all([
    db.$queryRaw<{ v: unknown }[]>`SELECT COALESCE(SUM(stock * "costPrice"),0) AS v FROM "Product"`,
    db.supplier.aggregate({ _sum: { balanceDue: true } }),
  ]);
  const stockValue = toNum(stock[0]?.v as number), dueTotal = toNum(dues._sum.balanceDue ?? 0);
  const checks = [
    { label: "Debits equal credits", ok: Math.abs(totalDr - totalCr) < 0.01, detail: `${taka(totalDr)} / ${taka(totalCr)}` },
    { label: "Inventory in books matches stock × cost", ok: Math.abs(sys("INVENTORY") - stockValue) < 1, detail: `${taka(sys("INVENTORY"))} vs ${taka(stockValue)}` },
    { label: "Supplier payables match supplier dues", ok: Math.abs(sys("AP") - dueTotal) < 0.01, detail: `${taka(sys("AP"))} vs ${taka(dueTotal)}` },
  ];
  const pick = (name: string, label: string, list = money) => (
    <select className="input" name={name} aria-label={label} required>{list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
  );
  const payable = money.filter((a) => a.system !== "COD_REC" && a.system !== "SSL_CLEAR");
  return (
    <>
      <PageHeader title="Accounts" sub="Cash, bank and wallet balances — every sale, purchase, expense and return posts here automatically"
        actions={<>
          <Link href="/admin/accounts/statements" className="btn-dark"><FileText size={16} /> P&amp;L · Balance sheet</Link>
          <Link href="/admin/accounts/journal" className="btn-ghost"><BookOpen size={16} /> Journal</Link>
        </>} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {money.map((a) => (
          <Link key={a.id} href={`/admin/accounts/${a.id}`} className="card block hover:border-zinc-400">
            <div className="flex items-center gap-2 text-xs text-zinc-500"><Landmark size={14} />{a.name}</div>
            <div className={`mt-1 text-lg font-semibold ${a.balance < 0 ? "text-red-600" : "text-zinc-900"}`}>{taka(a.balance)}</div>
          </Link>
        ))}
        <div className="card bg-zinc-50">
          <div className="text-xs text-zinc-500">Total money</div>
          <div className="mt-1 text-lg font-semibold">{taka(money.reduce((s, a) => s + a.balance, 0))}</div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <form action={doTransfer} className="card space-y-2">
          <h2 className="flex items-center gap-2 font-semibold"><ArrowRightLeft size={16} /> Move money</h2>
          <p className="text-xs text-zinc-500">Courier paid out COD money, cash deposited to bank, bank to bKash… Any charge taken goes to <i>Bank &amp; payment fees</i>.</p>
          <div className="grid grid-cols-2 gap-2"><label className="text-xs text-zinc-500">From{pick("fromId", "From account")}</label><label className="text-xs text-zinc-500">To{pick("toId", "To account", payable)}</label></div>
          <div className="grid grid-cols-3 gap-2">
            <input className="input" name="amount" type="number" step="0.01" min="0.01" placeholder="Amount ৳" required />
            <input className="input" name="fee" type="number" step="0.01" min="0" placeholder="Fee ৳ (optional)" />
            <input className="input" name="date" type="date" defaultValue={toInputDate(new Date())} />
          </div>
          <input className="input" name="note" placeholder="Note (e.g. Pathao payout #123)" />
          <button className="btn-dark w-full">Record transfer</button>
        </form>

        <div className="card">
          <h2 className="mb-2 font-semibold">Books check</h2>
          <ul className="space-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.label} className="flex items-start gap-2">
                {c.ok ? <CircleCheck size={16} className="mt-0.5 text-emerald-600" /> : <TriangleAlert size={16} className="mt-0.5 text-amber-600" />}
                <span className="flex-1">{c.label}<span className="block text-xs text-zinc-500">{c.detail}</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">A stock mismatch usually means a product&apos;s cost was edited by hand. Use Purchases or the stock adjustment box instead.</p>
        </div>
      </div>

      {user.role === "ADMIN" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <form action={doOwner} className="card space-y-2">
            <h2 className="font-semibold">Owner money</h2>
            <p className="text-xs text-zinc-500">Money you put into the business, or take out for personal use. Not an expense.</p>
            <select className="input" name="kind" aria-label="Type"><option value="CAPITAL">Put money in (capital)</option><option value="DRAWINGS">Take money out (drawings)</option></select>
            {pick("accountId", "Account", payable)}
            <div className="grid grid-cols-2 gap-2"><input className="input" name="amount" type="number" step="0.01" min="0.01" placeholder="Amount ৳" required /><input className="input" name="date" type="date" defaultValue={toInputDate(new Date())} /></div>
            <input className="input" name="note" placeholder="Note" />
            <button className="btn-dark w-full">Save</button>
          </form>
          <form action={doOpening} className="card space-y-2">
            <h2 className="font-semibold">Opening balance</h2>
            <p className="text-xs text-zinc-500">Once, when you start: cash in the drawer, bank and bKash balances on day one.</p>
            {pick("accountId", "Account", payable)}
            <input className="input" name="amount" type="number" step="0.01" min="0.01" placeholder="Amount ৳" required />
            <button className="btn-dark w-full">Save</button>
          </form>
          <form action={doAddAccount} className="card space-y-2">
            <h2 className="font-semibold">Add bank or wallet</h2>
            <p className="text-xs text-zinc-500">For a second bank account, Rocket, petty cash box…</p>
            <input className="input" name="name" placeholder="e.g. City Bank 1234" required />
            <button className="btn-dark w-full">Add account</button>
          </form>
        </div>
      )}
    </>
  );
}
