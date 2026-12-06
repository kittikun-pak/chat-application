import "server-only";
import type { EntityManager } from "typeorm";
import { getDataSource } from "@/lib/db/data-source";
import { ConversationRepository } from "@/lib/repositories/conversation-repository";
import { MessageRepository } from "@/lib/repositories/message-repository";
import { WebhookEventRepository } from "@/lib/repositories/webhook-event-repository";
import { messagePreview } from "@/lib/chat-format";
import type { Conversation, LineUser, Message } from "@/lib/types";

export type Repositories = {
  conversations: ConversationRepository;
  messages: MessageRepository;
  webhookEvents: WebhookEventRepository;
};

/** รัน work ใน transaction เดียว โดย repository ทุกตัวใช้ connection เดียวกัน */
export type RunInTransaction = <T>(work: (repos: Repositories) => Promise<T>) => Promise<T>;

export function createRepositories(manager: EntityManager): Repositories {
  return {
    conversations: new ConversationRepository(manager),
    messages: new MessageRepository(manager),
    webhookEvents: new WebhookEventRepository(manager),
  };
}

export class ChatService {
  constructor(
    private readonly repos: Repositories,
    private readonly transaction: RunInTransaction,
  ) {}

  listConversations(): Promise<Conversation[]> {
    return this.repos.conversations.listRecent();
  }

  conversationExists(userId: string): Promise<boolean> {
    return this.repos.conversations.exists(userId);
  }

  listMessages(userId: string, after?: number): Promise<Message[]> {
    return this.repos.messages.listByUser(userId, after);
  }

  findMessage(id: string): Promise<Message | null> {
    return this.repos.messages.find(id);
  }

  markRead(userId: string): Promise<void> {
    return this.repos.conversations.markRead(userId);
  }

  updateProfile(user: LineUser): Promise<void> {
    return this.repos.conversations.updateProfile(user);
  }

  /** ลบ webhook event id ที่เก่ากว่า 1 วัน (LINE ไม่ส่งซ้ำนานขนาดนั้น) */
  pruneWebhookEvents(now = Date.now()): Promise<void> {
    return this.repos.webhookEvents.deleteOlderThan(new Date(now - 86_400_000));
  }

  /**
   * บันทึกข้อความขาเข้าจาก LINE
   * คืน false ถ้า webhook event นี้เคยประมวลผลแล้ว (redelivery) ซึ่งจะไม่แตะข้อมูลใด ๆ
   */
  receiveMessage(user: LineUser, webhookEventId: string, message: Message): Promise<boolean> {
    return this.transaction(async ({ conversations, messages, webhookEvents }) => {
      if (!(await webhookEvents.markProcessed(webhookEventId))) return false;

      const at = new Date(message.createdAt);
      await conversations.ensure(user, at);
      if (await messages.add(message)) {
        await conversations.touch(message.userId, messagePreview(message), "in", at, { incrementUnread: true });
      }
      return true;
    });
  }

  /** บันทึกข้อความที่ push ไปหา LINE สำเร็จแล้ว */
  recordOutgoing(message: Message): Promise<void> {
    return this.transaction(async ({ conversations, messages }) => {
      if (await messages.add(message)) {
        await conversations.touch(message.userId, messagePreview(message), "out", new Date(message.createdAt), {
          incrementUnread: false,
        });
      }
    });
  }
}

export async function getChatService(): Promise<ChatService> {
  const dataSource = await getDataSource();
  return new ChatService(createRepositories(dataSource.manager), (work) =>
    dataSource.transaction((manager) => work(createRepositories(manager))),
  );
}
