/**
 * ทดสอบกับ Postgres จริง รันเมื่อมี TEST_DATABASE_URL เท่านั้น เช่น
 *   docker run -d --rm -e POSTGRES_PASSWORD=postgres -p 54329:5432 postgres:17-alpine
 *   TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:54329/postgres npm test
 * ตารางจะถูกสร้างใหม่ด้วย migration ทุกครั้ง ห้ามชี้ไปที่ฐานข้อมูลจริง
 */
import { DataSource } from "typeorm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildDataSourceOptions } from "@/lib/db/options";
import { ChatService, createRepositories } from "@/lib/services/chat-service";
import type { Message } from "@/lib/types";

vi.mock("@/lib/db/data-source", () => ({ getDataSource: vi.fn() }));

const url = process.env.TEST_DATABASE_URL;
const USER = { userId: `U${"d".repeat(32)}`, displayName: "Somchai" };

describe.skipIf(!url)("database (Postgres)", () => {
  let ds: DataSource;
  let chat: ChatService;

  beforeAll(async () => {
    ds = await new DataSource(buildDataSourceOptions(url)).initialize();
    await ds.query("DROP TABLE IF EXISTS webhook_events, messages, conversations, migrations CASCADE");
    await ds.runMigrations();
    chat = new ChatService(createRepositories(ds.manager), (work) =>
      ds.transaction((manager) => work(createRepositories(manager))),
    );
  });

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await ds.query("TRUNCATE webhook_events, messages, conversations");
  });

  const msg = (id: string, direction: "in" | "out", createdAt: number, text = id): Message => ({
    id,
    userId: USER.userId,
    direction,
    kind: "text",
    text,
    createdAt,
  });

  it("markProcessed returns false for an event id it has seen", async () => {
    const { webhookEvents } = createRepositories(ds.manager);
    await expect(webhookEvents.markProcessed("evt-1")).resolves.toBe(true);
    await expect(webhookEvents.markProcessed("evt-1")).resolves.toBe(false);
  });

  it("stores incoming and outgoing messages and keeps unread/last message right", async () => {
    await chat.receiveMessage(USER, "evt-1", msg("in-1", "in", 1_000));
    await chat.receiveMessage(USER, "evt-2", msg("in-2", "in", 2_000));
    // ส่งซ้ำ (redelivery) ต้องไม่เพิ่ม unread
    await chat.receiveMessage(USER, "evt-2", msg("in-2", "in", 2_000));

    let [conversation] = await chat.listConversations();
    expect(conversation).toMatchObject({ ...USER, unread: 2, lastMessage: "in-2", lastDirection: "in", lastMessageAt: 2_000 });

    await chat.recordOutgoing(msg("out-1", "out", 3_000, "สวัสดีค่ะ"));
    [conversation] = await chat.listConversations();
    expect(conversation).toMatchObject({ unread: 2, lastMessage: "สวัสดีค่ะ", lastDirection: "out" });

    await chat.markRead(USER.userId);
    [conversation] = await chat.listConversations();
    expect(conversation.unread).toBe(0);

    expect((await chat.listMessages(USER.userId)).map((m) => m.id)).toEqual(["in-1", "in-2", "out-1"]);
    expect((await chat.listMessages(USER.userId, 1_000)).map((m) => m.id)).toEqual(["in-2", "out-1"]);
  });

  it("rolls back the conversation when storing the message fails", async () => {
    const failing = new ChatService(createRepositories(ds.manager), (work) =>
      ds.transaction((manager) => {
        const repos = createRepositories(manager);
        repos.messages.add = async () => {
          throw new Error("insert failed");
        };
        return work(repos);
      }),
    );

    await expect(failing.receiveMessage(USER, "evt-x", msg("m", "in", 1_000))).rejects.toThrow("insert failed");
    expect(await chat.listConversations()).toEqual([]);
    // event id ต้องไม่ถูกบันทึกด้วย เพื่อให้ LINE ส่งซ้ำแล้วประมวลผลได้
    await expect(createRepositories(ds.manager).webhookEvents.markProcessed("evt-x")).resolves.toBe(true);
  });

  it("stores the sticker of a sticker message", async () => {
    const sticker = { packageId: "446", stickerId: "1988", animated: true };
    await chat.receiveMessage(USER, "evt-s", { ...msg("st-1", "in", 1_000, ""), kind: "sticker", sticker });
    await chat.receiveMessage(USER, "evt-t", msg("tx-1", "in", 2_000));
    const [stored, text] = await chat.listMessages(USER.userId);
    expect(stored).toMatchObject({ id: "st-1", kind: "sticker", sticker });
    expect(text).not.toHaveProperty("sticker");
  });

  it("stores LINE emoji positions of a text message", async () => {
    const emojis = [{ index: 6, length: 6, productId: "5ac1bfd5040ab15980c9b435", emojiId: "001" }];
    await chat.receiveMessage(USER, "evt-e", { ...msg("em-1", "in", 1_000, "สวัสดี(love)"), emojis });
    const [stored] = await chat.listMessages(USER.userId);
    expect(stored).toMatchObject({ text: "สวัสดี(love)", emojis });
  });

  it("prunes webhook events older than a day", async () => {
    await ds.query(`INSERT INTO webhook_events (event_id, received_at) VALUES ('old', now() - interval '2 days'), ('new', now())`);
    await chat.pruneWebhookEvents();
    const rows: { event_id: string }[] = await ds.query("SELECT event_id FROM webhook_events");
    expect(rows.map((r) => r.event_id)).toEqual(["new"]);
  });
});
