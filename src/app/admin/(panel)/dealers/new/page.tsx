import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { createDealerAction, starterTiersAction } from "../actions";
import { DealerFields } from "../DealerFields";

export const metadata = { title: "Add dealer" };

export default async function NewDealer({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const tiers = await db.dealerTier.findMany({ orderBy: { discountPct: "asc" } });
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add dealer" crumbs={[{ label: "Dealers", href: "/admin/dealers" }]} />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      {!tiers.length ? (
        <form action={starterTiersAction} className="card space-y-3 text-sm">
          <p>Dealers need a price tier first. Add the usual three: <b>Garage 20%</b>, <b>Dealer 30%</b>, <b>Big dealer 40%</b> off profit? Change them any time under <Link className="underline" href="/admin/dealers/tiers">Price tiers</Link>.</p>
          <button className="btn">Add starter tiers</button>
        </form>
      ) : (
        <form action={createDealerAction} className="card space-y-4">
          <DealerFields tiers={tiers} />
          <p className="text-xs text-zinc-500">If a retail customer already has this phone number, they become this dealer and keep their past invoices.</p>
          <button className="btn w-full">Add dealer</button>
        </form>
      )}
    </div>
  );
}
