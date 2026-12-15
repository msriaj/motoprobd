"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, Headset, Search, ShoppingBag, UserRound } from "lucide-react";
import { useCart } from "./cart";
import { Icon } from "./icons";
import { Logo } from "./Logo";
import { SearchPanel } from "./SearchPanel";
import { catHref } from "@/lib/links";

/** Categories shown directly in the desktop nav row; the rest go under "More parts". */
const MAIN = ["helmets", "engine-parts", "body-lights", "electrical", "brake-system", "wheels-suspension"];

type HeaderSite = { name: string; logoUrl: string; announcement: { on: boolean; text: string; href: string } };

export function Header({ categories, site, pages }: { categories: { name: string; slug: string }[]; site: HeaderSite; pages: { slug: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const { count, openDrawer } = useCart();
  const main = MAIN.map((m) => categories.find((c) => c.slug === m)).filter((c): c is { name: string; slug: string } => !!c);
  const more = categories.filter((c) => !MAIN.includes(c.slug));
  const cartBtn = (
    <button type="button" aria-label="Cart" className="relative p-2" onClick={openDrawer}>
      <ShoppingBag size={20} strokeWidth={1.6} />
      {count > 0 && <span className="absolute right-0 top-0 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-[18px] text-white">{count}</span>}
    </button>
  );
  const path = usePathname();
  useEffect(() => { setOpen(false); setSearch(false); }, [path]);
  const closeSearch = useCallback(() => setSearch(false), []);

  const ann = site.announcement.on && site.announcement.text ? site.announcement : null;
  return (
    <>
      {ann && (
        <div className="bg-zinc-900 px-4 py-2 text-center text-[13px] text-white">
          {ann.href ? <Link href={ann.href} className="hover:underline">{ann.text}</Link> : ann.text}
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
        {/* Mobile / tablet: menu + search | logo | cart */}
        <div className="relative mx-auto flex h-14 max-w-7xl items-center px-3 md:h-16 lg:hidden">
          <div className="flex items-center gap-1">
            <button aria-label="Menu" className="p-2" onClick={() => setOpen(true)}><Icon name="menu" /></button>
            <button aria-label="Search" className="p-2" onClick={() => setSearch((s) => !s)}><Search size={20} strokeWidth={1.6} /></button>
          </div>
          <Link href="/" className="absolute left-1/2 -translate-x-1/2 text-2xl font-black tracking-tight md:text-[28px]" aria-label={`${site.name} home`}>
            <Logo name={site.name} logoUrl={site.logoUrl} />
          </Link>
          <div className="ml-auto flex items-center gap-1 text-sm">
            {cartBtn}
            <Link href="/track" className="hidden items-center gap-1 p-2 sm:flex"><UserRound size={20} strokeWidth={1.6} /> Track order</Link>
          </div>
        </div>

        {/* Desktop row 1: section links | logo | utilities (GP shop layout) */}
        <div className="relative mx-auto hidden h-14 max-w-7xl items-center px-6 lg:flex">
          <nav className="flex items-center gap-7 text-[13px] text-zinc-500">
            <Link href="/shop" className={path === "/shop" || path === "/" ? "border-b border-zinc-900 pb-0.5 text-zinc-900" : "hover:text-zinc-900"}>Parts</Link>
            <Link href="/bike" className={path.startsWith("/bike") ? "border-b border-zinc-900 pb-0.5 text-zinc-900" : "hover:text-zinc-900"}>Bikes</Link>
            <Link href="/brands" className={path === "/brands" ? "border-b border-zinc-900 pb-0.5 text-zinc-900" : "hover:text-zinc-900"}>Brands</Link>
          </nav>
          <Link href="/" className="absolute left-1/2 -translate-x-1/2 text-[28px] font-black tracking-tight" aria-label={`${site.name} home`}>
            <Logo name={site.name} logoUrl={site.logoUrl} />
          </Link>
          <div className="ml-auto flex items-center gap-3 text-[13px] text-zinc-800">
            <Link href="/track" className="hover:underline">Track Order</Link>
            <button aria-label="Search" className="p-2" onClick={() => setSearch((s) => !s)}><Search size={19} strokeWidth={1.6} /></button>
            {cartBtn}
            <Link href="#contact" className="flex items-center gap-1.5 p-2 hover:underline"><Headset size={19} strokeWidth={1.6} /> Support</Link>
          </div>
        </div>

        {/* Desktop row 2: category nav */}
        <nav className="hidden border-t border-zinc-200 lg:block">
          <div className="mx-auto flex h-12 max-w-7xl items-center justify-center gap-10 px-6 text-[15px] text-zinc-800">
            {main.map((c) => (
              <Link key={c.slug} href={catHref(c.slug)} className="flex h-full items-center border-b-2 border-transparent hover:border-zinc-300">{c.name}</Link>
            ))}
            {more.length > 0 && (
              <div className="group relative flex h-full items-center">
                <button type="button" className="flex items-center gap-1">More parts <ChevronDown size={16} /></button>
                <div className="invisible absolute left-1/2 top-full z-50 w-56 -translate-x-1/2 border border-zinc-200 bg-white py-2 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  {more.map((c) => (
                    <Link key={c.slug} href={catHref(c.slug)} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-zinc-50"><Icon name={c.slug} className="h-5 w-5 text-zinc-500" />{c.name}</Link>
                  ))}
                  <Link href="/shop" className="mt-1 block border-t border-zinc-100 px-4 pt-2 text-sm text-[#0078cf] hover:underline">All parts</Link>
                </div>
              </div>
            )}
          </div>
        </nav>
        {search && <SearchPanel categories={categories} onClose={closeSearch} />}
      </header>
      {/* Dims the page under the open search panel; click to close. Sits below the sticky header (z-40). */}
      {search && <div className="fixed inset-0 z-30 bg-black/30" onClick={closeSearch} aria-hidden />}

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <nav className="relative flex h-full w-80 max-w-[85vw] flex-col overflow-y-auto bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4">
              <span className="text-xl font-black"><Logo name={site.name} logoUrl={site.logoUrl} /></span>
              <button aria-label="Close menu" className="p-2" onClick={() => setOpen(false)}><Icon name="close" /></button>
            </div>
            <Link href="/" className="drawer-link">Home</Link>
            <Link href="/shop" className="drawer-link">All parts</Link>
            <Link href="/bike" className="drawer-link">Shop by bike</Link>
            <Link href="/brands" className="drawer-link">Brands</Link>
            <div className="px-4 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-zinc-400">Categories</div>
            {categories.map((c) => (
              <Link key={c.slug} href={catHref(c.slug)} className="drawer-link flex items-center gap-3"><Icon name={c.slug} className="h-5 w-5 text-zinc-500" />{c.name}</Link>
            ))}
            <div className="px-4 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-zinc-400">Help</div>
            <Link href="/track" className="drawer-link">Track your order</Link>
            <Link href="#contact" className="drawer-link">Contact us</Link>
            {pages.map((p) => <Link key={p.slug} href={`/${p.slug}`} className="drawer-link">{p.title}</Link>)}
          </nav>
        </div>
      )}
    </>
  );
}
