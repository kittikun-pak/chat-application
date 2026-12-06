import { connection } from "next/server";
import { getRealtimeAccess } from "@/lib/realtime";

export async function GET() {
  // token มีวันหมดอายุ ต้องออกใหม่ทุก request ห้าม prerender ตอน build
  await connection();
  return Response.json(getRealtimeAccess(), { headers: { "Cache-Control": "no-store" } });
}
