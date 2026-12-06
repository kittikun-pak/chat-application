import "server-only";
import { DataSource } from "typeorm";
import { buildDataSourceOptions } from "./options";

const globalForDb = globalThis as unknown as { __dataSource?: Promise<DataSource> };

/**
 * DataSource singleton เก็บ promise ไว้ใน globalThis เพื่อไม่ให้สร้าง connection pool ใหม่ทุก request
 * และทุกครั้งที่ hot reload ตอน dev
 */
export function getDataSource(): Promise<DataSource> {
  if (!globalForDb.__dataSource) {
    // pool เล็กต่อ instance เพราะมี Supavisor (transaction pooler) อยู่ข้างหน้าแล้ว
    const dataSource = new DataSource(buildDataSourceOptions(process.env.DATABASE_URL, { max: 5 }));
    globalForDb.__dataSource = dataSource.initialize().catch((error: unknown) => {
      // ให้ request ถัดไปลองต่อใหม่ แทนที่จะค้าง promise ที่ล้มไว้ตลอด
      globalForDb.__dataSource = undefined;
      throw error;
    });
  }
  return globalForDb.__dataSource;
}
