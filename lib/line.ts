import "server-only";
import { HTTPFetchError, messagingApi, validateSignature } from "@line/bot-sdk";
import type { LineUser } from "./types";

function requireEnv(name: "LINE_CHANNEL_SECRET" | "LINE_CHANNEL_ACCESS_TOKEN"): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} ยังไม่ได้ตั้งค่า`);
  return value;
}

let client: messagingApi.MessagingApiClient | undefined;

function getClient(): messagingApi.MessagingApiClient {
  client ??= new messagingApi.MessagingApiClient({
    channelAccessToken: requireEnv("LINE_CHANNEL_ACCESS_TOKEN"),
  });
  return client;
}

/** ตรวจ x-line-signature ด้วย HMAC-SHA256 ของ raw body (ต้องเป็น body ก่อน parse JSON) */
export function verifySignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  return validateSignature(rawBody, requireEnv("LINE_CHANNEL_SECRET"), signature);
}

/** ดึงชื่อและรูปของ user คืน null ถ้าดึงไม่ได้ (เช่น user บล็อก OA แล้ว) */
export async function getProfile(userId: string): Promise<LineUser | null> {
  try {
    const profile = await getClient().getProfile(userId);
    return { userId, displayName: profile.displayName, pictureUrl: profile.pictureUrl };
  } catch (error) {
    console.error("LINE getProfile failed", userId, error);
    return null;
  }
}

export class LinePushError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "LinePushError";
  }
}

/**
 * ส่งข้อความหา user ด้วย Push API
 * retryKey (UUID) ทำให้ส่งซ้ำได้อย่างปลอดภัย LINE จะไม่ส่งซ้ำถ้า key เดิมเคยสำเร็จแล้ว (ตอบ 409)
 */
export async function pushText(userId: string, text: string, retryKey: string): Promise<void> {
  try {
    await getClient().pushMessage({ to: userId, messages: [{ type: "text", text }] }, retryKey);
  } catch (error) {
    if (error instanceof HTTPFetchError) {
      if (error.status === 409) return; // retry key นี้ส่งสำเร็จไปแล้ว
      throw new LinePushError(`LINE push failed: ${error.status} ${error.body}`, error.status);
    }
    throw new LinePushError(error instanceof Error ? error.message : "LINE push failed");
  }
}
