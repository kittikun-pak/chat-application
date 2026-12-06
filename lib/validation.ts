import { MAX_MESSAGE_LENGTH } from "./constants";

/** LINE userId: "U" ตามด้วย hex 32 ตัว */
const LINE_USER_ID = /^U[0-9a-f]{32}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isLineUserId(value: unknown): value is string {
  return typeof value === "string" && LINE_USER_ID.test(value);
}

export type SendMessageInput = {
  /** UUID ที่ browser สร้างไว้ตอนแสดงแบบ optimistic ใช้เป็น message id และ X-Line-Retry-Key */
  id: string;
  userId: string;
  text: string;
};

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseSendMessage(body: unknown, newId: () => string): ValidationResult<SendMessageInput> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "body ต้องเป็น JSON object" };
  const { id, userId, text } = body as Record<string, unknown>;

  if (!isLineUserId(userId)) return { ok: false, error: "userId ไม่ถูกต้อง" };
  if (typeof text !== "string") return { ok: false, error: "text ต้องเป็น string" };
  const trimmed = text.trim();
  if (trimmed.length === 0) return { ok: false, error: "text ต้องไม่ว่าง" };
  if (Array.from(trimmed).length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: `text ยาวได้ไม่เกิน ${MAX_MESSAGE_LENGTH} ตัวอักษร` };
  }
  if (id !== undefined && (typeof id !== "string" || !UUID.test(id))) {
    return { ok: false, error: "id ต้องเป็น UUID" };
  }

  return { ok: true, value: { id: (id as string | undefined) ?? newId(), userId, text: trimmed } };
}

/** แปลง query `after` เป็น epoch ms คืน undefined ถ้าไม่ได้ส่งมา และ null ถ้ารูปแบบผิด */
export function parseAfter(raw: string | null): number | undefined | null {
  if (raw === null || raw === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
