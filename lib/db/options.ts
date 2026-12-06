import type { DataSourceOptions } from "typeorm";
import { entities } from "./entities";
import { Init1765000000000 } from "./migrations/1765000000000-init";
import { RealtimeBroadcast1766000000000 } from "./migrations/1766000000000-realtime-broadcast";
import { StickerColumn1767000000000 } from "./migrations/1767000000000-sticker-column";
import { LineEmojiColumn1768000000000 } from "./migrations/1768000000000-line-emoji-column";

/** ตัวเลือกที่ใช้ร่วมกันระหว่างแอป (data-source.ts) และ TypeORM CLI (cli-data-source.ts) */
export function buildDataSourceOptions(url: string | undefined, extra?: { max?: number }): DataSourceOptions {
  if (!url) {
    throw new Error("DATABASE_URL (หรือ DIRECT_URL สำหรับ migration) ยังไม่ได้ตั้งค่า");
  }
  const isLocal = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
  return {
    type: "postgres",
    url,
    entities,
    migrations: [Init1765000000000, RealtimeBroadcast1766000000000, StickerColumn1767000000000, LineEmojiColumn1768000000000],
    synchronize: false,
    logging: false,
    // Supabase บังคับ SSL ส่วน Postgres ในเครื่อง (docker) ไม่มี
    ssl: isLocal ? false : { rejectUnauthorized: false },
    extra,
  };
}
