import Link from "next/link";

const TABS = [
  { href: "/admin/website", label: "Logo & shop info" },
  { href: "/admin/website/banners", label: "Home banners" },
  { href: "/admin/website/home", label: "Home sections" },
  { href: "/admin/website/pages", label: "Pages" },
  { href: "/admin/website/seo", label: "SEO" },
];

export function WebsiteTabs({ active }: { active: string }) {
  return (
    <div className="mb-5 flex flex-wrap gap-1.5 text-sm">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={`rounded-lg px-3.5 py-1.5 ${active === t.href ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}>{t.label}</Link>
      ))}
      <a href="/" target="_blank" className="ml-auto rounded-lg px-3.5 py-1.5 text-zinc-600 hover:bg-zinc-100">View website ↗</a>
    </div>
  );
}
