import type { NextConfig } from "next";

const prod = process.env.NODE_ENV === "production";

// Content-Security-Policy (production only; dev tooling needs eval). Next.js inlines small boot scripts,
// so script-src keeps 'unsafe-inline'; untrusted text is escaped (see src/lib/jsonld.ts).
// form-action allows SSLCommerz because checkout redirects there after the form is submitted.
// frame-src allows only the Google Maps embed of the showroom (home page "Visit our Showroom", desktop).
const csp = [
  "default-src 'self'",
  // Google Analytics 4 and the Meta Pixel load only when their IDs are set in Admin → Website → SEO.
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://www.facebook.com https://connect.facebook.net",
  "frame-src https://www.google.com https://maps.google.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self' https://*.sslcommerz.com",
  "upgrade-insecure-requests",
].join("; ");

const security = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(prod
    ? [
        { key: "Content-Security-Policy", value: csp },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // Lets a production build run beside `next dev` (e.g. NEXT_DIST_DIR=.next-prod).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // CMS image uploads (logo, banners) go through server actions; default limit is 1 MB.
  experimental: { serverActions: { bodySizeLimit: "20mb" } },
  // Hide the Next.js dev "N" button — it covers the phone buy bar while testing. (Never shown in production.)
  devIndicators: false,
  // Let phones/tablets on the same Wi-Fi use the dev server (e.g. http://192.168.68.102:3000).
  // Dev only — production ignores this. Add your Mac's address here if it changes.
  allowedDevOrigins: ["192.168.68.102", "192.168.*.*", "10.*.*.*", "*.local"],
  async headers() {
    return [{ source: "/:path*", headers: security }];
  },
};

export default nextConfig;
