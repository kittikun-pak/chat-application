import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * เก็บตำแหน่ง LINE emoji ของข้อความ text ([{ index, length, productId, emojiId }])
 * text ยังเก็บคำแทน เช่น "(love)" ไว้เหมือนเดิม ใช้เป็นข้อความสำรองและข้อความล่าสุดในรายชื่อแชท
 */
export class LineEmojiColumn1768000000000 implements MigrationInterface {
  name = "LineEmojiColumn1768000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS emojis JSONB`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE messages DROP COLUMN IF EXISTS emojis`);
  }
}
