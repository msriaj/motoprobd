import "./admin.css";
import type { Metadata } from "next";

/** Staff pages never belong in search results (robots.txt also blocks /admin). */
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Every /admin page (panel, print pages, login) gets the dashboard styles; the storefront never loads them. */
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return children;
}
