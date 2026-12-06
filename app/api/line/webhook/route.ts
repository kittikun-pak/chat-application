import { after, type NextRequest } from "next/server";
import type { webhook } from "@line/bot-sdk";
import { getProfile, verifySignature } from "@/lib/line";
import { toIncomingMessage } from "@/lib/line-events";
import { getChatService } from "@/lib/services/chat-service";
import type { LineUser } from "@/lib/types";

const FALLBACK_NAME = "ผู้ใช้ LINE";

export async function POST(request: NextRequest) {
  // ต้องใช้ raw body ในการตรวจ signature ก่อน parse JSON
  const rawBody = await request.text();
  if (!verifySignature(rawBody, request.headers.get("x-line-signature"))) {
    return Response.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: webhook.CallbackRequest;
  try {
    body = JSON.parse(rawBody) as webhook.CallbackRequest;
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }

  // ปุ่ม Verify ใน LINE Developers Console ส่ง events ว่างมา
  const events = body.events ?? [];
  if (events.length === 0) return new Response(null, { status: 200 });

  try {
    const chat = await getChatService();
    const receivedAt = Date.now();
    const knownUsers = new Set<string>();

    for (const [index, event] of events.entries()) {
      // + index เพื่อให้หลาย event ใน request เดียวเรียงตามลำดับที่ส่งมา
      const incoming = toIncomingMessage(event, receivedAt + index);
      if (!incoming) continue;

      const { userId } = incoming.message;
      let user: LineUser = { userId, displayName: FALLBACK_NAME };
      if (await chat.conversationExists(userId)) {
        knownUsers.add(userId);
      } else {
        user = (await getProfile(userId)) ?? user;
      }

      await chat.receiveMessage(user, incoming.webhookEventId, incoming.message);
    }

    // งานที่ไม่ต้องเสร็จก่อนตอบ LINE
    after(async () => {
      for (const userId of knownUsers) {
        const profile = await getProfile(userId);
        if (profile) await chat.updateProfile(profile);
      }
      await chat.pruneWebhookEvents();
    });

    return new Response(null, { status: 200 });
  } catch (error) {
    // ตอบ 500 เพื่อให้ LINE ส่งซ้ำ (ถ้าเปิด redelivery) event ที่บันทึกแล้วจะถูกข้ามด้วย webhook_events
    console.error("LINE webhook failed", error);
    return Response.json({ error: "internal error" }, { status: 500 });
  }
}
