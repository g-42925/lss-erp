import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: false,
  // Registrasi SW ditangani components/PWAInstaller.tsx (satu jalur registrasi).
  register: false,
  cacheStartUrl: true,
  dynamicStartUrl: true,
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  // /~offline adalah dokumen cadangan saat navigasi gagal offline.
  fallbacks: { document: "/~offline" },
  // true = aturan di bawah ditambahkan ke cache default plugin (halaman
  // network-first, aset _next/static cache-first, RSC, font, gambar).
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    runtimeCaching: [
      {
        // API tidak pernah dilayani dari cache: data offline disimpan di IndexedDB
        // dan dikirim lewat endpoint sync, jadi respons lama tidak boleh menutupinya.
        urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
        handler: "NetworkOnly",
        method: "GET",
        options: { cacheName: "api" },
      },
    ],
  },
});

const nextConfig: NextConfig = {
  turbopack: {},
  output: 'standalone',
  allowedDevOrigins: ["*.vercel.run", "192.168.1.29"],
  outputFileTracingRoot: __dirname,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: "wooden-plum-woodpecker.myfilebase.com",
      },
    ],
  },
};

export default withPWA(nextConfig);
