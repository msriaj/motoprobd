import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();

// Staff logins. The password comes from SEED_PASSWORD in .env (never commit it).
// If it isn't set, each user gets a random password that is printed once below.
const SEED_PASSWORD = process.env.SEED_PASSWORD;
const pw = () => SEED_PASSWORD || randomBytes(9).toString("base64url");
const USERS = [
  { name: "Admin", email: "admin@motoprobd.com", password: pw(), role: Role.ADMIN },
  { name: "Showroom Manager", email: "manager@motoprobd.com", password: pw(), role: Role.MANAGER },
  { name: "Counter Cashier", email: "cashier@motoprobd.com", password: pw(), role: Role.CASHIER },
];

const CATEGORIES = [
  ["Engine Parts", "engine-parts"],
  ["Brake System", "brake-system"],
  ["Electrical", "electrical"],
  ["Body & Lights", "body-lights"],
  ["Tyres & Tubes", "tyres-tubes"],
  ["Engine Oil & Lubricants", "oil-lubricants"],
  ["Chain & Sprocket", "chain-sprocket"],
  ["Accessories", "accessories"],
] as const;

type P = [sku: string, name: string, cat: string, brand: string, bikes: string, cost: number, price: number, stock: number, featured?: boolean];

const PRODUCTS: P[] = [
  ["ENG-001", "Piston Kit Standard", "engine-parts", "Bajaj", "Pulsar 150, Pulsar 150 Neon", 1650, 2200, 12, true],
  ["ENG-002", "Clutch Plate Set", "engine-parts", "Yamaha", "FZS V2, FZS V3, Fazer", 1100, 1550, 18],
  ["ENG-003", "Air Filter Element", "engine-parts", "Honda", "CB Hornet 160R, X-Blade", 320, 480, 30, true],
  ["ENG-004", "Spark Plug Iridium", "engine-parts", "NGK", "Universal 150cc–160cc", 550, 750, 45],
  ["ENG-005", "Cam Chain Kit", "engine-parts", "TVS", "Apache RTR 160 4V", 950, 1350, 8],
  ["BRK-001", "Front Disc Brake Pad", "brake-system", "Bajaj", "Pulsar 150, Pulsar NS160", 380, 550, 40, true],
  ["BRK-002", "Rear Brake Shoe", "brake-system", "Honda", "Livo, Shine, CB Hornet 160R", 260, 390, 35],
  ["BRK-003", "Brake Disc Rotor 276mm", "brake-system", "Suzuki", "Gixxer SF, Gixxer 155", 2100, 2850, 6],
  ["BRK-004", "Brake Lever Set", "brake-system", "Yamaha", "R15 V3, MT-15", 450, 680, 3],
  ["ELC-001", "Battery 12V 5Ah", "electrical", "Exide", "Universal 100cc–160cc", 1900, 2500, 15, true],
  ["ELC-002", "Self Starter Motor", "electrical", "Bajaj", "Discover 125, Platina", 1800, 2450, 5],
  ["ELC-003", "CDI Unit", "electrical", "Hero", "Splendor Plus, HF Deluxe", 850, 1200, 4],
  ["ELC-004", "Horn 12V Dual Tone", "electrical", "Roots", "Universal", 420, 650, 25],
  ["BDY-001", "LED Headlight Assembly", "body-lights", "Yamaha", "FZS V3", 3200, 4300, 4, true],
  ["BDY-002", "Indicator Set (4 pcs)", "body-lights", "Universal", "Universal", 380, 600, 22],
  ["BDY-003", "Side Mirror Pair", "body-lights", "Honda", "CB Hornet 160R, CBR 150R", 520, 790, 14],
  ["TYR-001", "Tubeless Tyre 100/80-17", "tyres-tubes", "MRF", "Pulsar 150, FZS, Gixxer (front)", 2600, 3300, 10, true],
  ["TYR-002", "Tubeless Tyre 140/60-17", "tyres-tubes", "CEAT", "FZS V3, Apache 4V (rear)", 3900, 4800, 7],
  ["TYR-003", "Tube 2.75-18", "tyres-tubes", "Universal", "Most 100cc–125cc rear", 280, 420, 30],
  ["OIL-001", "Engine Oil 10W-30 1L", "oil-lubricants", "Motul", "Universal 4-stroke", 650, 850, 60, true],
  ["OIL-002", "Engine Oil 20W-50 1L", "oil-lubricants", "Shell Advance", "Universal 4-stroke", 520, 700, 50],
  ["OIL-003", "Chain Lube Spray 150ml", "oil-lubricants", "Motul", "Universal", 380, 550, 28],
  ["CHN-001", "Chain Sprocket Kit", "chain-sprocket", "Rolon", "Pulsar 150, Pulsar 180", 1750, 2400, 9, true],
  ["CHN-002", "Chain Sprocket Kit", "chain-sprocket", "Rolon", "FZS V2, FZS V3", 1850, 2550, 2],
  ["ACC-001", "Crash Guard (Frame Slider)", "accessories", "Universal", "Universal 150cc", 900, 1400, 11],
  ["ACC-002", "Mobile Holder with USB Charger", "accessories", "Universal", "Universal", 450, 750, 20, true],
  ["ACC-003", "Bike Cover Waterproof", "accessories", "Universal", "Universal", 380, 600, 16],
];

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function main() {
  for (const u of USERS) {
    const exists = await prisma.user.findUnique({ where: { email: u.email }, select: { id: true } });
    if (!exists && !SEED_PASSWORD) console.log(`Created ${u.email} with password: ${u.password}  (change it after first login)`);
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { name: u.name, email: u.email, role: u.role, passwordHash: await bcrypt.hash(u.password, 10) },
    });
  }

  const cats: Record<string, string> = {};
  for (const [name, slug] of CATEGORIES) {
    const c = await prisma.category.upsert({ where: { slug }, update: { name }, create: { name, slug } });
    cats[slug] = c.id;
  }

  // Sample products, suppliers and expenses are for local demos only: run with SEED_DEMO=1 to add them.
  // A real install gets just staff accounts + categories (products come from the importers / admin).
  if (process.env.SEED_DEMO !== "1") { console.log("Seed complete (no demo data; set SEED_DEMO=1 to add samples)."); return; }

  for (const [i, [sku, name, cat, brand, bikes, cost, price, stock, featured]] of PRODUCTS.entries()) {
    const exists = await prisma.product.findUnique({ where: { sku } });
    if (exists) continue;
    const slug = slugify(`${brand} ${name} ${sku}`);
    await prisma.product.create({
      data: {
        sku,
        barcode: `8800${String(1000 + i)}`,
        name,
        slug,
        brand,
        compatibleBikes: bikes,
        description: `Genuine-quality ${name.toLowerCase()} for ${bikes}. Available at MotoPro showroom, Sector 15, Uttara, Dhaka.`,
        categoryId: cats[cat],
        costPrice: cost,
        salePrice: price,
        stock,
        reorderLevel: 5,
        featured: !!featured,
        comparePrice: featured ? Math.round((price * 1.15) / 10) * 10 : null,
        warrantyMonths: /Battery|Starter|CDI|Headlight/.test(name) ? 6 : /Tyre/.test(name) ? 12 : 0,
        movements: { create: { change: stock, balance: stock, type: "OPENING", note: "Opening stock" } },
      },
    });
  }

  if ((await prisma.supplier.count()) === 0) {
    await prisma.supplier.createMany({
      data: [
        { name: "Bangshal Auto Parts Traders", phone: "01700000001", address: "Bangshal, Dhaka" },
        { name: "Uttara Moto Distributors", phone: "01700000002", address: "Sector 10, Uttara, Dhaka" },
        { name: "Chattogram Lubricants Ltd", phone: "01700000003", address: "Agrabad, Chattogram" },
      ],
    });
  }

  if ((await prisma.expense.count()) === 0) {
    await prisma.expense.createMany({
      data: [
        { category: "Rent", amount: 35000, note: "Showroom rent" },
        { category: "Utilities", amount: 4200, note: "Electricity bill" },
        { category: "Salary", amount: 18000, note: "Staff salary" },
      ],
    });
  }

  console.log("Seed complete.");
}

main().finally(() => prisma.$disconnect());
