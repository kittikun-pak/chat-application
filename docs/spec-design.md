# Design: Webchat ↔ LINE Official Account

> เอกสารออกแบบสำหรับแบบทดสอบ Webchat — เว็บแชทที่รับส่งข้อความกับผู้ใช้ผ่าน LINE Official Account (LINE OA)

## 1. Requirements

| # | Requirement | วิธีตอบโจทย์ในงานนี้ |
|---|---|---|
| R1 | ใช้ Next.js + TypeScript | Next.js 16 (App Router) + TypeScript ซึ่งตั้งไว้แล้วในโปรเจกต์ |
| R2 | ส่งข้อความผ่าน webchat ไปหา LINE OA ได้ | Webchat เรียก Route Handler ฝั่ง server แล้ว server ส่งต่อด้วย LINE Messaging API (Push Message) ในนามของ OA |
| R3 | รับข้อความที่ส่งมาจาก LINE OA ได้ | LINE ส่ง Webhook มาที่ `/api/line/webhook` แล้วระบบบันทึกข้อความลงฐานข้อมูลก่อนแสดงบน webchat |
| R4 | เก็บโค้ดบน GitHub แบบ public | push repo นี้ขึ้น GitHub แบบ public (ห้าม commit secret) |
| R5 | Host บน Vercel | Deploy จาก GitHub ไป Vercel และตั้งค่า Environment Variables บน Vercel |
| E3 | เห็นว่า User ที่ส่งมาคือใคร และเลือก User เพื่อตอบกลับได้ | แสดงรายชื่อ conversation พร้อมชื่อและรูปโปรไฟล์ (ดึงจาก LINE Get Profile API) คลิกเลือก User แล้วตอบกลับเฉพาะคนนั้น |

### การตีความโจทย์

Webchat คือ **หน้าจอของแอดมิน/เจ้าหน้าที่ (agent console)** ของ LINE OA:

- ผู้ใช้ทั่วไปทักข้อความหา LINE OA จากแอป LINE → ข้อความไปขึ้นใน webchat
- แอดมินเลือกผู้ใช้ใน webchat แล้วพิมพ์ตอบ → ผู้ใช้ได้รับข้อความในแอป LINE จาก OA

"ส่งข้อความไปยัง LINE OA" และ "รับข้อความจาก LINE OA" จึงหมายถึงการรับส่งข้อความระหว่าง webchat กับห้องแชทของ OA ทั้งสองทิศทาง

## 2. Architecture

```
┌──────────────┐   Push API   ┌───────────────────┐  Webhook (POST)  ┌──────────────────────────┐
│ LINE User    │◀─────────────│ LINE Platform     │─────────────────▶│ Next.js on Vercel        │
│ (LINE app)   │─────────────▶│ (Messaging API)   │◀─────────────────│                          │
└──────────────┘  ส่งข้อความหา OA └───────────────────┘  Push / Profile  │  /api/line/webhook       │
                                                                     │  /api/conversations      │
                                                                     │  /api/messages           │
                                                                     └───────────┬──────────────┘
                                                                                 │ read / write
                                                                     ┌───────────▼──────────────┐
                                                                     │ PostgreSQL (Supabase)    │
                                                                     └───────────▲──────────────┘
                                                                                 │ Realtime Broadcast ("inbox")
                                                                                 │ + ดึงข้อมูลผ่าน /api/*
                                                                     ┌───────────┴──────────────┐
                                                                     │ Webchat UI (Browser)     │
                                                                     └──────────────────────────┘
```

### Flow 1 — LINE User → Webchat (รับข้อความ)

1. ผู้ใช้ส่งข้อความหา OA ในแอป LINE
2. LINE Platform ส่ง `POST /api/line/webhook` พร้อม header `x-line-signature`
3. Server ตรวจ signature ด้วย HMAC-SHA256 จาก `LINE_CHANNEL_SECRET` ถ้าไม่ผ่านตอบ `401`
4. ทุก event ที่เป็น `message` (type `text`):
   - ถ้ายังไม่มีข้อมูล user นี้ ให้เรียก `GET https://api.line.me/v2/bot/profile/{userId}` เพื่อเอา `displayName` และ `pictureUrl` แล้วเก็บไว้
   - บันทึกข้อความ (`direction: "in"`) และอัปเดต `lastMessage`, `lastMessageAt`, `unread += 1` ของ conversation
