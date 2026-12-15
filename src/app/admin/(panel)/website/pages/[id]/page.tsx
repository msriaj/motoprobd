import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { requireUser, MANAGERS } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSite } from "@/lib/cms";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one } from "@/lib/flash";
import { savePage, deletePage } from "../../actions";
import { ImageInput } from "../../ImageInput";
import { WebsiteTabs } from "../../tabs";

export default async function EditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser(MANAGERS);
  const { id } = await params;
  const sp = await searchParams;
  const p = id === "new" ? null : await db.page.findUnique({ where: { id } });
  if (id !== "new" && !p) notFound();
  const site = await getSite();
  const title = p?.metaTitle || (p ? `${p.title} | ${site.name}` : "");
  const desc = p?.metaDescription || "";
  return (
    <>
      <PageHeader title={p ? p.title : "New page"} crumbs={[{ label: "Website", href: "/admin/website" }, { label: "Pages", href: "/admin/website/pages" }]}
        actions={p && <>
          {p.published && <a href={p.isGuide ? `/guides/${p.slug}` : `/${p.slug}`} target="_blank" className="btn-ghost">View page ↗</a>}
          <form action={deletePage.bind(null, p.id)}><button className="btn-danger"><Trash2 size={15} /> Delete</button></form>
        </>} />
      <WebsiteTabs active="/admin/website/pages" />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <form action={savePage} className="grid gap-4 lg:grid-cols-3">
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className="card space-y-3 lg:col-span-2">
          <div><label className="label" htmlFor="title">Title</label><input id="title" className="input" name="title" defaultValue={p?.title} required maxLength={120} /></div>
          <div><label className="label" htmlFor="slug">Web address</label>
            <div className="flex items-center gap-1 text-sm text-zinc-500">motoprobd.com/{p?.isGuide ? "guides/" : ""}<input id="slug" className="input" name="slug" defaultValue={p?.slug} placeholder="made from the title" /></div></div>
          <div><label className="label" htmlFor="excerpt">Short summary <span className="font-normal text-zinc-400">(guides only: shown on the guides list)</span></label>
            <textarea id="excerpt" className="input" rows={2} name="excerpt" defaultValue={p?.excerpt} maxLength={240} /></div>
          <div>
            <label className="label" htmlFor="body">Content</label>
            <textarea id="body" className="input font-mono text-[13px]" rows={18} name="body" defaultValue={p?.body} />
            <p className="mt-1 text-xs text-zinc-500">Blank line = new paragraph · <code>## Heading</code> · <code>- list item</code> · <code>**bold**</code> · <code>[link text](/shop)</code></p>
          </div>
        </div>
        <div className="space-y-4">
          <div className="card space-y-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={p?.published ?? false} /> Published (visible on website)</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isGuide" defaultChecked={p?.isGuide ?? false} /> Guide (listed on /guides)</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="showInFooter" defaultChecked={p?.showInFooter ?? true} /> Link in footer</label>
            <div><label className="label" htmlFor="sortOrder">Footer order</label><input id="sortOrder" className="input" type="number" name="sortOrder" defaultValue={p?.sortOrder ?? 0} /></div>
            <button className="btn-dark w-full">Save page</button>
          </div>
          <div className="card space-y-3">
            <h2 className="font-semibold">SEO & sharing</h2>
            <div><label className="label" htmlFor="metaTitle">Meta title <span className="font-normal text-zinc-400">(blank = page title)</span></label><input id="metaTitle" className="input" name="metaTitle" defaultValue={p?.metaTitle} maxLength={70} /></div>
            <div><label className="label" htmlFor="metaDescription">Meta description <span className="font-normal text-zinc-400">(~150 chars)</span></label><textarea id="metaDescription" className="input" rows={3} name="metaDescription" defaultValue={p?.metaDescription} maxLength={170} /></div>
            <ImageInput name="ogImage" label="Share image" value={p?.ogImage} hint="1200×630 px. Blank = the site's share image." />
            {p && (
              <div className="rounded-md border border-zinc-200 p-3 text-xs">
                <div className="text-zinc-500">Google preview</div>
                <div className="mt-1 truncate text-[15px] text-[#1a0dab]">{title}</div>
                <div className="text-emerald-800">motoprobd.com/{p.isGuide ? "guides/" : ""}{p.slug}</div>
                <div className="line-clamp-2 text-zinc-600">{desc || "No description — Google will pick text from the page."}</div>
              </div>
            )}
          </div>
        </div>
      </form>
    </>
  );
}
