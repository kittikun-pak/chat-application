import { EntitySchema } from "typeorm";
import type { LineEmoji, Sticker } from "@/lib/types";

/**
 * Entities เขียนด้วย EntitySchema (ไม่ใช้ decorator) เพื่อให้ใช้ไฟล์เดียวกันได้ทั้งใน Next.js และ TypeORM CLI
 * คอลัมน์ใน DB เป็น snake_case ส่วน property เป็น camelCase
 */

export type ConversationEntity = {
  userId: string;
  displayName: string;
  pictureUrl: string | null;
  lastMessage: string;
  lastDirection: "in" | "out";
  lastMessageAt: Date;
  unread: number;
};

export type MessageEntity = {
  id: string;
  userId: string;
  direction: "in" | "out";
  kind: "text" | "sticker" | "image";
  text: string;
  sticker: Sticker | null;
  emojis: LineEmoji[] | null;
  createdAt: Date;
  conversation?: ConversationEntity;
};

export type WebhookEventEntity = {
  eventId: string;
  receivedAt: Date;
};

export const ConversationSchema = new EntitySchema<ConversationEntity>({
  name: "Conversation",
  tableName: "conversations",
  columns: {
    userId: { name: "user_id", type: "text", primary: true },
    displayName: { name: "display_name", type: "text" },
    pictureUrl: { name: "picture_url", type: "text", nullable: true },
    lastMessage: { name: "last_message", type: "text", default: "" },
    lastDirection: { name: "last_direction", type: "text", default: "in" },
    lastMessageAt: { name: "last_message_at", type: "timestamptz" },
    unread: { type: "int", default: 0 },
  },
});

export const MessageSchema = new EntitySchema<MessageEntity>({
  name: "Message",
  tableName: "messages",
  columns: {
    id: { type: "text", primary: true },
    userId: { name: "user_id", type: "text" },
    direction: { type: "text" },
    kind: { type: "text", default: "text" },
    text: { type: "text" },
    sticker: { type: "jsonb", nullable: true },
    emojis: { type: "jsonb", nullable: true },
    createdAt: { name: "created_at", type: "timestamptz" },
  },
  relations: {
    // ไม่ได้ใช้ load relation แค่ประกาศ FK ให้ metadata ตรงกับ schema
    conversation: {
      type: "many-to-one",
      target: "Conversation",
      joinColumn: { name: "user_id", referencedColumnName: "userId" },
      onDelete: "CASCADE",
    },
  },
});

export const WebhookEventSchema = new EntitySchema<WebhookEventEntity>({
  name: "WebhookEvent",
  tableName: "webhook_events",
  columns: {
    eventId: { name: "event_id", type: "text", primary: true },
    receivedAt: { name: "received_at", type: "timestamptz", createDate: true },
  },
});

export const entities = [ConversationSchema, MessageSchema, WebhookEventSchema];