5. ตอบ `200` ให้เร็ว (LINE ต้องการ response ภายในไม่กี่วินาที) งานที่ไม่จำเป็นต้องเสร็จก่อนตอบ เช่นการรีเฟรชโปรไฟล์ ใช้ `after()` จาก `next/server`
6. Trigger ใน DB ส่งสัญญาณ `{ userId }` ผ่าน Supabase Realtime (private channel `inbox`) หลัง commit แล้ว Webchat ดึงข้อความใหม่ผ่าน `GET /api/conversations/{userId}/messages?after=` ทันที

### Flow 2 — Webchat → LINE User (ส่ง/ตอบกลับ)

1. แอดมินเลือก conversation แล้วพิมพ์ข้อความ
2. Browser เรียก `POST /api/messages` ด้วย `{ userId, text }`
3. Server เรียก `POST https://api.line.me/v2/bot/message/push` ด้วย `LINE_CHANNEL_ACCESS_TOKEN`
4. ถ้าสำเร็จ บันทึกข้อความ (`direction: "out"`) แล้วส่งข้อความที่บันทึกแล้วกลับไป
5. UI แสดงข้อความแบบ optimistic ตั้งแต่ตอนกดส่ง ถ้า push ล้มเหลวให้ขึ้นสถานะ error พร้อมปุ่มส่งใหม่

> **ทำไมใช้ Push ไม่ใช้ Reply:** reply token ใช้ได้ครั้งเดียวและหมดอายุเร็ว แอดมินอาจตอบช้า จึงใช้ Push API ซึ่งส่งหา `userId` ได้ทุกเมื่อ (มีโควตาตามแพ็กเกจของ OA)

## 3. Technology Choices

| ส่วน | เลือก | เหตุผล |
|---|---|---|
| Framework | Next.js 16 App Router, Route Handlers | ตามโจทย์ โดย API และ UI อยู่ใน repo เดียว deploy บน Vercel ได้ทันที |
| LINE SDK | `@line/bot-sdk` | มี type ของ webhook event, `validateSignature` และ client สำหรับ push/profile |
| Storage | PostgreSQL ของ Supabase | Vercel เป็น serverless จึงเก็บข้อมูลใน memory ไม่ได้ ข้อมูลแชทเป็น relational (user 1 คนมีหลายข้อความ) จึงเหมาะกับ SQL, query ตามเวลาและเรียงลำดับได้ตรง ๆ, Supabase มี free tier, มี Table Editor/SQL Editor บนเว็บ และต่อจาก DBeaver ได้ |
| ORM / Data access | **TypeORM** (driver `pg`) + **Repository pattern** ต่อผ่าน Supavisor **transaction pooler** (port `6543`) | Route Handler เรียกข้อมูลผ่าน repository เท่านั้น ไม่เขียน SQL หรือเรียก TypeORM ตรง ๆ ทำให้ logic ฐานข้อมูลอยู่ที่เดียว ทดสอบ/mock ง่าย; TypeORM parameterize query ให้ กัน SQL injection; มี migration สำหรับจัดการ schema; ใช้ pooler เพื่อไม่ให้ connection เต็มเมื่อ Vercel Functions เปิดหลาย instance (`pg` ใช้ unnamed prepared statement จึงทำงานกับ transaction mode ได้); **ไม่ใช้ `supabase-js` อ่าน/เขียนข้อมูล** เพราะทุกการเข้าถึงข้อมูลต้องผ่าน Next.js backend เท่านั้น ส่วน publishable key ใช้กับ Realtime อย่างเดียว (ดูหัวข้อ Security) |
| Entity definition | `EntitySchema` (ไม่ใช้ decorator `@Entity`) | ไม่ต้องพึ่ง `experimentalDecorators` / `emitDecoratorMetadata` / `reflect-metadata` ซึ่ง compiler ของ Next.js (SWC/Turbopack) รองรับไม่เต็มที่ และไฟล์เดียวกันใช้ได้ทั้งใน Next.js และ TypeORM CLI |
| Realtime | **Supabase Realtime Broadcast** (`@supabase/realtime-js`) private channel `inbox` ส่งแค่สัญญาณ `{ userId }` จาก DB trigger แล้ว client ดึงข้อมูลผ่าน API; polling ทุก 2 วินาทีเป็นทางสำรองตอนยังไม่ต่อ/หลุด | Vercel Functions ถือ WebSocket ค้างไว้ไม่ได้ จึงให้ Supabase ถือ connection แทน ไม่ต้องเพิ่มบริการใหม่และยัง deploy บน Vercel ได้; ยิงจาก trigger (`realtime.send`) จึงไม่ต้องแก้ route และส่งหลัง commit เสมอ; ไม่ส่งเนื้อหาข้อความทาง Realtime เพื่อให้ข้อมูลแชทผ่าน backend อย่างเดียว |
| Styling | Tailwind CSS v4 | ตั้งไว้แล้วในโปรเจกต์ |

