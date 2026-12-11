"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";

export function PrintButton({ auto }: { auto?: boolean }) {
  useEffect(() => { if (auto) setTimeout(() => window.print(), 300); }, [auto]);
  return <button type="button" className="btn" onClick={() => window.print()}><Printer size={16} /> Print invoice</button>;
}
