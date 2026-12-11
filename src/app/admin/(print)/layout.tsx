import { requireUser } from "@/lib/auth";

/** Bare layout for printable documents (no sidebar). On screen the paper sits on a grey desk; in print only the paper shows. */
export default async function PrintLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <div className="min-h-screen bg-zinc-200 py-6 print:bg-white print:py-0">{children}</div>;
}