## 4. Data Model (PostgreSQL)

```ts
// lib/types.ts
export type LineUser = {
  userId: string;
  displayName: string;
  pictureUrl?: string;
};

export type Message = {
  id: string;              // LINE message id (ขาเข้า) หรือ uuid ที่ browser สร้าง (ขาออก)
  userId: string;
  direction: "in" | "out"; // in = จาก LINE user, out = จาก webchat
  kind: "text" | "sticker" | "image";
  text: string;
  sticker?: { packageId: string; stickerId: string; animated: boolean }; // เฉพาะ kind "sticker"
  emojis?: { index: number; length: number; productId: string; emojiId: string }[]; // LINE emoji ใน text
  createdAt: number;       // epoch ms ตามเวลาที่ server บันทึก
  status?: "sending" | "sent" | "failed"; // ใช้ฝั่ง UI กับข้อความขาออกเท่านั้น
};

export type Conversation = LineUser & {
  lastMessage: string;
  lastDirection: "in" | "out"; // ใช้แสดง "คุณ: " นำหน้าข้อความล่าสุด
  lastMessageAt: number;
  unread: number;
};
```

### Schema

ตารางทั้งหมดสร้างด้วย TypeORM migration (`lib/db/migrations/<timestamp>-init.ts`) ซึ่งใน `up()` รัน SQL ด้านล่างผ่าน `queryRunner.query()` และ `down()` ลบตารางทิ้ง (ตั้ง `synchronize: false` เสมอ เพื่อไม่ให้ TypeORM แก้ schema เองตอนรันจริง)

```sql
CREATE TABLE IF NOT EXISTS conversations (
  user_id         TEXT PRIMARY KEY,                -- LINE userId
  display_name    TEXT NOT NULL,
  picture_url     TEXT,
  last_message    TEXT NOT NULL DEFAULT '',
  last_direction  TEXT NOT NULL DEFAULT 'in' CHECK (last_direction IN ('in', 'out')),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  unread          INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS conversations_last_message_at_idx
  ON conversations (last_message_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id          TEXT PRIMARY KEY,                    -- LINE message id (ขาเข้า) หรือ uuid (ขาออก)
  user_id     TEXT NOT NULL REFERENCES conversations(user_id) ON DELETE CASCADE,
  direction   TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  kind        TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'sticker', 'image')),
  text        TEXT NOT NULL,
  sticker     JSONB,       -- { packageId, stickerId, animated } (migration StickerColumn)
  emojis      JSONB,       -- ตำแหน่ง LINE emoji ใน text (migration LineEmojiColumn)
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_user_created_idx
  ON messages (user_id, created_at);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id     TEXT PRIMARY KEY,                   -- webhookEventId จาก LINE
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ชั้นป้องกันที่สองต่อจากการปิด Data API (ดูหัวข้อ Security)
ALTER TABLE conversations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
```

