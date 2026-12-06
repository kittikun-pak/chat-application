import type { Message } from "./types";

/** สัญญาณจาก trigger ใน DB (ดู migration RealtimeBroadcast) บอกแค่ว่าห้องไหนเปลี่ยน */
export type InboxEvent = { type: "message" | "conversation"; userId: string };

/** แปลง payload ของ broadcast เป็น InboxEvent คืน null ถ้ารูปแบบไม่ถูกต้อง */
export function parseInboxEvent(type: InboxEvent["type"], payload: unknown): InboxEvent | null {
  if (typeof payload !== "object" || payload === null) return null;
  const { userId } = payload as { userId?: unknown };
  return typeof userId === "string" && userId !== "" ? { type, userId } : null;
}

/** งานของ event ที่ key เดียวกันจะไม่ซ้อนกัน: conversation ทั้งหมดใช้ key เดียว, message แยกตามห้อง */
export function inboxEventKey(event: InboxEvent): string {
  return event.type === "conversation" ? "conversation" : `message:${event.userId}`;
}

export type Coalescer<T> = {
  dispatch(event: T): void;
  /** หยุดรันรอบซ้ำที่ค้างอยู่ (งานที่กำลังรันจะทำจนจบ) */
  dispose(): void;
};

/**
 * เรียก handler ต่อ event โดยงานที่ key เดียวกันไม่ซ้อนกัน
 * ถ้ามี event ใหม่ระหว่างที่งานของ key นั้นกำลังรัน จะรันซ้ำอีกรอบเดียวตอนจบ (ด้วย event ล่าสุด)
 * error จาก handler ถูกกลืนไว้ เพราะผู้เรียกจัดการ error ของตัวเอง
 */
export function createCoalescer<T>(key: (event: T) => string, handler: (event: T) => Promise<void> | void): Coalescer<T> {
  let disposed = false;
  /** key ที่กำลังรันอยู่ → event ที่รอรันรอบถัดไป (undefined = ไม่มี) */
  const running = new Map<string, { next: T | undefined }>();

  async function run(k: string, event: T): Promise<void> {
    const state = { next: undefined as T | undefined };
    running.set(k, state);
    try {
      await handler(event);
    } catch {
      // ผู้เรียกจัดการ error ของตัวเอง
    }
    running.delete(k);
    if (state.next !== undefined && !disposed) await run(k, state.next);
  }

  return {
    dispatch(event) {
      if (disposed) return;
      const k = key(event);
      const state = running.get(k);
      if (state) state.next = event;
      else void run(k, event);
    },
    dispose() {
      disposed = true;
    },
  };
}

/** รวมข้อความจาก server เข้ากับที่มีอยู่ ตัดตัวซ้ำด้วย id (ตัวใหม่ทับ) แล้วเรียงตามเวลา */
export function mergeById(current: Message[], incoming: Message[]): Message[] {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.createdAt - b.createdAt);
}

/** ขอ token ใหม่เมื่อเหลืออายุน้อยกว่านี้ (accessToken ถูกเรียกทุก heartbeat ~25 วิ) */
export const TOKEN_REFRESH_MARGIN_MS = 5 * 60_000;

export function tokenNeedsRefresh(expiresAt: number, now: number): boolean {
  return expiresAt - now < TOKEN_REFRESH_MARGIN_MS;
}

/** https://<ref>.supabase.co → wss://<ref>.supabase.co/realtime/v1 */
export function realtimeEndpoint(projectUrl: string): string {
  const endpoint = new URL("/realtime/v1", projectUrl);
  endpoint.protocol = endpoint.protocol.replace(/^http/, "ws");
  return endpoint.toString();
}
