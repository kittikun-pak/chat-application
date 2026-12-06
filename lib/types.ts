export type LineUser = {
  userId: string;
  displayName: string;
  pictureUrl?: string;
};

export type MessageKind = "text" | "sticker" | "image";

/** สติกเกอร์ LINE (packageId + stickerId จาก webhook) */
export type Sticker = {
  packageId: string;
  stickerId: string;
  /** true = แบบเคลื่อนไหว (stickerResourceType ANIMATION / ANIMATION_SOUND) */
  animated: boolean;
};

/** ตำแหน่ง LINE emoji ใน text (text มีคำแทน เช่น "(love)" ตรง index/length นี้) */
export type LineEmoji = {
  index: number;
  length: number;
  productId: string;
  emojiId: string;
};

export type MessageStatus = "sending" | "sent" | "failed";

export type Message = {
  id: string;
  userId: string;
  /** in = จาก LINE user, out = จาก webchat */
  direction: "in" | "out";
  kind: MessageKind;
  text: string;
  /** มีเฉพาะ kind "sticker" ที่รู้ id (ข้อความเก่าก่อน migration StickerColumn ไม่มี) */
  sticker?: Sticker;
  /** มีเฉพาะข้อความ text ขาเข้าที่มี LINE emoji */
  emojis?: LineEmoji[];
  /** epoch ms */
  createdAt: number;
  /** ใช้กับข้อความขาออกเท่านั้น */
  status?: MessageStatus;
};

export type Conversation = LineUser & {
  lastMessage: string;
  lastDirection: "in" | "out";
  lastMessageAt: number;
  unread: number;
};

/** ข้อมูลที่ client ใช้ต่อ Supabase Realtime (GET /api/realtime/token) */
export type RealtimeAccess =
  | { enabled: false }
  | {
      enabled: true;
      /** https://<project-ref>.supabase.co */
      url: string;
      /** publishable (anon) key ใช้ระบุโปรเจกต์ ไม่มีสิทธิ์อ่านข้อมูล (ตารางเปิด RLS ไม่มี policy) */
      apiKey: string;
      /** JWT role authenticated อายุสั้น ใช้ผ่าน RLS policy ของ channel "inbox" */
      token: string;
      /** epoch ms */
      expiresAt: number;
    };