| Table | เก็บอะไร |
|---|---|
| `conversations` | `LineUser` + `lastMessage`, `lastMessageAt`, `unread` หนึ่งแถวต่อ user; index `last_message_at DESC` ใช้เรียงรายชื่อแชทล่าสุดขึ้นก่อน |
| `messages` | ข้อความทั้งหมด; index `(user_id, created_at)` ใช้ดึงประวัติแชทของ user และดึงเฉพาะข้อความใหม่ (`created_at > after`) |
| `webhook_events` | กันการประมวลผลซ้ำเมื่อ LINE ส่ง webhook ซ้ำ (redelivery) — ลบแถวที่เก่ากว่า 1 วันได้ตอนรับ webhook (ใน `after()`) |

### Data Access Layer (TypeORM + Repository)

```
Route Handler (app/api/*)
   │  เรียกเฉพาะ service / repository — ห้าม import typeorm หรือ entity ตรง ๆ
   ▼
lib/services/chat-service.ts        # use case ที่เขียนหลายตารางใน transaction เดียว
   │
   ▼
lib/repositories/*-repository.ts    # คลาสละ 1 ตาราง ห่อ TypeORM Repository, คืนค่าเป็น type จาก lib/types.ts
   │
   ▼
lib/db/data-source.ts               # TypeORM DataSource (singleton) → Supabase Postgres
```

**Entities** (`lib/db/entities.ts`) — ใช้ `EntitySchema` map คอลัมน์ `snake_case` เป็น property `camelCase`

```ts
export type ConversationEntity = {
  userId: string; displayName: string; pictureUrl: string | null;
  lastMessage: string; lastMessageAt: Date; unread: number;
};

export const ConversationSchema = new EntitySchema<ConversationEntity>({
  name: "Conversation",
  tableName: "conversations",
  columns: {
    userId:        { name: "user_id", type: "text", primary: true },
    displayName:   { name: "display_name", type: "text" },
    pictureUrl:    { name: "picture_url", type: "text", nullable: true },
    lastMessage:   { name: "last_message", type: "text", default: "" },
    lastMessageAt: { name: "last_message_at", type: "timestamptz" },
    unread:        { type: "int", default: 0 },
  },
});
// MessageSchema (relation many-to-one → Conversation) และ WebhookEventSchema เขียนแบบเดียวกัน
```

**DataSource** (`lib/db/data-source.ts`)

- `type: "postgres"`, `url: process.env.DATABASE_URL`, `entities: [...]`, `synchronize: false`, `logging: false`, `ssl: { rejectUnauthorized: false }`, `extra: { max: 5 }` (pool เล็กต่อ instance เพราะมี pooler ของ Supabase อยู่แล้ว)
- เป็น singleton: เก็บ promise ของ `dataSource.initialize()` ไว้ใน `globalThis` เพื่อไม่ให้สร้าง connection ซ้ำทุก request และทุกครั้งที่ hot reload ตอน dev
- export `getDataSource(): Promise<DataSource>` ให้ repository/service เรียกใช้

**Repositories** — รับ `EntityManager` ใน constructor (ค่าเริ่มต้นคือ `dataSource.manager`) เพื่อให้ใช้ใน transaction เดียวกันได้ และแปลง `Date` เป็น epoch ms ก่อนคืนค่า

