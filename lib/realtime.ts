import "server-only";
import { createHmac } from "node:crypto";
import type { RealtimeAccess } from "./types";

/** อายุ token ที่ client ใช้ subscribe Supabase Realtime */
export const REALTIME_TOKEN_TTL_SECONDS = 60 * 60;

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

/** เซ็น JWT แบบ HS256 ด้วย JWT secret ของโปรเจกต์ Supabase */
export function signJwt(payload: Record<string, unknown>, secret: string): string {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify(payload));
  const signature = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${signature}`;
}

/** คืนข้อมูลที่ client ใช้ต่อ Realtime หรือ enabled: false ถ้ายังไม่ได้ตั้งค่า env (client จะ polling แทน) */
export function getRealtimeAccess(now = Date.now()): RealtimeAccess {
  const url = process.env.SUPABASE_URL;
  const apiKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.SUPABASE_JWT_SECRET;
  if (!url || !apiKey || !secret) return { enabled: false };

  const iat = Math.floor(now / 1000);
  const exp = iat + REALTIME_TOKEN_TTL_SECONDS;
  const token = signJwt({ role: "authenticated", aud: "authenticated", sub: "webchat", iat, exp }, secret);
  return { enabled: true, url: url.replace(/\/+$/, ""), apiKey, token, expiresAt: exp * 1000 };
}
