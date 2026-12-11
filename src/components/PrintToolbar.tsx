"use client";
import Link from "next/link";
import { useEffect } from "react";
import { ArrowLeft, Printer } from "lucide-react";

/** Screen-only toolbar above a printable page. `auto` opens the print dialog on load (used right after a POS sale). */
export function PrintToolbar({ label, back, auto, links = [] }: { label: string; back: { href: string; label: string }; auto?: boolean; links?: { href: string; label: string }[] }) {
  useEffect(() => { if (auto) { const t = setTimeout(() => window.print(), 400); return () => clearTimeout(t); } }, [auto]);
  return (
    <div className="no-print mx-auto mb-5 flex max-w-3xl flex-wrap items-center gap-2 px-4">
      <Link href={back.href} className="btn-ghost bg-white"><ArrowLeft size={16} /> {back.label}</Link>
      <button type="button" className="btn-dark" onClick={() => window.print()}><Printer size={16} /> {label}</button>
      {links.map((l) => <Link key={l.href} href={l.href} className="btn-ghost bg-white">{l.label}</Link>)}
    </div>
  );
}
