"use client";

import Image from "next/image";
import { useState } from "react";
import { lineEmojiImageUrl, splitLineEmojis } from "@/lib/line-emoji";
import type { LineEmoji } from "@/lib/types";

type MessageTextProps = {
  text: string;
  emojis?: LineEmoji[];
};

/** ข้อความใน bubble แทนคำแทน LINE emoji เช่น "(love)" ด้วยรูป */
export function MessageText({ text, emojis }: MessageTextProps) {
  if (!emojis?.length) return text;

  return splitLineEmojis(text, emojis).map((segment, i) =>
    segment.type === "text" ? segment.text : <LineEmojiImage key={i} {...segment} />,
  );
}

function LineEmojiImage({ alt, productId, emojiId }: { alt: string; productId: string; emojiId: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return alt;

  return (
    <Image
      // ไม่ผ่าน Image Optimization: รูปเล็กมากและมีหลายตัวต่อข้อความ
      unoptimized
      src={lineEmojiImageUrl({ productId, emojiId })}
      alt={alt}
      title={alt}
      width={24}
      height={24}
      className="inline-block size-6 align-bottom"
      onError={() => setFailed(true)}
    />
  );
}
