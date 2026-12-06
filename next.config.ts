import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ไม่ให้ bundler พยายาม bundle TypeORM และ optional driver ของมัน (pg อยู่ในรายการ default แล้ว)
  serverExternalPackages: ["typeorm"],
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // รูปโปรไฟล์จาก LINE Get Profile API
    remotePatterns: [
      { protocol: "https", hostname: "profile.line-scdn.net" },
      { protocol: "https", hostname: "sprofile.line-scdn.net" },
      // QR code เพิ่มเพื่อน LINE OA
      { protocol: "https", hostname: "qr-official.line.me", pathname: "/gs/M_235jxsgj_GW.png", search: "?oat_content=qr" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
