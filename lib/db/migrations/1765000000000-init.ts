import type { MigrationInterface, QueryRunner } from "typeorm";

export class Init1765000000000 implements MigrationInterface {
  name = "Init1765000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS conversations (
        user_id         TEXT PRIMARY KEY,
        display_name    TEXT NOT NULL,
        picture_url     TEXT,
        last_message    TEXT NOT NULL DEFAULT '',
        last_direction  TEXT NOT NULL DEFAULT 'in' CHECK (last_direction IN ('in', 'out')),
        last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        unread          INTEGER NOT NULL DEFAULT 0
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS conversations_last_message_at_idx
        ON conversations (last_message_at DESC)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id          TEXT PRIMARY KEY,
        user_id     TEXT NOT NULL REFERENCES conversations(user_id) ON DELETE CASCADE,
        direction   TEXT NOT NULL CHECK (direction IN ('in', 'out')),
        kind        TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'sticker', 'image')),
        text        TEXT NOT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS messages_user_created_idx
        ON messages (user_id, created_at)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS webhook_events (
        event_id     TEXT PRIMARY KEY,
        received_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    // ชั้นป้องกันที่สองต่อจากการปิด Data API ของ Supabase (ไม่สร้าง policy = role anon/authenticated อ่านเขียนไม่ได้)
    await queryRunner.query(`ALTER TABLE conversations  ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE messages       ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS webhook_events`);
    await queryRunner.query(`DROP TABLE IF EXISTS messages`);
    await queryRunner.query(`DROP TABLE IF EXISTS conversations`);
  }
}
