import type { Sticker } from "./types";

const STICKER_CDN = "https://stickershop.line-scdn.net/stickershop/v1/sticker";

/**
 * URL รูปสติกเกอร์บน CDN ของ LINE เรียงตามลำดับที่ควรลอง (ตัวแรกไม่ขึ้นค่อยลองตัวถัดไป)
 * แบบเคลื่อนไหวเป็น APNG ถ้าโหลดไม่ได้จะใช้รูปนิ่งแทน
 *
 * CDN นี้ไม่ใช่ API ทางการของ LINE path อาจเปลี่ยนได้ UI ต้องมีทางแสดงผลสำรองเสมอ
 */
export function stickerImageUrls(sticker: Pick<Sticker, "stickerId" | "animated">): string[] {
  const id = encodeURIComponent(sticker.stickerId);
  const still = `${STICKER_CDN}/${id}/android/sticker.png`;
  return sticker.animated ? [`${STICKER_CDN}/${id}/iPhone/sticker_animation@2x.png`, still] : [still];
}
