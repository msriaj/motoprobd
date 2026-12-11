import { Plus } from "lucide-react";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dateOnly } from "@/lib/format";
import { PageHeader, Flash, Badge } from "@/components/ui";
import { type SP, one, back, errMsg } from "@/lib/flash";

async function addUser(fd: FormData) {
  "use server";
  await requireUser(["ADMIN"]);
  let err = "";
  try {
    const d = z.object({
      name: z.string().trim().min(2), email: z.string().trim().toLowerCase().email(),
      password: z.string().min(8, "Password must be at least 8 characters"), role: z.enum(["ADMIN", "MANAGER", "CASHIER"]),
    }).parse(Object.fromEntries(fd));
    await db.user.create({ data: { name: d.name, email: d.email, role: d.role, passwordHash: await bcrypt.hash(d.password, 10) } });
  } catch (e) { err = errMsg(e).includes("Unique") ? "Email already used" : errMsg(e); }
  if (err) back("/admin/users", { err });
  back("/admin/users", { ok: "User added" });
}

async function updateUser(id: string, fd: FormData) {
  "use server";
  const me = await requireUser(["ADMIN"]);
  let err = "";
  try {
    const role = z.enum(["ADMIN", "MANAGER", "CASHIER"]).parse(fd.get("role"));
    const active = fd.get("active") === "on";
    const pw = String(fd.get("password") ?? "");
    if (id === me.id && (role !== "ADMIN" || !active)) throw new Error("You can't remove your own admin access");
    if (pw && pw.length < 8) throw new Error("Password must be at least 8 characters");
    await db.user.update({ where: { id }, data: { role, active, ...(pw ? { passwordHash: await bcrypt.hash(pw, 10) } : {}) } });
  } catch (e) { err = errMsg(e); }
  if (err) back("/admin/users", { err });
  back("/admin/users", { ok: "User updated" });
}

export default async function Users({ searchParams }: { searchParams: SP }) {
  await requireUser(["ADMIN"]);
  const sp = await searchParams;
  const users = await db.user.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <>
      <PageHeader title="Users & roles" sub="Admin: everything · Manager: all except users · Cashier: POS, orders, sales, customers" />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <form action={addUser} className="card mb-4 grid gap-2 md:grid-cols-5">
        <input className="input" name="name" placeholder="Name" required />
        <input className="input" name="email" type="email" placeholder="Email" required />
        <input className="input" name="password" type="password" placeholder="Password (8+)" required minLength={8} />
        <select className="input" name="role"><option>CASHIER</option><option>MANAGER</option><option>ADMIN</option></select>
        <button className="btn"><Plus size={16} /> Add user</button>
      </form>
      <div className="card overflow-x-auto p-0"><table className="tbl"><thead><tr><th>User</th><th>Role</th><th>Since</th><th>Edit</th></tr></thead><tbody>
        {users.map((u) => (
          <tr key={u.id}><td className="font-medium">{u.name}<div className="text-xs text-zinc-500">{u.email}</div></td><td><Badge v={u.role} />{!u.active && <span className="ml-1 text-xs text-zinc-400">disabled</span>}</td><td className="text-xs">{dateOnly(u.createdAt)}</td>
            <td><form action={updateUser.bind(null, u.id)} className="flex flex-wrap items-center gap-2">
              <select className="input w-32 py-1" name="role" defaultValue={u.role}><option>CASHIER</option><option>MANAGER</option><option>ADMIN</option></select>
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="active" defaultChecked={u.active} /> Active</label>
              <input className="input w-40 py-1" name="password" type="password" placeholder="New password" />
              <button className="btn-ghost py-1">Save</button></form></td></tr>
        ))}
      </tbody></table></div>
    </>
  );
}
