import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getSite } from "@/lib/cms";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/** viewportFit "cover" lets the phone buy bar sit above the iPhone home indicator (safe-area padding). */
// Pages read live stock/prices from the database, so render on request (also lets the Docker image build without a DB).
export const dynamic = "force-dynamic";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: "#ffffff" };

/** Default title/description/share image come from Admin → Website (SEO). Pages override them. */
export async function generateMetadata(): Promise<Metadata> {
  const s = await getSite();
  const img = s.seo.ogImage ? [s.seo.ogImage] : undefined;
  const fav = s.faviconUrl;
  return {
    icons: fav
      ? { icon: [{ url: fav }], shortcut: [{ url: fav }], ...(fav.endsWith(".png") ? { apple: [{ url: fav }] } : {}) }
      : { icon: [{ url: "/favicon.ico" }] },
    metadataBase: new URL(process.env.APP_URL ?? "https://motoprobd.com"),
    title: { default: s.seo.title, template: `%s | ${s.name}` },
    description: s.seo.description,
    openGraph: { siteName: s.name, title: s.seo.title, description: s.seo.description, type: "website", locale: "en_BD", images: img },
    twitter: { card: img ? "summary_large_image" : "summary", title: s.seo.title, description: s.seo.description, images: img },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
