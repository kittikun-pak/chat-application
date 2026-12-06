"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { stickerImageUrls } from "@/lib/sticker";
import type { Sticker } from "@/lib/types";

type StickerImageProps = {
  sticker: Sticker;
  /** แสดงเมื่อโหลดรูปไม่ได้ทุก URL */
  fallback: ReactNode;
};

/** รูปสติกเกอร์ LINE ลอง URL ตามลำดับ ถ้าไม่ขึ้นเลยแสดง fallback */
export function StickerImage({ sticker, fallback }: StickerImageProps) {
  const urls = stickerImageUrls(sticker);
  const [attempt, setAttempt] = useState(0);

  if (attempt >= urls.length) return fallback;

  return (
    <Image
      // ไม่ผ่าน Image Optimization: รูปเล็กอยู่แล้ว และต้องเก็บ animation ของ APNG ไว้
      unoptimized
      key={urls[attempt]}
      src={urls[attempt]}
      alt="สติกเกอร์"
      width={120}
      height={120}
      className="size-30 object-contain"
      onError={() => setAttempt((n) => n + 1)}
    />
  );
}
