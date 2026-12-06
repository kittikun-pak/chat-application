# Webchat ↔ LINE Official Account

เว็บแชทสำหรับแอดมินของ LINE OA: ผู้ใช้ทักหา OA จากแอป LINE แล้วข้อความขึ้นบนเว็บนี้ แอดมินเลือกผู้ใช้แล้วตอบกลับ ผู้ใช้จะได้รับข้อความในแอป LINE

- สเปกระบบ (architecture, API, data model): [docs/spec-design.md](docs/spec-design.md)
- ระบบ UI: [docs/design.md](docs/design.md) (ตัวอย่าง component ที่ `/design`)

Stack: Next.js 16 (App Router) + TypeScript, `@line/bot-sdk`, TypeORM + PostgreSQL (Supabase), Supabase Realtime, Tailwind CSS v4, deploy บน Vercel

## เริ่มใช้งานในเครื่อง

```bash
npm install
cp .env.example .env.local   # ใส่ค่า LINE และ Supabase
npm run db:migrate           # สร้างตารางด้วย DIRECT_URL
npm run dev
```

LINE ต้องเรียก webhook ผ่าน HTTPS ได้ ตอน dev ให้เปิด tunnel (เช่น `ngrok http 3000`) แล้วตั้ง Webhook URL ชั่วคราวเป็น `https://<tunnel>/api/line/webhook`

## Scripts

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` | ESLint (ต้องผ่านก่อนส่งงาน) |
| `npm test` | Vitest: unit, service, route handler |
| `npm run db:migrate` / `db:revert` | รัน/ย้อน TypeORM migration ด้วย `DIRECT_URL` |

ทดสอบกับ Postgres จริง (ตารางจะถูกสร้างใหม่ ห้ามชี้ไปที่ฐานข้อมูลจริง):

```bash
docker run -d --rm --name webchat-pg -e POSTGRES_PASSWORD=postgres -p 54329:5432 postgres:17-alpine
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:54329/postgres npm test
```

## Deploy

1. **LINE:** สร้าง OA และเปิด Messaging API channel ใน LINE Official Account Manager ให้ปิด Auto-reply และเปิด Webhooks
2. **Supabase:** สร้าง project (region Singapore) แล้วปิด **Data API** (Project Settings → Data API) จากนั้นรัน `npm run db:migrate` จากเครื่อง
3. **Vercel:** Import repo นี้ ใส่ env `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`, `DATABASE_URL` (transaction pooler, port 6543), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWT_SECRET` (Realtime) และ `LINE_OA_URL` (ไม่บังคับ) ตั้ง Function region เป็น `sin1` แล้ว Deploy
   - ถ้าไม่ใส่ env ของ Realtime ทั้งสามตัว webchat จะ polling ทุก 2 วินาทีแทน
4. ตั้ง Webhook URL เป็น `https://<project>.vercel.app/api/line/webhook` แล้วกด **Verify** และเปิด **Use webhook**

## API

| Method & Path | หน้าที่ |
|---|---|
| `POST /api/line/webhook` | รับ event จาก LINE (ตรวจ `x-line-signature`) |
| `GET /api/conversations` | รายชื่อแชท ล่าสุดก่อน |
| `GET /api/conversations/{userId}/messages?after={ms}` | ประวัติแชท หรือเฉพาะข้อความใหม่ |
| `POST /api/conversations/{userId}/read` | รีเซ็ตจำนวนที่ยังไม่อ่าน |
| `POST /api/messages` | `{ id?, userId, text }` ส่งข้อความหา user ผ่าน Push API |
| `GET /api/realtime/token` | ข้อมูลต่อ Supabase Realtime (URL, publishable key, JWT อายุ 1 ชม.) หรือ `{ enabled: false }` |
