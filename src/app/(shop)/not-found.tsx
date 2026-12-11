import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { Icon } from "@/components/shop/icons";

export const metadata = { title: "Page not found", robots: { index: false } };

const QUICK = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/shop?cat=helmets", label: "Helmets", icon: "helmets" },
  { href: "/shop", label: "All parts", icon: "engine-parts" },
  { href: "/track", label: "Track order", icon: "user" },
];

export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2">
      <div>
        <h1 className="text-[28px] font-normal">Page Not Found</h1>
        <p className="mt-2 text-sm text-zinc-700">Please check if your spelling is correct and try again</p>
        <form action="/shop" className="relative mt-6 max-w-sm">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input name="q" className="h-10 w-full rounded-sm bg-[#f5f5f5] pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-zinc-200" placeholder="Search parts or bike model" />
        </form>
        <div className="mt-6 grid max-w-sm grid-cols-4 text-center text-sm">
          {QUICK.map((q) => (
            <Link key={q.href} href={q.href} className="flex flex-col items-center gap-1.5 py-2 hover:text-red-600"><Icon name={q.icon} className="h-5 w-5" />{q.label}</Link>
          ))}
        </div>
        <div className="mt-8 max-w-sm">
          <div className="mb-2">Need help ?</div>
          <Link href="/#visit" className="flex items-center justify-between border-y border-zinc-200 py-3 text-sm text-[#0078cf]">Visit our showroom<ChevronRight size={16} /></Link>
          <Link href="/track" className="flex items-center justify-between border-b border-zinc-200 py-3 text-sm text-[#0078cf]">Track your order<ChevronRight size={16} /></Link>
        </div>
      </div>
      <div className="hidden justify-center text-zinc-200 md:flex"><Icon name="bike" className="h-64 w-64" /></div>
    </div>
  );
}
