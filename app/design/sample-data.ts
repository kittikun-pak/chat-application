import type { Conversation, Message } from "@/lib/types";

/** ข้อมูลตัวอย่างสำหรับหน้า /design เท่านั้น ไม่ใช่ข้อมูลจริงจาก LINE */

// 5 ธ.ค. 2026 10:00 เวลาไทย
const BASE = Date.UTC(2026, 11, 5, 3, 0);
const min = (n: number) => BASE + n * 60_000;

/** "ตอนนี้" ของข้อมูลตัวอย่าง (10:50) ใช้คำนวณ "วันนี้" และ "เมื่อวาน" */
export const SAMPLE_NOW = min(50);

export const sampleConversations: (Conversation & { timeLabel: string })[] = [
  {
    userId: "U-sample-1",
    displayName: "สมชาย ใจดี",
    lastMessage: "สินค้ายังมีอยู่ไหมครับ",
    lastDirection: "in",
    lastMessageAt: min(45),
    unread: 2,
    timeLabel: "10:45",
  },
  {
    userId: "U-sample-2",
    displayName: "Malee Rattanakorn",
    lastMessage: "ได้รับของแล้ว ขอบคุณค่ะ",
    lastDirection: "in",
    lastMessageAt: min(-50),
    unread: 0,
    timeLabel: "09:10",
  },
  {
    userId: "U-sample-3",
    displayName: "ร้านกาแฟปากซอย",
    lastMessage: "ส่งเลขพัสดุให้แล้วนะคะ",
    lastDirection: "out",
    lastMessageAt: min(-1000),
    unread: 0,
    timeLabel: "เมื่อวาน",
  },
];

export const sampleThreads: Record<string, Message[]> = {
  "U-sample-1": [
    { id: "m1", userId: "U-sample-1", direction: "in", kind: "text", text: "สวัสดีครับ", createdAt: min(40) },
    {
      id: "m2",
      userId: "U-sample-1",
      direction: "in",
      kind: "text",
      text: "สนใจเสื้อรุ่นที่โพสต์เมื่อวานครับ ไซซ์ L",
      createdAt: min(41),
    },
    {
      id: "m3",
      userId: "U-sample-1",
      direction: "in",
      kind: "sticker",
      text: "",
      sticker: { packageId: "446", stickerId: "1988", animated: false },
      createdAt: min(41),
    },
    {
      id: "m4",
      userId: "U-sample-1",
      direction: "out",
      kind: "text",
      text: "สวัสดีค่ะ ไซซ์ L ยังมีค่ะ\nสีขาวกับสีกรมท่า สนใจสีไหนคะ",
      createdAt: min(43),
      status: "sent",
    },
    {
      id: "m5",
      userId: "U-sample-1",
      direction: "in",
      kind: "text",
      text: "สินค้ายังมีอยู่ไหมครับ",
      createdAt: min(45),
    },
  ],
  "U-sample-2": [
    {
      id: "m6",
      userId: "U-sample-2",
      direction: "out",
      kind: "text",
      text: "พัสดุจัดส่งแล้วค่ะ เลขติดตาม TH0123456789",
      createdAt: min(-1440),
      status: "sent",
    },
    {
      id: "m7",
      userId: "U-sample-2",
      direction: "in",
      kind: "text",
      text: "ได้รับของแล้ว ขอบคุณค่ะ",
      createdAt: min(-50),
    },
  ],
  "U-sample-3": [
    {
      id: "m8",
      userId: "U-sample-3",
      direction: "out",
      kind: "text",
      text: "ส่งเลขพัสดุให้แล้วนะคะ",
      createdAt: min(-1000),
      status: "sent",
    },
  ],
};
