import type { Prisma } from "@prisma/client";

/**
 * Bike model pages (/bike/<slug>). A product belongs to a model when one of the names in its
 * "compatible bikes" list starts with one of the model's `match` prefixes.
 * `aliases` are the short words used elsewhere (home page "Shop by bike" chips, e.g. "FZS").
 * Models with fewer than MIN_PARTS parts are hidden.
 */
export type BikeModel = { slug: string; maker: string; name: string; match: string[]; aliases?: string[] };

export const MIN_PARTS = 10;
/** A bike + part type page (/bike/<model>/<category>) is listed for Google from this many parts. */
export const MIN_COMBO = 4;

export const BIKE_MODELS: BikeModel[] = [
  { slug: "yamaha-r15", maker: "Yamaha", name: "Yamaha R15", match: ["Yamaha R15"], aliases: ["R15"] },
  { slug: "yamaha-mt-15", maker: "Yamaha", name: "Yamaha MT-15", match: ["Yamaha MT-15"], aliases: ["MT-15", "MT15"] },
  { slug: "yamaha-fz-s", maker: "Yamaha", name: "Yamaha FZ-S & FZ", match: ["Yamaha FZ"], aliases: ["FZS", "FZ-S", "FZ"] },
  { slug: "yamaha-fazer", maker: "Yamaha", name: "Yamaha Fazer", match: ["Yamaha Fazer"], aliases: ["Fazer"] },
  { slug: "yamaha-xsr-155", maker: "Yamaha", name: "Yamaha XSR 155", match: ["Yamaha XSR"], aliases: ["XSR"] },
  { slug: "yamaha-saluto", maker: "Yamaha", name: "Yamaha Saluto 125", match: ["Yamaha Saluto"], aliases: ["Saluto"] },

  { slug: "bajaj-pulsar-150", maker: "Bajaj", name: "Bajaj Pulsar 150", match: ["Bajaj Pulsar 150"], aliases: ["Pulsar", "Pulsar 150"] },
  { slug: "bajaj-pulsar-ns", maker: "Bajaj", name: "Bajaj Pulsar NS160 & NS200", match: ["Bajaj Pulsar NS"], aliases: ["NS160", "Pulsar NS"] },
  { slug: "bajaj-pulsar-n160", maker: "Bajaj", name: "Bajaj Pulsar N160 & N250", match: ["Bajaj Pulsar N160", "Bajaj Pulsar N250"], aliases: ["N160"] },
  { slug: "bajaj-pulsar-as150", maker: "Bajaj", name: "Bajaj Pulsar AS 150", match: ["Bajaj Pulsar AS"] },
  { slug: "bajaj-pulsar-135", maker: "Bajaj", name: "Bajaj Pulsar 135", match: ["Bajaj Pulsar 135"] },
  { slug: "bajaj-discover", maker: "Bajaj", name: "Bajaj Discover", match: ["Bajaj Discover"], aliases: ["Discover"] },
  { slug: "bajaj-avenger", maker: "Bajaj", name: "Bajaj Avenger", match: ["Bajaj Avenger"], aliases: ["Avenger"] },
  { slug: "bajaj-platina", maker: "Bajaj", name: "Bajaj Platina", match: ["Bajaj Platina"], aliases: ["Platina"] },
  { slug: "bajaj-v15", maker: "Bajaj", name: "Bajaj V15", match: ["Bajaj V15"], aliases: ["V15"] },
  { slug: "bajaj-ct100", maker: "Bajaj", name: "Bajaj CT100", match: ["Bajaj CT100"], aliases: ["CT100"] },

  { slug: "suzuki-gixxer", maker: "Suzuki", name: "Suzuki Gixxer & Gixxer SF", match: ["Suzuki Gixxer"], aliases: ["Gixxer"] },
  { slug: "suzuki-gsx-r150", maker: "Suzuki", name: "Suzuki GSX-R150", match: ["Suzuki GSX-R150"], aliases: ["GSX-R150"] },
  { slug: "suzuki-gsx-s150", maker: "Suzuki", name: "Suzuki GSX-S150", match: ["Suzuki GSX-S150"], aliases: ["GSX-S150"] },
  { slug: "suzuki-access-125", maker: "Suzuki", name: "Suzuki Access 125", match: ["Suzuki Access"], aliases: ["Access"] },

  { slug: "honda-cbr-150r", maker: "Honda", name: "Honda CBR 150R", match: ["Honda CBR 150"], aliases: ["CBR", "CBR150"] },
  { slug: "honda-cb-hornet", maker: "Honda", name: "Honda CB Hornet 160R & 2.0", match: ["Honda CB Hornet"], aliases: ["Hornet"] },
  { slug: "honda-cb150r", maker: "Honda", name: "Honda CB150R Exmotion", match: ["Honda CB150R"], aliases: ["CB150R"] },
  { slug: "honda-xblade", maker: "Honda", name: "Honda XBlade 160", match: ["Honda XBlade"], aliases: ["XBlade"] },
  { slug: "honda-cb-trigger", maker: "Honda", name: "Honda CB Trigger", match: ["Honda CB Trigger"], aliases: ["Trigger"] },
  { slug: "honda-cb-shine", maker: "Honda", name: "Honda CB Shine", match: ["Honda CB Shine"], aliases: ["Shine"] },
  { slug: "honda-livo", maker: "Honda", name: "Honda Livo 110", match: ["Honda Livo"], aliases: ["Livo"] },
  { slug: "honda-nx200", maker: "Honda", name: "Honda NX200", match: ["Honda NX200"], aliases: ["NX200"] },

  { slug: "tvs-apache-rtr-160-4v", maker: "TVS", name: "TVS Apache RTR 160 4V", match: ["TVS Apache RTR 160 4V", "TVS Apache 4V"], aliases: ["Apache 4V"] },
  { slug: "tvs-apache-rtr-160", maker: "TVS", name: "TVS Apache RTR 150 & 160 2V", match: ["TVS Apache RTR 160 2V", "TVS Apache RTR 150"], aliases: ["Apache"] },
  { slug: "tvs-raider-125", maker: "TVS", name: "TVS Raider 125", match: ["TVS Raider"], aliases: ["Raider"] },
  { slug: "tvs-metro", maker: "TVS", name: "TVS Metro", match: ["TVS Metro"], aliases: ["Metro"] },
  { slug: "tvs-ntorq-125", maker: "TVS", name: "TVS Ntorq 125", match: ["TVS Ntorq"], aliases: ["Ntorq"] },

  { slug: "gpx-demon-gr165", maker: "GPX", name: "GPX Demon GR165R & GR165RR", match: ["GPX Demon GR165", "GPX GPX Demon GR165"], aliases: ["GR165", "Demon 165"] },
  { slug: "gpx-demon-gr250r", maker: "GPX", name: "GPX Demon GR250R", match: ["GPX Demon GR250"], aliases: ["GR250", "Demon 250"] },

  { slug: "royal-enfield-350", maker: "Royal Enfield", name: "Royal Enfield 350", match: ["Royal Enfield"], aliases: ["Classic 350", "Bullet", "Hunter", "Meteor"] },

  { slug: "hero-hunk", maker: "Hero", name: "Hero Hunk", match: ["Hero Hunk"], aliases: ["Hunk"] },
  { slug: "hero-xtreme", maker: "Hero", name: "Hero Xtreme", match: ["Hero Xtreme", "Hero CBZ Xtreme"], aliases: ["Xtreme"] },

  { slug: "lifan-kpr", maker: "Lifan", name: "Lifan KPR 150 & 165R", match: ["Lifan KPR"], aliases: ["KPR"] },
  { slug: "lifan-kpt", maker: "Lifan", name: "Lifan KPT 150 & 200", match: ["Lifan KPT"], aliases: ["KPT"] },
  { slug: "lifan-kps", maker: "Lifan", name: "Lifan KPS 150", match: ["Lifan KPS"], aliases: ["KPS"] },
  { slug: "lifan-kp-pro", maker: "Lifan", name: "Lifan KP Pro 200", match: ["Lifan KP Pro"], aliases: ["KP Pro"] },
  { slug: "lifan-k19", maker: "Lifan", name: "Lifan K19", match: ["Lifan K19"], aliases: ["K19"] },
  { slug: "lifan-kp-150", maker: "Lifan", name: "Lifan KP 150", match: ["Lifan KP 150"] },

  { slug: "taro-gp1", maker: "Taro", name: "Taro GP1", match: ["Taro GP1"], aliases: ["GP1"] },
];

