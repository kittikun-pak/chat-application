import type { Message } from "./types";

const GROUP_WINDOW_MS = 2 * 60 * 1000;

export type ThreadItem = {
  message: Message;
  /** bubble แรกของกลุ่ม (คนเดียวกันพูดติดกันภายใน 2 นาที) */
  firstInGroup: boolean;
  /** bubble สุดท้ายของกลุ่ม แสดงเวลาใต้ bubble นี้ */
  lastInGroup: boolean;
};

export function groupMessages(messages: Message[]): ThreadItem[] {
  return messages.map((message, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const sameAsPrev =
      prev !== undefined &&
      prev.direction === message.direction &&
      message.createdAt - prev.createdAt <= GROUP_WINDOW_MS;
    const sameAsNext =
      next !== undefined &&
      next.direction === message.direction &&
      next.createdAt - message.createdAt <= GROUP_WINDOW_MS;
    return { message, firstInGroup: !sameAsPrev, lastInGroup: !sameAsNext };
  });
}

const timeFormatter = new Intl.DateTimeFormat("th-TH", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Bangkok",
});

export function formatTime(epochMs: number): string {
  return timeFormatter.format(epochMs);
}

const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" });
const dayLabelFormatter = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

/** "2026-12-05" ตามเวลาไทย */
export function dayKey(epochMs: number): string {
  return dayKeyFormatter.format(epochMs);
}

/** "วันนี้", "เมื่อวาน" หรือ "3 ธันวาคม 2569" เทียบกับ nowMs */
export function formatDayLabel(epochMs: number, nowMs: number): string {
  const key = dayKey(epochMs);
  if (key === dayKey(nowMs)) return "วันนี้";
  if (key === dayKey(nowMs - 86_400_000)) return "เมื่อวาน";
  return dayLabelFormatter.format(epochMs);
}

const shortDateFormatter = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Bangkok",
});

/** เวลาในรายชื่อแชท: วันนี้ "14:05", เมื่อวาน "เมื่อวาน", เก่ากว่านั้น "3 ธ.ค." */
export function formatListTime(epochMs: number, nowMs: number): string {
  const key = dayKey(epochMs);
  if (key === dayKey(nowMs)) return formatTime(epochMs);
  if (key === dayKey(nowMs - 86_400_000)) return "เมื่อวาน";
  return shortDateFormatter.format(epochMs);
}

const KIND_PREVIEW: Record<Message["kind"], string> = {
  text: "",
  sticker: "[สติกเกอร์]",
  image: "[รูปภาพ]",
};

/** ข้อความสั้น ๆ ที่ใช้เป็น lastMessage ในรายชื่อแชท */
export function messagePreview(message: Pick<Message, "kind" | "text">): string {
  return message.kind === "text" ? message.text : KIND_PREVIEW[message.kind];
}
