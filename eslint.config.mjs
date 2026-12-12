import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Artefak yang di-generate next-pwa saat build, bukan kode sumber:
    "public/sw.js",
    "public/workbox-*.js",
    "public/worker-*.js",
    "public/swe-worker-*.js",
    "public/fallback-*.js",
    // Skrip probe/patch sekali pakai di root repo, bukan bagian aplikasi:
    "check_*.js",
    "check-*.js",
    "test*.js",
    "test*.ts",
    "fix-*.js",
    "patch_*.js",
    "prisma-test.ts",
  ]),
  {
    rules: {
      // 78 file sudah memilih keluar dari aturan ini per file
      // (/* eslint-disable @typescript-eslint/no-explicit-any */). Sisa pemakaian
      // any tetap terlihat sebagai warning tanpa memblokir lint/CI.
      "@typescript-eslint/no-explicit-any": "warn",
      // react-hook-form menyimpan ref internal dan meneruskannya ke handleSubmit.
      // Aturan React Compiler ini menandai pola yang sah tersebut, dan hanya
      // muncul di 3 dari 81 pemakaian handleSubmit di repo ini.
      "react-hooks/refs": "off",
    },
  },
]);

export default eslintConfig;
