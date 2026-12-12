import { redirect } from "next/navigation";
import { LogIn, TriangleAlert } from "lucide-react";
import { getSession, login } from "@/lib/auth";
import { hit, clear, clientIp } from "@/lib/ratelimit";
import { type SP, one } from "@/lib/flash";
import { getSite } from "@/lib/cms";
import { Logo } from "@/components/shop/Logo";

async function doLogin(fd: FormData) {
  "use server";
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const ip = await clientIp();
  // 5 tries per email+IP and 20 per IP in 15 minutes, then wait.
  const a = hit(`login:${ip}:${email}`, 5, 15 * 60_000), b = hit(`login-ip:${ip}`, 20, 15 * 60_000);
  if (!a.ok || !b.ok) redirect(`/admin/login?err=locked&m=${Math.max(a.retryInMin, b.retryInMin)}`);
  const ok = await login(email, String(fd.get("password") ?? ""));
  if (ok) clear(`login:${ip}:${email}`);
  redirect(ok ? "/admin" : "/admin/login?err=1");
}

export const metadata = { title: "Staff login" };

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  if (await getSession()) redirect("/admin");
  const sp = await searchParams;
  const err = one(sp.err);
  const site = await getSite();
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f6f8] p-4">
      <form action={doLogin} className="w-full max-w-sm space-y-5 rounded-xl border border-zinc-200 bg-white p-8">
        <div className="text-center">
          {site.logoUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={site.logoUrl} alt={site.name} className="mx-auto h-12 w-auto max-w-[220px] object-contain" />
            : <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-lg font-black text-white">{site.name.charAt(0).toUpperCase()}</span>}
          <h1 className="mt-3 text-xl font-semibold tracking-tight">{site.logoUrl ? "Staff login" : <><Logo name={site.name} /> ERP</>}</h1>
          <p className="text-sm text-zinc-500">Sign in to manage the showroom</p>
        </div>
        {err && <p className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"><TriangleAlert size={16} /> {err === "locked" ? `Too many attempts. Try again in ${one(sp.m) || 15} minutes.` : "Wrong email or password."}</p>}
        <div><label className="label">Email</label><input className="input" name="email" type="email" required autoFocus /></div>
        <div><label className="label">Password</label><input className="input" name="password" type="password" required /></div>
        <button className="btn w-full py-2.5"><LogIn size={16} /> Sign in</button>
      </form>
    </main>
  );
}
