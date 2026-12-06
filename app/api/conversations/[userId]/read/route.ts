import type { NextRequest } from "next/server";
import { getChatService } from "@/lib/services/chat-service";
import { isLineUserId } from "@/lib/validation";

export async function POST(_request: NextRequest, ctx: RouteContext<"/api/conversations/[userId]/read">) {
  const { userId } = await ctx.params;
  if (!isLineUserId(userId)) {
    return Response.json({ error: "userId ไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const chat = await getChatService();
    await chat.markRead(userId);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("POST read failed", error);
    return Response.json({ error: "internal error" }, { status: 500 });
  }
}
