import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/** Uploaded CMS images live outside the build (a Docker volume in production) and are served by /uploads/[...path]. */
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/x-icon": "ico", "image/vnd.microsoft.icon": "ico" };
export const UPLOAD_MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif", ico: "image/x-icon" };
const MAX = 3 * 1024 * 1024;

/** Saves an uploaded image and returns its public URL, or null when no file was chosen. SVG is refused (it can carry scripts). */
export async function saveUpload(file: FormDataEntryValue | null, prefix: string): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Upload a PNG, JPG, WebP or GIF image");
  if (file.size > MAX) throw new Error("Image must be under 3 MB");
  const buf = Buffer.from(await file.arrayBuffer());
  const sig = buf.subarray(0, 12).toString("hex");
  const ok = sig.startsWith("89504e47") || sig.startsWith("ffd8ff") || sig.startsWith("47494638") || (sig.startsWith("52494646") && buf.subarray(8, 12).toString() === "WEBP") || sig.startsWith("00000100");
  if (!ok) throw new Error("That file is not a valid image");
  const name = `${prefix}-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), buf);
  return `/uploads/${name}`;
}

/** Accepts an uploaded file, else a typed URL (/… or https://…), else keeps `current`. "remove" clears it. */
export async function imageField(fd: FormData, field: string, prefix: string, current: string | null): Promise<string | null> {
  if (fd.get(`${field}_remove`) === "on") return null;
  const up = await saveUpload(fd.get(`${field}_file`), prefix);
  if (up) return up;
  const typed = String(fd.get(field) ?? "").trim();
  if (!typed) return current;
  if (!/^\/[\w./-]+$/.test(typed) && !/^https:\/\/[^\s"'<>]+$/.test(typed)) throw new Error("Image link must start with / or https://");
  return typed;
}

/**
 * Product photo upload: any common image (even large phone photos) is checked, turned upright and saved as WebP
 * in three sizes — full (1200px), w800 and w400 — so shop pages load the small copy. Returns the full-size URL.
 */
export async function saveProductPhoto(file: FormDataEntryValue | null, sku: string): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > 15 * 1024 * 1024) throw new Error("Photo must be under 15 MB");
  const sharp = (await import("sharp")).default;
  const buf = Buffer.from(await file.arrayBuffer());
  let meta;
  try { meta = await sharp(buf).metadata(); } catch { throw new Error("That file is not a photo (use JPG, PNG, WebP or HEIC)"); }
  if (!meta.width || !meta.height || meta.format === "svg") throw new Error("That file is not a supported photo");
  const base = `${sku.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 40) || "product"}-${randomBytes(3).toString("hex")}.webp`;
  await mkdir(path.join(UPLOAD_DIR, "w400"), { recursive: true });
  await mkdir(path.join(UPLOAD_DIR, "w800"), { recursive: true });
  const img = sharp(buf).rotate().flatten({ background: "#ffffff" });
  await Promise.all([
    img.clone().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toFile(path.join(UPLOAD_DIR, base)),
    img.clone().resize(800, 800, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(UPLOAD_DIR, "w800", base)),
    img.clone().resize(400, 400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(UPLOAD_DIR, "w400", base)),
  ]);
  return `/uploads/${base}`;
}

/**
 * Favicon upload: an .ico is kept as is; any other image is made square (transparent padding) as a 512×512 PNG,
 * which browsers and phones (home-screen icon) scale down well.
 */
export async function saveFavicon(fd: FormData, current: string | null): Promise<string | null> {
  if (fd.get("faviconUrl_remove") === "on") return null;
  const file = fd.get("faviconUrl_file");
  if (!file || typeof file === "string" || file.size === 0) return current;
  if (file.type === "image/x-icon" || file.type === "image/vnd.microsoft.icon") return saveUpload(file, "favicon");
  if (file.size > MAX) throw new Error("Favicon image must be under 3 MB");
  const sharp = (await import("sharp")).default;
  const buf = Buffer.from(await file.arrayBuffer());
  let meta;
  try { meta = await sharp(buf).metadata(); } catch { throw new Error("Favicon must be a PNG, JPG, WebP or ICO image"); }
  if (!meta.width || !meta.height || meta.format === "svg") throw new Error("Favicon must be a PNG, JPG, WebP or ICO image");
  const name = `favicon-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}.png`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await sharp(buf).rotate().resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(UPLOAD_DIR, name));
  return `/uploads/${name}`;
}

/** Showroom / gallery photo: checked, turned upright, saved as WebP (1600px) plus a w800 copy. Returns the full-size URL. */
export async function savePhoto(file: FormDataEntryValue | null, prefix: string): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > 15 * 1024 * 1024) throw new Error("Each photo must be under 15 MB");
  const sharp = (await import("sharp")).default;
  const buf = Buffer.from(await file.arrayBuffer());
  let meta;
  try { meta = await sharp(buf).metadata(); } catch { throw new Error("That file is not a photo (use JPG, PNG, WebP or HEIC)"); }
  if (!meta.width || !meta.height || meta.format === "svg") throw new Error("That file is not a supported photo");
  const name = `${prefix}-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}.webp`;
  await mkdir(path.join(UPLOAD_DIR, "w800"), { recursive: true });
  const img = sharp(buf).rotate();
  await Promise.all([
    img.clone().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(UPLOAD_DIR, name)),
    img.clone().resize(800, 800, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(UPLOAD_DIR, "w800", name)),
  ]);
  return `/uploads/${name}`;
}
