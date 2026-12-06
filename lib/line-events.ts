import type { webhook } from "@line/bot-sdk";
import type { LineEmoji, Message, Sticker } from "./types";

/** ข้อความประเภทที่ยังไม่รองรับ แสดงเป็นข้อความแทน */
const UNSUPPORTED_LABEL: Record<string, string> = {
  video: "[วิดีโอ]",
  audio: "[เสียง]",
  file: "[ไฟล์]",
  location: "[ตำแหน่ง]",
};

export type IncomingMessage = {
  webhookEventId: string;
  message: Message;
};

/**
 * แปลง webhook event เป็นข้อความขาเข้า
 * คืน null ถ้าไม่ใช่ message event จากแชท 1:1 (group/room อยู่นอกขอบเขต)
 *
 * createdAt ใช้เวลาที่ server ได้รับ (receivedAt) ไม่ใช่ event.timestamp เพื่อให้ลำดับ created_at
 * ตรงกับลำดับที่บันทึกลงฐานข้อมูล polling แบบ `after` จึงไม่พลาดข้อความที่ LINE ส่งซ้ำมาช้า
 */
export function toIncomingMessage(event: webhook.Event, receivedAt: number): IncomingMessage | null {
  if (event.type !== "message") return null;
  if (event.source?.type !== "user" || !event.source.userId) return null;

  const { message } = event as webhook.MessageEvent;
  const base = {
    id: message.id,
    userId: event.source.userId,
    direction: "in" as const,
    createdAt: receivedAt,
  };

  let parsed: Message;
  switch (message.type) {
    case "text": {
      const content = message as webhook.TextMessageContent;
      const emojis = toLineEmojis(content.emojis);
      parsed = { ...base, kind: "text", text: content.text, ...(emojis && { emojis }) };
      break;
    }
    case "sticker": {
      const sticker = toSticker(message as webhook.StickerMessageContent);
      parsed = { ...base, kind: "sticker", text: "", ...(sticker && { sticker }) };
      break;
    }
    case "image":
      parsed = { ...base, kind: "image", text: "" };
      break;
    default:
      parsed = { ...base, kind: "text", text: UNSUPPORTED_LABEL[message.type] ?? `[${message.type}]` };
  }

  return { webhookEventId: event.webhookEventId, message: parsed };
}

const ANIMATED_STICKER_TYPES = new Set<string>(["ANIMATION", "ANIMATION_SOUND"]);

/** คืน null ถ้า payload ไม่มี packageId/stickerId (UI จะแสดง [สติกเกอร์] แทน) */
function toSticker(content: webhook.StickerMessageContent): Sticker | null {
  const { packageId, stickerId, stickerResourceType } = content;
  if (typeof packageId !== "string" || !packageId || typeof stickerId !== "string" || !stickerId) return null;
  return { packageId, stickerId, animated: ANIMATED_STICKER_TYPES.has(stickerResourceType) };
}

/** คืน null ถ้าไม่มี LINE emoji ที่รูปแบบถูกต้องเลย */
function toLineEmojis(emojis: webhook.Emoji[] | undefined): LineEmoji[] | null {
  if (!Array.isArray(emojis)) return null;
  const valid = emojis
    .filter(
      (e) =>
        Number.isInteger(e?.index) &&
        Number.isInteger(e?.length) &&
        typeof e.productId === "string" &&
        e.productId !== "" &&
        typeof e.emojiId === "string" &&
        e.emojiId !== "",
    )
    .map(({ index, length, productId, emojiId }) => ({ index, length, productId, emojiId }));
  return valid.length > 0 ? valid : null;
}
