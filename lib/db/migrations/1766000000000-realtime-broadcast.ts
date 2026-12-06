import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * แจ้ง webchat ผ่าน Supabase Realtime (Broadcast, private channel "inbox") เมื่อข้อมูลเปลี่ยน
 *
 * ส่งแค่ "สัญญาณ" ว่าห้องไหนเปลี่ยน ({ userId }) ไม่ส่งเนื้อหาข้อความ
 * client ได้รับแล้วดึงข้อมูลผ่าน API ของ Next.js เหมือนเดิม ข้อมูลแชทจึงยังผ่าน backend เท่านั้น
 *
 * realtime.send() เขียนลง realtime.messages ใน transaction เดียวกัน
 * Realtime จะส่งออกหลัง commit แล้ว client ที่ดึงข้อมูลตามสัญญาณจึงเห็นข้อมูลใหม่แน่นอน
 *
 * Postgres ที่ไม่มี schema realtime (เช่น docker ตอน dev/test) trigger จะไม่ทำอะไร
 */
export class RealtimeBroadcast1766000000000 implements MigrationInterface {
  name = "RealtimeBroadcast1766000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION webchat_broadcast_change() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF to_regprocedure('realtime.send(jsonb,text,text,boolean)') IS NOT NULL THEN
          PERFORM realtime.send(
            jsonb_build_object('userId', NEW.user_id),
            TG_ARGV[0],
            'inbox',
            true
          );
        END IF;
        RETURN NULL;
      END
      $$
    `);

    await queryRunner.query(`DROP TRIGGER IF EXISTS messages_broadcast ON messages`);
    await queryRunner.query(`
      CREATE TRIGGER messages_broadcast
        AFTER INSERT ON messages
        FOR EACH ROW EXECUTE FUNCTION webchat_broadcast_change('message')
    `);

    await queryRunner.query(`DROP TRIGGER IF EXISTS conversations_broadcast ON conversations`);
    await queryRunner.query(`
      CREATE TRIGGER conversations_broadcast
        AFTER INSERT OR UPDATE ON conversations
        FOR EACH ROW EXECUTE FUNCTION webchat_broadcast_change('conversation')
    `);

    // ให้เฉพาะ token role authenticated (ออกโดย /api/realtime/token) subscribe channel "inbox" ได้
    await queryRunner.query(`
      DO $$
      BEGIN
        IF to_regclass('realtime.messages') IS NOT NULL THEN
          DROP POLICY IF EXISTS webchat_inbox_receive ON realtime.messages;
          CREATE POLICY webchat_inbox_receive ON realtime.messages
            FOR SELECT TO authenticated
            USING (realtime.topic() = 'inbox' AND extension = 'broadcast');
        END IF;
      END
      $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF to_regclass('realtime.messages') IS NOT NULL THEN
          DROP POLICY IF EXISTS webchat_inbox_receive ON realtime.messages;
        END IF;
      END
      $$
    `);
    await queryRunner.query(`DROP TRIGGER IF EXISTS conversations_broadcast ON conversations`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS messages_broadcast ON messages`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS webchat_broadcast_change()`);
  }
}
