import { connection } from "next/server";
import { getChatService } from "@/lib/services/chat-service";

export async function GET() {
  // ข้อมูลเปลี่ยนทุก request ห้าม prerender ตอน build
  await connection();
  try {
    const chat = await getChatService();
    return Response.json(await chat.listConversations(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/conversations failed", error);
    return Response.json({ error: "internal error" }, { status: 500 });
  }
}
