import { redirect } from "next/navigation";
import { LogIn, TriangleAlert } from "lucide-react";
import { getSession, login } from "@/lib/auth";
import { type SP, one } from "@/lib/flash";

async function doLogin(fd: FormData) {
  "use server";
  const ok = await login(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  redirect(ok ? "/admin" : "/admin/login?err=1");
}

export const metadata = { title: "Staff login" };

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  if (await getSession()) redirect("/admin");
  const err = one((await searchParams).err);
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f6f8] p-4">
      <form action={doLogin} className="w-full max-w-sm space-y-5 rounded-xl border border-zinc-200 bg-white p-8">
        <div className="text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-lg font-black text-white">M</span>
          <h1 className="mt-3 text-xl font-semibold tracking-tight"><span className="text-red-600">Moto</span>Pro ERP</h1>
          <p className="text-sm text-zinc-500">Sign in to manage the showroom</p>
        </div>
        {err && <p className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"><TriangleAlert size={16} /> Wrong email or password.</p>}
        <div><label className="label">Email</label><input className="input" name="email" type="email" required autoFocus /></div>
        <div><label className="label">Password</label><input className="input" name="password" type="password" required /></div>
        <button className="btn w-full py-2.5"><LogIn size={16} /> Sign in</button>
      </form>
    </main>
  );
}