| Repository | Method | ทำอะไร (TypeORM) |
|---|---|---|
| `WebhookEventRepository` | `markProcessed(eventId): Promise<boolean>` | `createQueryBuilder().insert().values({ eventId }).orIgnore().returning("event_id")` → คืน `false` ถ้าไม่ได้แถวกลับมา (เคยประมวลผลแล้ว ให้ข้าม) |
| | `deleteOlderThan(date)` | `delete({ receivedAt: LessThan(date) })` ใช้ใน `after()` |
| `ConversationRepository` | `listRecent(): Promise<Conversation[]>` | `find({ order: { lastMessageAt: "DESC" } })` |
| | `exists(userId)` | `exists({ where: { userId } })` ใช้ validate ก่อนส่งข้อความ |
| | `ensure(user: LineUser)` | `insert().orIgnore()` สร้างแถวถ้ายังไม่มี |
| | `touch(userId, text, at, { incrementUnread })` | `update()` `lastMessage`, `lastMessageAt` และถ้าเป็นขาเข้า `increment({ userId }, "unread", 1)` (atomic ที่ระดับ row) |
| | `markRead(userId)` | `update({ userId }, { unread: 0 })` |
| `MessageRepository` | `listByUser(userId, after?)` | `find({ where: { userId, createdAt: MoreThan(after) }, order: { createdAt: "ASC" }, take: 500 })` |
| | `add(message)` | `insert().orIgnore()` (กันข้อความ id ซ้ำ) |

**Service** (`lib/services/chat-service.ts`) — งานที่เขียนหลายตารางต้องอยู่ใน `dataSource.transaction(async (manager) => { ... })` โดยสร้าง repository ด้วย `manager` ตัวนั้น เพื่อไม่ให้ `conversations` กับ `messages` ไม่ตรงกัน (transaction pooler รองรับ เพราะทั้ง transaction ใช้ connection เดียวกัน)

- `receiveMessage(user, message)` — `conversations.ensure` → `messages.add` → `conversations.touch(..., { incrementUnread: true })`
- `recordOutgoing(message)` — `messages.add` → `conversations.touch(..., { incrementUnread: false })`

**Next.js config** — `next.config.ts` ต้องมี `serverExternalPackages: ["typeorm"]` (`pg` อยู่ในรายการ default ของ Next.js แล้ว) เพื่อไม่ให้ bundler พยายาม bundle TypeORM และ optional driver ของมัน
- **RLS:** schema เปิด Row Level Security ทุกตารางโดยไม่สร้าง policy เป็นชั้นป้องกันเพิ่มจากการปิด Data API (โปรเจกต์นี้ไม่ใช้ anon key เลย) ส่วน server ต่อด้วย role `postgres` ซึ่งข้าม RLS จึงยังอ่านเขียนได้ตามปกติ
- **Free tier pause:** Supabase free plan จะ pause project ที่ไม่มีการใช้งานนานประมาณ 1 สัปดาห์ ต้องเข้า Dashboard ไปกด Restore ก่อนส่งงาน/ช่วงที่ผู้ตรวจทดสอบ

## 5. API Design

ทุก route อยู่ใต้ `app/api/` และทำงานบน Node.js runtime (ค่าเริ่มต้น)

| Method & Path | ใช้โดย | Request | Response |
|---|---|---|---|
| `POST /api/line/webhook` | LINE Platform | LINE webhook body + `x-line-signature` | `200` / `401` |
| `GET /api/conversations` | Webchat | – | `Conversation[]` เรียงตาม `lastMessageAt` ล่าสุดก่อน |
| `GET /api/conversations/[userId]/messages?after={ts}` | Webchat | `after` (optional) ส่งมาเพื่อดึงเฉพาะข้อความใหม่ | `Message[]` |
| `POST /api/conversations/[userId]/read` | Webchat | – | `204` (รีเซ็ต `unread = 0`) |
| `POST /api/messages` | Webchat | `{ id?: uuid, userId: string, text: string }` (text 1–5000 ตัวอักษร) | `201 Message` / `200 Message` เมื่อ `id` นี้บันทึกไว้แล้ว (กดส่งซ้ำ) / `400` / `404` เมื่อ user ยังไม่เคยทักมา / `502` เมื่อ LINE API ล้มเหลว |

**หมายเหตุการ implement**

