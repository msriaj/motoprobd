import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { taka, dt, dateOnly, toNum, parseDhakaDate } from "@/lib/format";
import { getSite } from "@/lib/cms";
import { SITE } from "@/lib/site";
import { type SP, one } from "@/lib/flash";
import { PrintToolbar } from "@/components/PrintToolbar";
import { dealerStatement } from "@/lib/services/dealers";

export const metadata = { title: "Dealer statement" };
const DAY = 86400_000;

/** A4 account statement to hand or send to a dealer. */
export default async function Statement({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const exists = await db.customer.findUnique({ where: { id }, select: { isDealer: true } });
  if (!exists?.isDealer) notFound();
  const fromStr = one(sp.from), toStr = one(sp.to);
  const from = fromStr ? parseDhakaDate(fromStr, new Date(0)) : undefined;
  const to = toStr ? new Date(parseDhakaDate(toStr, new Date()).getTime() + DAY) : undefined;
  const [st, site] = await Promise.all([dealerStatement(id, from, to), getSite()]);
  const c = st.customer;
  const bought = st.rows.reduce((s, r) => s + r.debit, 0), paid = st.rows.reduce((s, r) => s + r.credit, 0);
  return (
    <>
      <style>{`@page { size: A4; margin: 12mm; }`}</style>
      <PrintToolbar label="Print statement" back={{ href: `/admin/dealers/${id}`, label: "Dealer" }} />
      <div className="mx-auto w-[210mm] max-w-full bg-white p-10 text-sm text-black shadow print:w-auto print:p-0 print:shadow-none">
        <div className="flex items-start justify-between border-b pb-4">
          <div>
            {site.logoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={site.logoUrl} alt={site.name} className="mb-1 h-10 w-auto max-w-[200px] object-contain" />
              : <div className="text-2xl font-black">{site.name}</div>}
            <div className="text-xs text-zinc-600">{site.address}{site.phone ? ` · ${site.phone}` : ""} · {SITE.domain}</div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold">Account statement</div>
            <div className="text-xs">{fromStr || toStr ? `${fromStr ? dateOnly(from!) : "Start"} – ${toStr ? dateOnly(new Date(to!.getTime() - DAY)) : "today"}` : "All transactions"}</div>
            <div className="text-xs text-zinc-500">Printed {dt(new Date())}</div>
          </div>
        </div>
        <div className="my-4 flex justify-between">
          <div><div className="font-semibold">{c.shopName || c.name}</div>{c.shopName && <div>{c.name}</div>}<div>{c.phone}</div>{c.address && <div className="text-xs">{c.address}</div>}</div>
          <div className="text-right text-xs">{c.tier && <div>Price tier: {c.tier.name}</div>}<div>Credit limit: {toNum(c.creditLimit) ? taka(c.creditLimit) : "None"}</div></div>
        </div>
        <table className="w-full text-xs">
          <thead><tr className="border-y"><th className="py-1.5 text-left">Date</th><th className="text-left">Ref</th><th className="text-left">Details</th><th className="text-right">Bought</th><th className="text-right">Paid / returned</th><th className="text-right">Balance</th></tr></thead>
          <tbody>
            {from && <tr className="border-b border-zinc-100"><td className="py-1" colSpan={5}>Balance brought forward</td><td className="text-right">{taka(st.opening)}</td></tr>}
            {st.rows.map((r, i) => (
              <tr key={i} className="border-b border-zinc-100"><td className="whitespace-nowrap py-1">{dateOnly(r.date)}</td><td>{r.ref}</td><td>{r.detail}</td>
                <td className="text-right">{r.debit ? taka(r.debit) : ""}</td><td className="text-right">{r.credit ? taka(r.credit) : ""}</td><td className="text-right">{taka(r.balance)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr className="border-t font-semibold"><td className="py-1.5" colSpan={3}>Totals</td><td className="text-right">{taka(bought)}</td><td className="text-right">{taka(paid)}</td><td></td></tr></tfoot>
        </table>
        <div className="ml-auto mt-4 w-64 border-t-2 border-black pt-2 text-right text-base font-bold">{st.closing < 0 ? "Advance with us" : "Amount due"}: {taka(Math.abs(st.closing))}</div>
        <p className="mt-10 text-center text-xs text-zinc-500">Please check this statement and tell us within 7 days if anything is wrong. Thank you for your business.</p>
      </div>
    </>
  );
}
