import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/** viewportFit "cover" lets the phone buy bar sit above the iPhone home indicator (safe-area padding). */
// Pages read live stock/prices from the database, so render on request (also lets the Docker image build without a DB).
export const dynamic = "force-dynamic";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: "#ffffff" };

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "https://motoprobd.com"),
  title: { default: "MotoPro — Motorcycle Parts Shop in Uttara, Dhaka", template: "%s | MotoPro" },
  description:
    "Genuine motorcycle parts & accessories for Bajaj, Yamaha, Honda, TVS, Suzuki, Hero. Showroom at Sector 15, Uttara, Dhaka. Cash on delivery all over Bangladesh.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