export const MAKERS = [...new Set(BIKE_MODELS.map((m) => m.maker))];

export const bikeBySlug = (slug: string) => BIKE_MODELS.find((m) => m.slug === slug);

/** The model a single "compatible bike" name belongs to, e.g. "Yamaha R15 V3" → Yamaha R15. */
export const bikeForName = (name: string) => {
  const n = name.trim().toLowerCase();
  return BIKE_MODELS.find((m) => m.match.some((p) => n.startsWith(p.toLowerCase())));
};

/** The model a home-page chip like "FZS" under "Yamaha" points to. */
export const bikeForAlias = (maker: string, word: string) => {
  const w = word.trim().toLowerCase();
  return BIKE_MODELS.find((m) => m.maker.toLowerCase() === maker.toLowerCase()
    && [...(m.aliases ?? []), m.name.replace(`${m.maker} `, "")].some((a) => a.toLowerCase() === w));
};

/** Products that fit the model (or one exact version of it, e.g. "Yamaha R15 V3"). */
export function bikeWhere(m: BikeModel, version?: string): Prisma.ProductWhereInput {
  const terms = version ? [version] : m.match;
  return { isActive: true, OR: terms.map((t) => ({ compatibleBikes: { contains: t, mode: "insensitive" as const } })) };
}

/** Exact versions named in the products' "compatible bikes" lists, most parts first. */
export function versionsOf(m: BikeModel, lists: string[]) {
  const n = new Map<string, number>();
  for (const l of lists) for (const raw of l.split(",")) {
    const v = raw.trim();
    if (v && m.match.some((p) => v.toLowerCase().startsWith(p.toLowerCase()))) n.set(v, (n.get(v) ?? 0) + 1);
  }
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}

/** Short version label without the maker/model words: "Yamaha R15 V3" → "V3". */
export const shortVersion = (m: BikeModel, v: string) => {
  const p = m.match.find((x) => v.toLowerCase().startsWith(x.toLowerCase()));
  // Drop the model name only when a plain version follows ("Yamaha R15 V3" → "V3", "Pulsar 150 UG5" → "UG5");
  // otherwise drop just the maker, so "Honda CBR 150 India" stays "CBR 150 India", not "India".
  const cut = p && /^\s*(V\d|UG|\(|$)/i.test(v.slice(p.length)) ? p.length : m.maker.length;
  const rest = v.slice(cut).replace(/^[\s-]+/, "").replace(/[()]/g, "").trim();
  return rest || v.replace(`${m.maker} `, "");
};
