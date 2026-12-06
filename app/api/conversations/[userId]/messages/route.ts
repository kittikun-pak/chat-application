import type { NextRequest } from "next/server";
import { getChatService } from "@/lib/services/chat-service";
import { isLineUserId, parseAfter } from "@/lib/validation";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/conversations/[userId]/messages">) {
  const { userId } = await ctx.params;
  if (!isLineUserId(userId)) {
    return Response.json({ error: "userId ไม่ถูกต้อง" }, { status: 400 });
  }
  const after = parseAfter(request.nextUrl.searchParams.get("after"));
  if (after === null) {
    return Response.json({ error: "after ต้องเป็น epoch ms" }, { status: 400 });
  }

  try {
    const chat = await getChatService();
    const messages = await chat.listMessages(userId, after);
    return Response.json(messages, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET messages failed", error);
    return Response.json({ error: "internal error" }, { status: 500 });
  }
}
