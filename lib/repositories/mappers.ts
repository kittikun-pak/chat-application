import type { ConversationEntity, MessageEntity } from "@/lib/db/entities";
import type { Conversation, Message } from "@/lib/types";

/** แปลง entity (Date, null) เป็น type ที่ API/UI ใช้ (epoch ms, undefined) */
export function toConversation(entity: ConversationEntity): Conversation {
  return {
    userId: entity.userId,
    displayName: entity.displayName,
    pictureUrl: entity.pictureUrl ?? undefined,
    lastMessage: entity.lastMessage,
    lastDirection: entity.lastDirection,
    lastMessageAt: entity.lastMessageAt.getTime(),
    unread: entity.unread,
  };
}

export function toMessage(entity: MessageEntity): Message {
  return {
    id: entity.id,
    userId: entity.userId,
    direction: entity.direction,
    kind: entity.kind,
    text: entity.text,
    ...(entity.sticker && { sticker: entity.sticker }),
    ...(entity.emojis && { emojis: entity.emojis }),
    createdAt: entity.createdAt.getTime(),
  };
}
