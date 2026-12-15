"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { slugify } from "@/lib/format";
import { getSite, getHome, saveSetting, BANNER_THEMES, RESERVED_SLUGS } from "@/lib/cms";
import { imageField, saveFavicon, savePhoto } from "@/lib/uploads";

const str = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);
const link = (v: string) => {
  if (v && !/^\/[^\s]*$/.test(v) && !/^https?:\/\/[^\s"'<>]+$/.test(v)) throw new Error(`"${v}" must start with / or https://`);
  return v;
};
const done = (path: string, err: string, ok: string) => { revalidatePath("/", "layout"); back(path, err ? { err } : { ok }); };

// ---------------------------------------------------------------- logo & shop info
export async function saveSiteSettings(fd: FormData) {
  await requireUser(MANAGERS);
  let err = "";
  try {
    const cur = await getSite();
    const phone = str(fd, "phone", 20), whatsapp = str(fd, "whatsapp", 20).replace(/\D/g, "");
    if (phone && !/^\+?[\d\s-]{6,20}$/.test(phone)) throw new Error("Phone number looks wrong");
    if (whatsapp && !/^880\d{10}$/.test(whatsapp)) throw new Error("WhatsApp must be 880 followed by 10 digits, e.g. 8801712345678");
    const email = str(fd, "email", 120);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email looks wrong");
    await saveSetting("site", {
      name: str(fd, "name", 60) || cur.name,
      logoUrl: (await imageField(fd, "logoUrl", "logo", cur.logoUrl || null)) ?? "",
      faviconUrl: (await saveFavicon(fd, cur.faviconUrl || null)) ?? "",
      tagline: str(fd, "tagline", 300),
      address: str(fd, "address", 200), hours: str(fd, "hours", 100), phone, whatsapp, email,
      mapQuery: str(fd, "mapQuery", 200),
      facebook: link(str(fd, "facebook", 200)), instagram: link(str(fd, "instagram", 200)), youtube: link(str(fd, "youtube", 200)),
      announcement: { on: fd.get("announcementOn") === "on", text: str(fd, "announcementText", 160), href: link(str(fd, "announcementHref", 200)) },
      seo: cur.seo, analytics: cur.analytics, // edited on the SEO screen
    });
  } catch (e) { err = errMsg(e); }
  done("/admin/website", err, "Saved — live on the website now");
}

// ---------------------------------------------------------------- banners
export async function saveBanner(fd: FormData) {
  await requireUser(MANAGERS);
  const id = str(fd, "id", 40);
  let err = "";
  try {
    const title = str(fd, "title", 120);
    if (title.length < 2) throw new Error("Title is required");
    const theme = str(fd, "theme", 20);
    const cur = id ? await db.banner.findUniqueOrThrow({ where: { id } }) : null;
    const data = {
      eyebrow: str(fd, "eyebrow", 40), title, sub: str(fd, "sub", 200), ctaLabel: str(fd, "ctaLabel", 30) || "Shop now",
      href: link(str(fd, "href", 200) || "/shop"), theme: theme in BANNER_THEMES ? theme : "dark", icon: str(fd, "icon", 30) || "bike",
      imageUrl: await imageField(fd, "imageUrl", "banner", cur?.imageUrl ?? null),
      active: fd.get("active") === "on",
    };
    if (cur) await db.banner.update({ where: { id }, data });
    else await db.banner.create({ data: { ...data, sortOrder: ((await db.banner.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 1 } });
  } catch (e) { err = errMsg(e); }
  done("/admin/website/banners", err, "Banner saved");
}

export async function moveBanner(id: string, dir: -1 | 1) {
  await requireUser(MANAGERS);
  const list = await db.banner.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const i = list.findIndex((b) => b.id === id), j = i + dir;
  if (i >= 0 && j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
  await db.$transaction(list.map((b, k) => db.banner.update({ where: { id: b.id }, data: { sortOrder: k + 1 } })));
  done("/admin/website/banners", "", "Order changed");
}

export async function deleteBanner(id: string) {
  await requireUser(MANAGERS);
  await db.banner.delete({ where: { id } });
  done("/admin/website/banners", "", "Banner deleted");
}

// ---------------------------------------------------------------- pages
export async function savePage(fd: FormData) {
  await requireUser(MANAGERS);
  const id = str(fd, "id", 40);
  let err = "", savedId = id;
  try {
    const title = str(fd, "title", 120);
    if (title.length < 2) throw new Error("Title is required");
    const slug = slugify(str(fd, "slug", 80) || title);
    if (!slug || RESERVED_SLUGS.includes(slug)) throw new Error(`The address "/${slug}" is already used by the shop — choose another`);
    const cur = id ? await db.page.findUniqueOrThrow({ where: { id } }) : null;
    const data = {
      title, slug, body: String(fd.get("body") ?? "").slice(0, 50_000),
      metaTitle: str(fd, "metaTitle", 70), metaDescription: str(fd, "metaDescription", 170),
      ogImage: await imageField(fd, "ogImage", "page", cur?.ogImage ?? null),
      showInFooter: fd.get("showInFooter") === "on", published: fd.get("published") === "on",
      sortOrder: Number(fd.get("sortOrder")) || 0,
    };
    savedId = cur ? (await db.page.update({ where: { id }, data })).id : (await db.page.create({ data })).id;
  } catch (e) { err = errMsg(e).includes("Unique") ? "Another page already uses that address" : errMsg(e); }
  done(savedId ? `/admin/website/pages/${savedId}` : "/admin/website/pages/new", err, "Page saved");
}

export async function deletePage(id: string) {
  await requireUser(MANAGERS);
  await db.page.delete({ where: { id } });
  done("/admin/website/pages", "", "Page deleted");
}

// ---------------------------------------------------------------- home sections
export async function saveHome(fd: FormData) {
  await requireUser(MANAGERS);
  let err = "";
  try {
    const cur = await getHome();
    // Same number twice: the section you changed goes first (e.g. set "Shop by bike" to 1 → it becomes the top one).
    const order = cur.sections
      .map(({ key }, i) => { const pos = Number(fd.get(`pos_${key}`)) || 99; return { key, on: fd.get(`on_${key}`) === "on", pos, moved: pos !== i + 1 ? 0 : 1, i }; })
      .sort((a, b) => a.pos - b.pos || a.moved - b.moved || a.i - b.i).map(({ key, on }) => ({ key, on }));
    const bikes = String(fd.get("bikes") ?? "").split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p[0])
      .slice(0, 12).map(([brand, tag = "", models = ""]) => ({ brand: brand.slice(0, 30), tag: tag.slice(0, 20), models: models.split(",").map((m) => m.trim()).filter(Boolean).slice(0, 8) }));
    const premium = {
      title: str(fd, "premiumTitle", 60) || "Premium Aftermarket",
      sub: str(fd, "premiumSub", 160),
      brands: [...new Set(String(fd.get("premiumBrands") ?? "").split(/[,\n]/).map((b) => b.trim().slice(0, 40)).filter(Boolean))].slice(0, 40),
    };
    await saveSetting("home", { ...cur, sections: order, popularTitle: str(fd, "popularTitle", 60) || "Popular Parts", categoryRows: Math.min(8, Math.max(0, Number(fd.get("categoryRows")) || 0)), bikes, premium });
  } catch (e) { err = errMsg(e); }
  done("/admin/website/home", err, "Home page updated");
}

const MAX_SHOWROOM_PHOTOS = 6;
export async function saveShowroom(fd: FormData) {
  await requireUser(MANAGERS);
  let err = "";
  try {
    const cur = await getHome();
    const keep = cur.visit.photos.filter((_, i) => fd.get(`remove_${i}`) !== "on");
    const files = fd.getAll("photos_new").filter((f): f is File => typeof f !== "string" && f.size > 0);
    if (keep.length + files.length > MAX_SHOWROOM_PHOTOS) throw new Error(`Up to ${MAX_SHOWROOM_PHOTOS} showroom photos — remove some first`);
    const added: string[] = [];
    for (const f of files) { const u = await savePhoto(f, "showroom"); if (u) added.push(u); }
    await saveSetting("home", { ...cur, visit: {
      title: str(fd, "visitTitle", 60) || "Visit our Showroom",
      note: str(fd, "visitNote", 200),
      photos: [...keep, ...added],
      map: fd.get("visitMap") === "on",
    } });
  } catch (e) { err = errMsg(e); }
  done("/admin/website/home", err, "Showroom section saved");
}

export async function setFeatured(productId: string, featured: boolean) {
  await requireUser(MANAGERS);
  await db.product.update({ where: { id: productId }, data: { featured } });
  done("/admin/website/home", "", featured ? "Added to Popular parts" : "Removed from Popular parts");
}

// ---------------------------------------------------------------- SEO
/** Tracking IDs are checked against their real formats: they end up inside a script on every page. */
function analyticsFields(fd: FormData) {
  const ga4 = str(fd, "ga4", 30).toUpperCase(), pixel = str(fd, "metaPixel", 30);
  // accept the bare code or the whole <meta name="google-site-verification" content="…"> tag
  const verRaw = str(fd, "googleVerification", 300), ver = (verRaw.match(/content=["']([^"']+)["']/)?.[1] ?? verRaw).trim();
  if (ga4 && !/^G-[A-Z0-9]{4,20}$/.test(ga4)) throw new Error("Google Analytics ID looks wrong. It starts with G-, like G-ABC123XYZ.");
  if (pixel && !/^\d{6,20}$/.test(pixel)) throw new Error("Meta Pixel ID should be numbers only, like 123456789012345.");
  if (ver && !/^[\w-]{10,100}$/.test(ver)) throw new Error("Google Search Console code looks wrong. Paste the content=\"…\" part of the meta tag.");
  return { ga4, metaPixel: pixel, googleVerification: ver };
}

export async function saveSeoHome(fd: FormData) {
  await requireUser(MANAGERS);
  let err = "";
  try {
    const cur = await getSite();
    await saveSetting("site", {
      ...cur,
      seo: {
        title: str(fd, "seoTitle", 70) || cur.seo.title,
        description: str(fd, "seoDescription", 170),
        ogImage: (await imageField(fd, "ogImage", "share", cur.seo.ogImage || null)) ?? "",
        shopTitle: str(fd, "shopTitle", 70), shopDescription: str(fd, "shopDescription", 170),
        brandsTitle: str(fd, "brandsTitle", 70), brandsDescription: str(fd, "brandsDescription", 170),
      },
      analytics: analyticsFields(fd),
    });
  } catch (e) { err = errMsg(e); }
  done("/admin/website/seo", err, "SEO saved — live on the website now");
}

/** Saves meta title/description for one category, brand or product row on the SEO screen. */
export async function saveSeo(fd: FormData) {
  await requireUser(MANAGERS);
  const kind = str(fd, "kind", 20), id = str(fd, "id", 40);
  const ret = str(fd, "return", 300);
  const path = ret.startsWith("/admin/website/seo") ? ret : "/admin/website/seo";
  const data = { metaTitle: str(fd, "metaTitle", 70), metaDescription: str(fd, "metaDescription", 170) };
  let err = "", name = "";
  try {
    if (kind === "category") name = (await db.category.update({ where: { id }, data })).name;
    else if (kind === "brand") name = (await db.brand.update({ where: { id }, data })).name;
    else if (kind === "product") name = (await db.product.update({ where: { id }, data })).name;
    else throw new Error("Unknown item");
  } catch (e) { err = errMsg(e); }
  done(path, err, `SEO saved for ${name}`);
}