- `id` ของข้อความขาออกสร้างโดย browser ตอนแสดงแบบ optimistic แล้วส่งเป็น `X-Line-Retry-Key` ให้ LINE ด้วย ปุ่ม "ลองอีกครั้ง" จึงไม่ทำให้ผู้ใช้ได้รับข้อความซ้ำ (LINE ตอบ `409` เมื่อ key เคยสำเร็จแล้ว ซึ่งถือว่าสำเร็จ)
- `created_at` ของข้อความขาเข้าใช้เวลาที่ server ได้รับ webhook ไม่ใช่ `event.timestamp` เพื่อให้ลำดับตรงกับการบันทึก และ client polling ด้วย `after = createdAt ล่าสุด − 5 วินาที` แล้วตัดตัวซ้ำด้วย `id` กันพลาดข้อความที่ commit ช้า
- การกันซ้ำด้วย `webhook_events` อยู่ใน transaction เดียวกับการบันทึกข้อความ ถ้าบันทึกล้มเหลว event id จะไม่ถูกบันทึกและ LINE ส่งซ้ำได้

## 6. UI Design

หน้าเดียว (`app/page.tsx`) แบ่งเป็น 2 คอลัมน์ บนมือถือแสดงทีละคอลัมน์

```
┌───────────────────────────┬────────────────────────────────────────────┐
│ Chats                     │ (รูป) Somchai                              │
│ ┌───────────────────────┐ │────────────────────────────────────────────│
│ │(รูป) Somchai      10:42 │ │  ┌──────────────────┐                      │
│ │ สวัสดีครับ           (2) │ │  │ สวัสดีครับ          │  ← ข้อความจาก LINE     │
│ ├───────────────────────┤ │  └──────────────────┘                      │
│ │(รูป) Malee        09:10 │ │                      ┌──────────────────┐  │
│ │ ขอบคุณค่ะ              │ │                      │ สวัสดีค่ะ มีอะไรให้ช่วย │  │
│ └───────────────────────┘ │                      └──────────────────┘  │
│                           │────────────────────────────────────────────│
│                           │ [ พิมพ์ข้อความ...                   ] [ส่ง]  │
└───────────────────────────┴────────────────────────────────────────────┘
```

**Components** (`app/_components/`)

- `ChatApp` (client): เก็บ `selectedUserId` ฟังสัญญาณ Realtime (`use-realtime.ts`) แล้วดึงข้อมูลใหม่ และ polling สำรองเมื่อ Realtime ยังไม่ต่อ
- `ConversationList`: รายชื่อ user พร้อมรูป ชื่อ ข้อความล่าสุด เวลา และ badge จำนวนข้อความที่ยังไม่อ่าน
- `MessageThread`: bubble ข้อความ ขาเข้าชิดซ้าย ขาออกชิดขวา เลื่อนลงล่างสุดอัตโนมัติเมื่อมีข้อความใหม่
- `MessageComposer`: textarea ที่กด Enter เพื่อส่งและ Shift+Enter เพื่อขึ้นบรรทัดใหม่ ปุ่มส่งถูกปิดเมื่อข้อความว่าง

**States ที่ต้องรองรับ:** ยังไม่มีแชทเลย (แสดงวิธีแอดเพื่อน OA), ยังไม่ได้เลือก user, กำลังโหลด, ส่งไม่สำเร็จ

## 7. Project Structure

```
app/
  page.tsx                                  # หน้า webchat
  _components/                              # ChatApp, ConversationList, MessageThread, MessageComposer
  api/
    line/webhook/route.ts
    conversations/route.ts
    conversations/[userId]/messages/route.ts
    conversations/[userId]/read/route.ts
    messages/route.ts
lib/
  db/
    entities.ts          # EntitySchema ทั้ง 3 ตาราง (ใช้ร่วมกับ CLI)
    data-source.ts       # `import "server-only"` + DataSource singleton, getDataSource()
    cli-data-source.ts   # DataSource สำหรับ TypeORM CLI (ใช้ DIRECT_URL, ไม่มี server-only)
    migrations/
      <timestamp>-init.ts
  repositories/
    conversation-repository.ts
    message-repository.ts
    webhook-event-repository.ts
  services/
    chat-service.ts      # use case ที่ต้องใช้ transaction
  line.ts                # LINE client, verifySignature, getProfile, push
  types.ts               # type ที่ API/UI ใช้ (ไม่ผูกกับ TypeORM)
```

