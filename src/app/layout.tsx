import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getSite, shareImage } from "@/lib/cms";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/** viewportFit "cover" lets the phone buy bar sit above the iPhone home indicator (safe-area padding). */
// Pages read live stock/prices from the database, so render on request (also lets the Docker image build without a DB).
export const dynamic = "force-dynamic";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: "#ffffff" };

/** Default title/description/share image come from Admin → Website (SEO). Pages override them. */
export async function generateMetadata(): Promise<Metadata> {
  const s = await getSite();
  // share picture for links on Facebook / WhatsApp: the one set in admin, else the built-in MotoPro card
  const img = [shareImage(s)];
  return {
    // MotoPro "M" icons in public/: tab icon, phone home screen, Apple
    icons: {
      icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icon-192.png", type: "image/png", sizes: "192x192" }, { url: "/icon-512.png", type: "image/png", sizes: "512x512" }],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    },
    manifest: "/manifest.webmanifest",
    metadataBase: new URL(process.env.APP_URL ?? "https://motoprobd.com"),
    title: { default: s.seo.title, template: `%s | ${s.name}` },
    description: s.seo.description,
    openGraph: { siteName: s.name, title: s.seo.title, description: s.seo.description, type: "website", locale: "en_BD", images: img },
    ...(s.analytics.googleVerification ? { verification: { google: s.analytics.googleVerification } } : {}),
    twitter: { card: "summary_large_image", title: s.seo.title, description: s.seo.description, images: img },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
