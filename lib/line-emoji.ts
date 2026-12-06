import type { LineEmoji } from "./types";

export type TextSegment =
  | { type: "text"; text: string }
  | { type: "emoji"; alt: string; productId: string; emojiId: string };

/**
 * แยกข้อความที่มี LINE emoji เป็นช่วงข้อความกับช่วงอีโมจิ
 *
 * LINE ส่ง text ที่มีคำแทนอีโมจิ เช่น "สวัสดี(love)" พร้อม emojis ที่บอก index/length ของคำแทน
 * เอกสาร LINE ไม่ได้ระบุว่า index นับแบบ UTF-16 หรือ code point จึงลองทั้งสองแบบ
 * และรับเฉพาะตำแหน่งที่ชี้ไปที่คำแทนในวงเล็บจริง ๆ ตำแหน่งที่ไม่ตรงจะเหลือเป็นข้อความธรรมดา
 */
export function splitLineEmojis(text: string, emojis: readonly LineEmoji[] | undefined): TextSegment[] {
  const ranges = (emojis ?? [])
    .map((emoji) => {
      const range = locate(text, emoji.index, emoji.length);
      return range && { ...range, emoji };
    })
    .filter((r) => r !== null)
    .sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const { start, end, emoji } of ranges) {
    if (start < cursor) continue; // ทับกับอันก่อนหน้า
    if (start > cursor) segments.push({ type: "text", text: text.slice(cursor, start) });
    segments.push({ type: "emoji", alt: text.slice(start, end), productId: emoji.productId, emojiId: emoji.emojiId });
    cursor = end;
  }
  if (cursor < text.length || segments.length === 0) segments.push({ type: "text", text: text.slice(cursor) });
  return segments;
}

/** คืนช่วง [start, end) แบบ UTF-16 ของคำแทนอีโมจิ หรือ null ถ้า index/length ไม่ได้ชี้ไปที่ "(...)" */
function locate(text: string, index: number, length: number): { start: number; end: number } | null {
  if (!Number.isInteger(index) || !Number.isInteger(length) || index < 0 || length < 2) return null;

  if (isPlaceholder(text.slice(index, index + length))) return { start: index, end: index + length };

  const points = Array.from(text);
  const candidate = points.slice(index, index + length).join("");
  if (isPlaceholder(candidate)) {
    const start = points.slice(0, index).join("").length;
    return { start, end: start + candidate.length };
  }
  return null;
}

function isPlaceholder(s: string): boolean {
  return s.length >= 2 && s.startsWith("(") && s.endsWith(")");
}

/** รูป LINE emoji บน CDN ของ LINE (ไม่ใช่ API ทางการ UI ต้องแสดงคำแทนเมื่อโหลดไม่ได้) */
export function lineEmojiImageUrl(emoji: Pick<LineEmoji, "productId" | "emojiId">): string {
  return `https://stickershop.line-scdn.net/sticonshop/v1/sticon/${encodeURIComponent(emoji.productId)}/android/${encodeURIComponent(emoji.emojiId)}.png`;
}