## 8. Security

- **เข้าถึงฐานข้อมูลผ่าน Next.js backend เท่านั้น:** browser ห้ามคุยกับ Supabase โดยตรง ทุกการอ่าน/เขียนข้อมูลต้องผ่าน Route Handler ใน `app/api/` → service/repository → TypeORM ซึ่งต่อ Postgres ด้วย `DATABASE_URL` ฝั่ง server
  - ห้ามใช้ service role key, ห้ามมี env `NEXT_PUBLIC_SUPABASE_*` และห้ามติดตั้ง `@supabase/supabase-js` / `@supabase/ssr`
  - **ข้อยกเว้นสำหรับ Realtime:** browser ต่อ Supabase Realtime ได้อย่างเดียว ด้วย `@supabase/realtime-js` + publishable key + JWT อายุ 1 ชม. (role `authenticated`) ที่ `GET /api/realtime/token` เซ็นด้วย `SUPABASE_JWT_SECRET` ฝั่ง server
    - subscribe ได้เฉพาะ private channel `inbox` ตาม RLS policy `webchat_inbox_receive` บน `realtime.messages`
    - payload มีแค่ `{ userId }` ไม่มีเนื้อหาข้อความ และ token นี้อ่านตารางแชทไม่ได้ (ปิด Data API + RLS ไม่มี policy)
    - token route ไม่มีการยืนยันตัวตน เท่ากับระดับเดียวกับหน้า webchat ถ้าเพิ่มระบบ login ภายหลังต้องตรวจสิทธิ์ที่ route นี้ด้วย
  - `lib/db/data-source.ts`, `lib/repositories/*` และ `lib/services/*` ขึ้นต้นด้วย `import "server-only"` เพื่อให้ build ล้มทันทีถ้ามี Client Component import เข้าไป
  - ปิด Data API ใน Supabase (Project Settings → **Data API** → ปิด หรือเอา `public` ออกจาก Exposed schemas) และเปิด RLS ทุกตารางไว้เป็นชั้นป้องกันที่สอง ต่อให้ anon key หลุดก็อ่านข้อมูลไม่ได้
- ตรวจ `x-line-signature` ทุก webhook request โดยใช้ raw body (`await request.text()`) ก่อน parse JSON
- Token และ secret อยู่ใน Environment Variables ฝั่ง server เท่านั้น ห้ามใช้ prefix `NEXT_PUBLIC_` และห้าม commit `.env*`
- Validate `text` และ `userId` ใน `POST /api/messages` และส่งได้เฉพาะ `userId` ที่มีอยู่ใน `conversations`
- Render ข้อความเป็น text ธรรมดา (React escape ให้อยู่แล้ว) ห้ามใช้ `dangerouslySetInnerHTML`
- **ข้อจำกัดที่ยอมรับ:** เวอร์ชันแบบทดสอบนี้ไม่มีระบบ login ของแอดมินเพื่อให้ผู้ตรวจเปิดใช้งานได้ทันที ถ้าต้องการป้องกันการเข้าถึง สามารถเพิ่ม Basic Auth ผ่าน `proxy.ts` (ชื่อใหม่ของ middleware ใน Next.js 16) โดยใช้ env `ADMIN_PASSWORD`

## 9. Environment Variables

| ชื่อ | ที่มา |
|---|---|
| `LINE_CHANNEL_SECRET` | LINE Developers Console → Channel → Basic settings |
| `LINE_CHANNEL_ACCESS_TOKEN` | LINE Developers Console → Messaging API → Channel access token (long-lived) |
| `DATABASE_URL` | Supabase Dashboard → **Connect** → **Transaction pooler** (`postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`) ใส่เองใน Vercel และใน `.env.local` ตอน local dev — แอปใช้ตัวนี้ |
| `DIRECT_URL` | Supabase Dashboard → **Connect** → **Session pooler** (port `5432`) ใช้เฉพาะตอนรัน TypeORM migration จากเครื่อง ใส่ใน `.env.local` เท่านั้น ไม่ต้องใส่ใน Vercel |

