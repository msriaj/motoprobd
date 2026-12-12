import Link from "next/link";
import { ChevronLeft, ChevronRight, CircleCheck, TriangleAlert, Inbox, type LucideIcon } from "lucide-react";

export function PageHeader({ title, sub, actions, crumbs }: { title: string; sub?: string; actions?: React.ReactNode; crumbs?: { label: string; href?: string }[] }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <nav className="mb-1 flex items-center gap-1.5 text-xs text-zinc-500">
          <Link href="/admin" className="hover:text-zinc-900">MotoPro</Link>
          {(crumbs ?? []).map((c, i) => (
            <span key={i} className="flex items-center gap-1.5"><ChevronRight size={12} />{c.href ? <Link href={c.href} className="hover:text-zinc-900">{c.label}</Link> : c.label}</span>
          ))}
          <ChevronRight size={12} /><span className="text-zinc-700">{title}</span>
        </nav>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-zinc-500">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone, icon: Icon, children, foot }: {
  label: string; value: string; hint?: string; tone?: "good" | "bad" | "warn"; icon?: LucideIcon; children?: React.ReactNode; foot?: React.ReactNode;
}) {
  const c = tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : tone === "warn" ? "text-amber-600" : "text-zinc-900";
  return (
    <div className="flex flex-col rounded-xl border border-zinc-200 bg-white">
      <div className="flex-1 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-600">{label}</div>
          {Icon && <Icon size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400" />}
        </div>
        <div className={`mt-3 text-2xl font-semibold tracking-tight ${c}`}>{value}</div>
        {hint && <div className="mt-1 text-xs text-zinc-500">{hint}</div>}
        {children && <div className="mt-4">{children}</div>}
      </div>
      {foot && <div className="card-foot">{foot}</div>}
    </div>
  );
}

const DOT: Record<string, string> = {
  PENDING: "bg-amber-500", CONFIRMED: "bg-sky-500", SHIPPED: "bg-indigo-500", DELIVERED: "bg-emerald-500", CANCELLED: "bg-zinc-400", RETURNED: "bg-rose-500",
  PAID: "bg-emerald-500", UNPAID: "bg-amber-500", FAILED: "bg-red-500", REFUNDED: "bg-zinc-400",
  ORDERED: "bg-amber-500", RECEIVED: "bg-emerald-500",
  POS: "bg-zinc-900", ONLINE: "bg-red-500",
  ADMIN: "bg-zinc-900", MANAGER: "bg-sky-500", CASHIER: "bg-zinc-400",
  OPENING: "bg-zinc-400", PURCHASE: "bg-emerald-500", SALE: "bg-zinc-900", ONLINE_ORDER: "bg-red-500", ADJUSTMENT: "bg-amber-500", RETURN: "bg-sky-500",
};
const LABEL: Record<string, string> = { POS: "Showroom", ONLINE_ORDER: "Online order", SSLCOMMERZ: "SSLCommerz" };
const nice = (v: string) => LABEL[v] ?? v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, " ");

/** Status shown as a coloured dot + label (reference theme style). */
export function Badge({ v }: { v: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-zinc-700">
      <span className={`h-2 w-2 rounded-full ${DOT[v] ?? "bg-zinc-400"}`} />{nice(v)}
    </span>
  );
}

export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (!ok && !err) return null;
  return (
    <div className={`mb-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${err ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
      {err ? <TriangleAlert size={16} /> : <CircleCheck size={16} />}{err ?? ok}
    </div>
  );
}

export function Empty({ children, icon: Icon = Inbox }: { children: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
      <Icon size={28} strokeWidth={1.5} className="text-zinc-400" />{children}
    </div>
  );
}

export function Pager({ page, pages, base, total, per }: { page: number; pages: number; base: string; total?: number; per?: number }) {
  if (pages <= 1 && total === undefined) return null;
  const sep = base.includes("?") ? "&" : "?";
  const href = (p: number) => `${base}${sep}page=${p}`;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const box = "flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-sm";
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-500">
      {total !== undefined && per ? <span>Showing <b className="text-zinc-900">{total ? (page - 1) * per + 1 : 0}</b> to <b className="text-zinc-900">{Math.min(page * per, total)}</b> of <b className="text-zinc-900">{total}</b></span> : <span />}
      {pages > 1 && (
        <div className="flex items-center gap-1.5">
          {page > 1 ? <Link className={`${box} border-zinc-200 bg-white hover:bg-zinc-50`} href={href(page - 1)} aria-label="Previous"><ChevronLeft size={14} /></Link> : <span className={`${box} border-zinc-200 text-zinc-300`}><ChevronLeft size={14} /></span>}
          {nums.map((n, i) => (
            <span key={n} className="flex items-center gap-1.5">
              {i > 0 && n - nums[i - 1] > 1 && <span className="px-1">…</span>}
              <Link href={href(n)} className={`${box} ${n === page ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"}`}>{n}</Link>
            </span>
          ))}
          {page < pages ? <Link className={`${box} border-zinc-200 bg-white hover:bg-zinc-50`} href={href(page + 1)} aria-label="Next"><ChevronRight size={14} /></Link> : <span className={`${box} border-zinc-200 text-zinc-300`}><ChevronRight size={14} /></span>}
        </div>
      )}
    </div>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const i = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const hues = ["bg-zinc-900", "bg-zinc-700", "bg-slate-600", "bg-stone-600", "bg-neutral-500"];
  const h = hues[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % hues.length];
  return <span style={{ width: size, height: size }} className={`flex shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${h}`}>{i || "?"}</span>;
}
