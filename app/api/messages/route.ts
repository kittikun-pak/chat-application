import type { NextRequest } from "next/server";
import { LinePushError, pushText } from "@/lib/line";
import { getChatService } from "@/lib/services/chat-service";
import type { Message } from "@/lib/types";
import { parseSendMessage } from "@/lib/validation";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }

  const parsed = parseSendMessage(body, () => crypto.randomUUID());
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const { id, userId, text } = parsed.value;

  try {
    const chat = await getChatService();

    // ส่งได้เฉพาะ user ที่เคยทักเข้ามาแล้ว
    if (!(await chat.conversationExists(userId))) {
      return Response.json({ error: "ไม่พบ conversation ของ userId นี้" }, { status: 404 });
    }

    // กด "ลองอีกครั้ง" หลังจากที่ครั้งก่อนสำเร็จไปแล้ว (แต่ response หลุด) ไม่ต้องส่งซ้ำ
    const existing = await chat.findMessage(id);
    if (existing) {
      if (existing.userId !== userId || existing.direction !== "out") {
        return Response.json({ error: "id ซ้ำกับข้อความอื่น" }, { status: 409 });
      }
      return Response.json(existing, { status: 200 });
    }

    await pushText(userId, text, id);

    const message: Message = { id, userId, direction: "out", kind: "text", text, createdAt: Date.now() };
    await chat.recordOutgoing(message);
    return Response.json(message, { status: 201 });
  } catch (error) {
    if (error instanceof LinePushError) {
      console.error("LINE push failed", error);
      return Response.json({ error: "ส่งข้อความไปที่ LINE ไม่สำเร็จ" }, { status: 502 });
    }
    console.error("POST /api/messages failed", error);
    return Response.json({ error: "internal error" }, { status: 500 });
  }
}