## 10. Setup & Deployment

1. **LINE:** สร้าง LINE OA และเปิด Messaging API channel ใน LINE Developers Console
2. ใน LINE Official Account Manager ให้ปิด Auto-reply และ Greeting message (ถ้าไม่ต้องการ) และเปิด **Webhooks**
3. **GitHub:** push repo ขึ้นเป็น public repository
4. **Supabase:** สร้าง project (เลือก region Singapore ให้ใกล้ผู้ใช้) → ปิด **Data API** ใน Project Settings → ใส่ `DIRECT_URL` ใน `.env.local` แล้วรัน migration จากเครื่อง: `npm run db:migrate` (script: `tsx ./node_modules/typeorm/cli.js migration:run -d lib/db/cli-data-source.ts`); ตรวจผลได้ใน Table Editor หรือ DBeaver
5. **Vercel:** Import project จาก GitHub → ใส่ env ของ LINE และ `DATABASE_URL` → ตั้ง Function region เป็น `sin1` ให้ตรงกับฐานข้อมูล → Deploy
6. ตั้ง Webhook URL ใน LINE Developers Console เป็น `https://<project>.vercel.app/api/line/webhook` → กด **Verify** → เปิด **Use webhook**
7. **Local dev:** `npm run dev` + tunnel (เช่น `ngrok http 3000`) แล้วตั้ง webhook URL ชั่วคราวเป็น URL ของ tunnel

## 11. Testing Plan

- **Unit:** `verifySignature` (signature ถูก/ผิด), การแปลง webhook event เป็น `Message`, การกัน event ซ้ำ (`markProcessed` ด้วย `event_id` เดิมต้องคืน `false`), repository แปลง entity (`Date`) เป็น type ฝั่ง API (epoch ms) ถูกต้อง
- **Service:** mock repository แล้วทดสอบ `ChatService` ว่าข้อความขาเข้าเพิ่ม `unread` และขาออกไม่เพิ่ม; ถ้า `messages.add` throw ต้อง rollback ไม่ให้ `conversations` ถูกอัปเดต (ทดสอบกับ Postgres จริงหรือ Supabase project สำหรับ test)
- **Route handler:** webhook ที่ไม่มี signature ต้องได้ `401`, `POST /api/messages` ที่ text ว่างต้องได้ `400`, และเมื่อ LINE push ล้มเหลวต้องได้ `502` (mock `fetch`)
- **Manual E2E บน Vercel:**
  1. ใช้ LINE 2 บัญชีแอดเพื่อน OA แล้วส่งข้อความ → ต้องเห็น 2 conversation พร้อมชื่อและรูปที่ถูกต้อง
  2. เลือก user A แล้วตอบ → ต้องมีเพียง A เท่านั้นที่ได้รับข้อความในแอป LINE
  3. Refresh หน้า → ประวัติแชทต้องยังอยู่
- `npm run lint` ต้องผ่านก่อนส่งงาน

## 12. Deliverables (วิธีการส่งแบบทดสอบ)

1. URL LINE OA สำหรับทดสอบ: `https://line.me/R/ti/p/@<basic-id>` (พร้อม QR code)
2. URL webchat: `https://<project>.vercel.app`
3. URL GitHub repository (public)

## 13. Out of Scope / Future Work

- ข้อความแบบรูปภาพ, sticker, file (เวอร์ชันแรกรองรับเฉพาะ text ส่วนประเภทอื่นจะแสดงเป็น `[sticker]`, `[image]`)
- Realtime ผ่าน WebSocket/SSE (Pusher, Ably)
- ระบบ login และแอดมินหลายคน
- Group/Room chat (รองรับเฉพาะแชท 1:1 กับ OA)
