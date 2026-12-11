import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "mp_session";
export type Role = "ADMIN" | "MANAGER" | "CASHIER";
export type SessionUser = { id: string; name: string; email: string; role: Role };

function key() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars)");
  return new TextEncoder().encode(s);
}

export async function signSession(u: SessionUser): Promise<string> {
  return new SignJWT({ ...u }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("12h").sign(key());
}

export async function verifySession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return { id: payload.id as string, name: payload.name as string, email: payload.email as string, role: payload.role as Role };
  } catch {
    return null;
  }
}
