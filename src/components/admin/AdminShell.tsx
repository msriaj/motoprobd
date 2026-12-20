"use client";
import Link from "next/link";
import { Logo } from "@/components/shop/Logo";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, ScanBarcode, ShoppingCart, Receipt, Package, FolderTree, Truck, Factory, Users, Wallet, Landmark, Globe, GalleryHorizontal, LayoutTemplate, FileText,
  ChartColumn, UserCog, Store, Bell, Menu, LogOut, Plus, Search, X, BadgeCheck, Mail, type LucideIcon,
} from "lucide-react";

type Role = "ADMIN" | "MANAGER" | "CASHIER";
type Item = { href: string; label: string; icon: LucideIcon; roles?: Role[]; badge?: "orders" };
const M: Role[] = ["ADMIN", "MANAGER"];

const SECTIONS: { title?: string; items: Item[] }[] = [
  { items: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/pos", label: "POS", icon: ScanBarcode },
    { href: "/admin/orders", label: "Online Orders", icon: ShoppingCart, badge: "orders" },
    { href: "/admin/sales", label: "Sales & Invoices", icon: Receipt },
  ] },
  { title: "Inventory", items: [
    { href: "/admin/products", label: "Products", icon: Package, roles: M },
    { href: "/admin/categories", label: "Categories", icon: FolderTree, roles: M },
    { href: "/admin/brands", label: "Brands", icon: BadgeCheck, roles: M },
    { href: "/admin/purchases", label: "Purchases", icon: Truck, roles: M },
    { href: "/admin/suppliers", label: "Suppliers", icon: Factory, roles: M },
  ] },
  { title: "Customers", items: [
    { href: "/admin/customers", label: "Customers", icon: Users },
    { href: "/admin/dealers", label: "Dealers (wholesale)", icon: Store },
  ] },
  { title: "Finance", items: [
    { href: "/admin/accounts", label: "Accounts", icon: Landmark, roles: M },
    { href: "/admin/expenses", label: "Expenses", icon: Wallet, roles: M },
    { href: "/admin/reports", label: "Reports", icon: ChartColumn, roles: M },
  ] },
  { title: "Website", items: [
    { href: "/admin/website", label: "Logo & shop info", icon: Globe, roles: M },
    { href: "/admin/website/banners", label: "Home banners", icon: GalleryHorizontal, roles: M },
    { href: "/admin/website/home", label: "Home sections", icon: LayoutTemplate, roles: M },
    { href: "/admin/website/pages", label: "Pages", icon: FileText, roles: M },
  ] },
  { title: "Settings", items: [{ href: "/admin/users", label: "Users & Roles", icon: UserCog, roles: ["ADMIN"] }, { href: "/admin/settings/email", label: "Email", icon: Mail, roles: ["ADMIN"] }] },
];

const ROLE_LABEL: Record<Role, string> = { ADMIN: "Administrator", MANAGER: "Showroom Manager", CASHIER: "Cashier" };
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export function AdminShell({ user, pendingOrders, logout, brand, children }: {
  user: { name: string; email: string; role: Role }; pendingOrders: number; logout: () => Promise<void>; brand: { name: string; logoUrl: string }; children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => { setOpen(false); setMenu(false); }, [path]);
  const isActive = (href: string) => (href === "/admin" || href === "/admin/website" ? path === href : path === href || path.startsWith(href + "/"));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Link href="/admin" className="flex min-w-0 items-center gap-2 text-lg font-bold tracking-tight text-zinc-900" aria-label={`${brand.name} admin home`}>
          {!brand.logoUrl && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-sm font-black text-white">{brand.name.charAt(0).toUpperCase()}</span>}
          <Logo name={brand.name} logoUrl={brand.logoUrl} className="truncate" />
        </Link>
        <button className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X size={18} /></button>
      </div>
      <div className="mx-3 mb-3 flex items-center gap-3 rounded-xl border border-dashed border-zinc-300 p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white">{initials(user.name)}</span>
        <div className="min-w-0"><div className="truncate text-sm font-semibold text-zinc-900">{user.name}</div><div className="truncate text-xs text-zinc-500">{ROLE_LABEL[user.role]}</div></div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {SECTIONS.map((s, i) => {
          const items = s.items.filter((it) => !it.roles || it.roles.includes(user.role));
          if (!items.length) return null;
          return (
            <div key={i} className="mb-2">
              {s.title && <div className="px-3 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{s.title}</div>}
              {items.map((it) => {
                const active = isActive(it.href);
                const Icon = it.icon;
                return (
                  <Link key={it.href} href={it.href}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${active ? "bg-zinc-100 font-semibold text-zinc-900" : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"}`}>
                    <Icon size={18} strokeWidth={active ? 2 : 1.75} className={active ? "text-zinc-900" : "text-zinc-500 group-hover:text-zinc-900"} />
                    <span className="flex-1">{it.label}</span>
                    {it.badge === "orders" && pendingOrders > 0 && <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 text-[10px] font-bold text-white">{pendingOrders}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="border-t border-zinc-100 p-3">
        <Link href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"><Store size={18} strokeWidth={1.75} /> View online shop</Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f6f8]">
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-zinc-200 bg-white lg:block">{sidebar}</aside>
      {open && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-zinc-900/30" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-64 bg-white shadow-xl">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-zinc-200 bg-white px-4 md:px-6">
          <button className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <Link href="/admin" className="text-lg font-bold tracking-tight lg:hidden" aria-label={`${brand.name} admin home`}><Logo name={brand.name} logoUrl={brand.logoUrl} /></Link>
          {user.role !== "CASHIER" && <form action="/admin/products" className="relative hidden max-w-sm flex-1 md:block">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input name="q" className="input bg-zinc-50 pl-9" placeholder="Search parts, SKU, bike model…" />
          </form>}
          <div className="ml-auto flex items-center gap-1.5">
            <Link href="/admin/pos" className="btn hidden sm:inline-flex"><Plus size={16} /> New sale</Link>
            <Link href="/admin/orders?status=PENDING" aria-label="Pending orders" className="relative rounded-lg p-2 text-zinc-600 hover:bg-zinc-100">
              <Bell size={20} strokeWidth={1.75} />
              {pendingOrders > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white">{pendingOrders}</span>}
            </Link>
            <div className="relative">
              <button onClick={() => setMenu((m) => !m)} className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white" aria-label="Account menu">{initials(user.name)}</button>
              {menu && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg">
                  <div className="px-3 py-2"><div className="text-sm font-semibold">{user.name}</div><div className="truncate text-xs text-zinc-500">{user.email}</div></div>
                  <div className="my-1 border-t border-zinc-100" />
                  <form action={logout}><button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"><LogOut size={16} /> Log out</button></form>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
