import "server-only";
import { LessThan, type EntityManager, type Repository } from "typeorm";
import { WebhookEventSchema, type WebhookEventEntity } from "@/lib/db/entities";

export class WebhookEventRepository {
  private readonly repo: Repository<WebhookEventEntity>;

  constructor(manager: EntityManager) {
    this.repo = manager.getRepository(WebhookEventSchema);
  }

  /** คืน false ถ้า event นี้เคยถูกประมวลผลแล้ว (LINE ส่งซ้ำ) */
  async markProcessed(eventId: string): Promise<boolean> {
    const result = await this.repo
      .createQueryBuilder()
      .insert()
      .values({ eventId })
      .orIgnore()
      .returning(["event_id"])
      .execute();
    return result.raw.length > 0;
  }

  async deleteOlderThan(date: Date): Promise<void> {
    await this.repo.delete({ receivedAt: LessThan(date) });
  }
}
