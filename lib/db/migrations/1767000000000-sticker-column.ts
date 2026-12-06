import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * เก็บ id ของสติกเกอร์ LINE ({ packageId, stickerId, animated }) เพื่อแสดงรูปสติกเกอร์ในแชท
 * nullable: ข้อความประเภทอื่นและสติกเกอร์ที่บันทึกไว้ก่อนหน้านี้ไม่มีค่า (UI แสดง [สติกเกอร์] แทน)
 */
export class StickerColumn1767000000000 implements MigrationInterface {
  name = "StickerColumn1767000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS sticker JSONB`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE messages DROP COLUMN IF EXISTS sticker`);
  }
}
