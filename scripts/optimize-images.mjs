// Makes small WebP copies of product photos for phones: public/products/w400/<name>.webp and w800/<name>.webp.
// Idempotent (skips up-to-date files). Runs automatically before `npm run dev` / `npm run build`.
import { readdirSync, statSync, mkdirSync, existsSync } from "node:fs";
import { join, parse } from "node:path";
import sharp from "sharp";

const DIR = "public/products";
const SIZES = [400, 800];
let made = 0, kb0 = 0, kb1 = 0;
for (const w of SIZES) mkdirSync(join(DIR, `w${w}`), { recursive: true });
const files = readdirSync(DIR).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
for (const f of files) {
  const src = join(DIR, f);
  const st = statSync(src);
  for (const w of SIZES) {
    const out = join(DIR, `w${w}`, parse(f).name + ".webp");
    if (existsSync(out) && statSync(out).mtimeMs >= st.mtimeMs) continue;
    const info = await sharp(src).resize({ width: w, height: w, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).webp({ quality: 78 }).toFile(out);
    made++; if (w === 400) { kb0 += st.size / 1024; kb1 += info.size / 1024; }
  }
}
console.log(`images: ${files.length} photos, ${made} WebP copies made${made ? ` (400px: ${Math.round(kb0)} KB → ${Math.round(kb1)} KB)` : ""}`);
