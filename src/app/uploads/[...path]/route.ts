import { readFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR, UPLOAD_MIME } from "@/lib/uploads";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const name = parts.join("/");
  const ok = (parts.length === 1 && /^[\w.-]+$/.test(parts[0])) || (parts.length === 2 && /^w(400|800)$/.test(parts[0]) && /^[\w.-]+\.webp$/.test(parts[1]));
  if (!ok || name.includes("..")) return new Response("Not found", { status: 404 });
  const type = UPLOAD_MIME[name.split(".").pop()!.toLowerCase()];
  if (!type) return new Response("Not found", { status: 404 });
  try {
    const buf = await readFile(path.join(UPLOAD_DIR, ...parts));
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
