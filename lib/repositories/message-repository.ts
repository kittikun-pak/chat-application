import "server-only";
import { MoreThan, type EntityManager, type Repository } from "typeorm";
import { MessageSchema, type MessageEntity } from "@/lib/db/entities";
import type { Message } from "@/lib/types";
import { toMessage } from "./mappers";

const PAGE_SIZE = 500;

export class MessageRepository {
  private readonly repo: Repository<MessageEntity>;

  constructor(manager: EntityManager) {
    this.repo = manager.getRepository(MessageSchema);
  }

  /**
   * ไม่ส่ง after = ข้อความล่าสุด 500 ข้อความ
   * ส่ง after (epoch ms) = เฉพาะข้อความที่ created_at มากกว่านั้น ใช้ตอน polling
   * ผลลัพธ์เรียงเก่าไปใหม่เสมอ
   */
  async listByUser(userId: string, after?: number): Promise<Message[]> {
    if (after === undefined) {
      const rows = await this.repo.find({
        where: { userId },
        order: { createdAt: "DESC" },
        take: PAGE_SIZE,
      });
      return rows.reverse().map(toMessage);
    }
    const rows = await this.repo.find({
      where: { userId, createdAt: MoreThan(new Date(after)) },
      order: { createdAt: "ASC" },
      take: PAGE_SIZE,
    });
    return rows.map(toMessage);
  }

  async find(id: string): Promise<Message | null> {
    const row = await this.repo.findOneBy({ id });
    return row ? toMessage(row) : null;
  }

  /** คืน false ถ้ามีข้อความ id นี้อยู่แล้ว (ไม่บันทึกซ้ำ) */
  async add(message: Message): Promise<boolean> {
    const result = await this.repo
      .createQueryBuilder()
      .insert()
      .values({
        id: message.id,
        userId: message.userId,
        direction: message.direction,
        kind: message.kind,
        text: message.text,
        sticker: message.sticker ?? null,
        emojis: message.emojis ?? null,
        createdAt: new Date(message.createdAt),
      })
      .orIgnore()
      .returning(["id"])
      .execute();
    return result.raw.length > 0;
  }
}
