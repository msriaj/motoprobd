import "./admin.css";

/** Every /admin page (panel, print pages, login) gets the dashboard styles; the storefront never loads them. */
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return children;
}
