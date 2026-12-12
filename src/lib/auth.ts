import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { SESSION_COOKIE, signSession, verifySession, type Role, type SessionUser } from "@/lib/session";

export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const s = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!s) return null;
  // Re-check the user is still active and use the current role.
  const u = await db.user.findUnique({ where: { id: s.id }, select: { id: true, name: true, email: true, role: true, active: true } });
  if (!u || !u.active) return null;
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

/** Use at the top of every admin page and server action. */
export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect("/admin/login");
  if (roles && !roles.includes(u.role)) redirect("/admin?denied=1");
  return u;
}

// Compared against when the email doesn't exist, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync("motopro-timing-guard", 10);

export async function login(email: string, password: string): Promise<boolean> {
  const u = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !u.active || !ok) return false;
  const token = await signSession({ id: u.id, name: u.name, email: u.email, role: u.role });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 12 * 3600,
  });
  return true;
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
}

export const MANAGERS: Role[] = ["ADMIN", "MANAGER"];
