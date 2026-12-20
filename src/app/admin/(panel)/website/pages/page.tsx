import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser, MANAGERS } from "@/lib/auth";
import { db } from "@/lib/db";
import { ensureCmsDefaults } from "@/lib/cms";
import { dateOnly } from "@/lib/format";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { WebsiteTabs } from "../tabs";

export default async function Pages({ searchParams }: { searchParams: SP }) {
  await requireUser(MANAGERS);
  await ensureCmsDefaults();
  const sp = await searchParams;
  const list = await db.page.findMany({ orderBy: [{ sortOrder: "asc" }, { title: "asc" }] });
  return (
    <>
      <PageHeader title="Pages" sub="About, policies, guides and other information pages" crumbs={[{ label: "Website", href: "/admin/website" }]}
        actions={<Link href="/admin/website/pages/new" className="btn-dark"><Plus size={16} /> New page</Link>} />
      <WebsiteTabs active="/admin/website/pages" />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="card overflow-x-auto p-0">
        <table className="tbl tbl-stack">
          <thead><tr><th>Title</th><th>Address</th><th>Status</th><th>Footer</th><th>SEO</th><th>Updated</th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className="rowlink">
                <td><Link href={`/admin/website/pages/${p.id}`} className="rowlink-main font-medium hover:underline">{p.title}</Link></td>
                <td className="text-xs text-zinc-500">/{p.isGuide ? "guides/" : ""}{p.slug}</td>
                <td>{p.published ? <span className="text-emerald-700">Published</span> : <span className="text-amber-700">Draft</span>}</td>
                <td className="text-xs" data-l="Footer">{p.showInFooter ? "Yes" : "—"}</td>
                <td className="text-xs" data-l="SEO">{p.metaDescription ? "Done" : <span className="text-amber-700">Missing description</span>}</td>
                <td className="text-xs text-zinc-500">{dateOnly(p.updatedAt)}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="text-zinc-500">No pages yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-zinc-500">Starter drafts were created for About, Returns, Delivery, Privacy and Terms. Read and edit them, then tick <b>Published</b>.</p>
    </>
  );
}
