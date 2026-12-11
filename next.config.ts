import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the Next.js dev "N" button — it covers the phone buy bar while testing. (Never shown in production.)
  devIndicators: false,
  // Let phones/tablets on the same Wi-Fi use the dev server (e.g. http://192.168.68.102:3000).
  // Dev only — production ignores this. Add your Mac's address here if it changes.
  allowedDevOrigins: ["192.168.68.102", "192.168.*.*", "10.*.*.*", "*.local"],
};

export default nextConfig;
