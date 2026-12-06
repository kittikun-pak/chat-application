import "server-only";
import type { EntityManager, Repository } from "typeorm";
import { ConversationSchema, type ConversationEntity } from "@/lib/db/entities";
import type { Conversation, LineUser } from "@/lib/types";
import { toConversation } from "./mappers";

export class ConversationRepository {
  private readonly repo: Repository<ConversationEntity>;

  constructor(manager: EntityManager) {
    this.repo = manager.getRepository(ConversationSchema);
  }

  async listRecent(): Promise<Conversation[]> {
    const rows = await this.repo.find({ order: { lastMessageAt: "DESC" } });
    return rows.map(toConversation);
  }

  async find(userId: string): Promise<Conversation | null> {
    const row = await this.repo.findOneBy({ userId });
    return row ? toConversation(row) : null;
  }

  exists(userId: string): Promise<boolean> {
    return this.repo.existsBy({ userId });
  }

  /** สร้างแถวถ้ายังไม่มี (ถ้ามีแล้วไม่แตะ) */
  async ensure(user: LineUser, at: Date): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .insert()
      .values({
        userId: user.userId,
        displayName: user.displayName,
        pictureUrl: user.pictureUrl ?? null,
        lastMessage: "",
        lastDirection: "in",
        lastMessageAt: at,
        unread: 0,
      })
      .orIgnore()
      .execute();
  }

  async updateProfile(user: LineUser): Promise<void> {
    await this.repo.update(
      { userId: user.userId },
      { displayName: user.displayName, pictureUrl: user.pictureUrl ?? null },
    );
  }

  /** อัปเดตข้อความล่าสุด และถ้าเป็นขาเข้าให้เพิ่ม unread แบบ atomic ในคำสั่งเดียว */
  async touch(
    userId: string,
    preview: string,
    direction: "in" | "out",
    at: Date,
    { incrementUnread }: { incrementUnread: boolean },
  ): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update()
      .set({
        lastMessage: preview,
        lastDirection: direction,
        lastMessageAt: at,
        ...(incrementUnread ? { unread: () => "unread + 1" } : {}),
      })
      .where("user_id = :userId", { userId })
      .execute();
  }

  async markRead(userId: string): Promise<void> {
    await this.repo.update({ userId }, { unread: 0 });
  }
}
