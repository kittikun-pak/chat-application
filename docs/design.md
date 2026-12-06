# Design: Webchat (LINE OA agent console)

ระบบ UI ที่ล็อกไว้ของโปรเจกต์นี้ ทุกหน้าและทุก component ต้องอ้างอิงไฟล์นี้ (รวมถึง Hallmark ซึ่งอ่านไฟล์นี้ก่อนเสมอ) ถ้าจะเปลี่ยนให้แก้ที่ไฟล์นี้โดยตั้งใจ เพราะไฟล์นี้คือกฎ
สเปกด้านระบบ (architecture, API, data model) อยู่ที่ [docs/spec-design.md](docs/spec-design.md)

## System

- Genre: modern-minimal
- Shape: app screen หน้าเดียว (รายชื่อแชท + ห้องแชท) ไม่มี hero ไม่มี marketing section
- Theme: custom (vibe: "โต๊ะทำงานเงียบ กระดาษอุ่น หมึกน้ำเงินจุดเดียว")
- Tone: utilitarian คือเครื่องมือต้องหายไปในงาน คนตอบแชทต้องอ่านเร็ว เลือกเร็ว พิมพ์เร็ว
- Signature: **ห้องแชท** ที่รู้ทันทีว่าใครพูด ข้อความขาเข้าเป็นกระดาษ ขาออกเป็นหมึก โดยไม่ต้องอ่านชื่อ
- สีหลักเป็น **น้ำเงินหมึก** ไม่ใช้เขียว LINE เพื่อไม่ให้ดูเหมือนแอปของ LINE เอง

## Tokens

ประกาศใน `app/globals.css` ใน block `@theme` ของ Tailwind v4 (Tailwind จะสร้างเป็นตัวแปรที่ `:root` และ utility อย่าง `bg-paper` ให้อัตโนมัติ) ส่วนโหมดมืดจะ override ตัวแปรเดียวกันที่ `:root` ห้ามใช้สีหรือ `font-family` แบบ literal นอก token block (รวมถึง `bg-[#hex]` และ `text-zinc-*` ใน className)

```css
@theme {
  /* พื้น: กระดาษอุ่น 3 ระดับ */
  --color-paper:   oklch(0.985 0.004 85);   /* พื้นห้องแชท */
  --color-paper-2: oklch(0.962 0.006 85);   /* sidebar, bubble ขาเข้า, composer */
  --color-paper-3: oklch(0.928 0.008 85);   /* hover, แถวที่เลือก */
  /* หมึก */
  --color-ink:     oklch(0.22 0.012 260);   /* ตัวอักษรหลัก */
  --color-ink-2:   oklch(0.36 0.012 260);   /* ข้อความรอง */
  --color-muted:   oklch(0.50 0.010 260);   /* เวลา, placeholder (≥ 4.5:1 บน paper ทั้ง 3 ระดับ) */
  --color-rule:    oklch(0.88 0.008 85);    /* เส้นแบ่ง 1px */
  /* สัญญาณ: ใช้กับ action หลัก, รายการที่เลือก และ state เท่านั้น */
  --color-accent:     oklch(0.50 0.13 255); /* ปุ่มส่ง, bubble ขาออก, badge ยังไม่อ่าน */
  --color-accent-ink: oklch(0.99 0.004 85); /* ตัวอักษรบน accent (≈ 6:1) */
  --color-accent-soft:oklch(0.93 0.035 255);/* แถวที่เลือก (แถบซ้าย 3px ใช้ accent) */
  --color-focus:      oklch(0.55 0.16 255);
  --color-danger:     oklch(0.52 0.17 25);  /* ส่งไม่สำเร็จ */
  --color-danger-soft:oklch(0.95 0.03 25);

  --radius-control: 8px;   /* ปุ่ม, input, แถว */
  --radius-bubble: 14px;   /* bubble (มุมฝั่งผู้พูดเหลือ 4px) */
  --radius-pill: 999px;    /* badge, avatar */
  --rule-hair: 1px;
  --shadow-pop: 0 4px 16px oklch(0.22 0.012 260 / 0.10); /* toast เท่านั้น */

  --breakpoint-desk: 60rem; /* 960px → variant `desk:` สลับเป็น 2 คอลัมน์ */

  --dur-micro: 120ms;  --dur-short: 200ms;
  --ease-out: cubic-bezier(0.2, 0, 0, 1);
}

/* font มาจาก next/font (ตัวแปรถูกตั้งที่ <html>) จึงต้องใช้ inline */
@theme inline {
  --font-sans: var(--font-geist-sans), var(--font-noto-thai), system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace; /* ใช้กับ userId/debug เท่านั้น */
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-paper:   oklch(0.18 0.008 260);
    --color-paper-2: oklch(0.215 0.009 260);
    --color-paper-3: oklch(0.27 0.010 260);
    --color-ink:     oklch(0.94 0.005 85);
    --color-ink-2:   oklch(0.80 0.006 85);
    --color-muted:   oklch(0.66 0.008 260);
    --color-rule:    oklch(0.30 0.010 260);
    --color-accent:     oklch(0.72 0.11 250);
    --color-accent-ink: oklch(0.18 0.02 260);
    --color-accent-soft:oklch(0.30 0.05 255);
    --color-focus:      oklch(0.78 0.12 250);
    --color-danger:     oklch(0.70 0.15 25);
    --color-danger-soft:oklch(0.28 0.05 25);
  }
}
```

## Typography

- **Font:** Geist (ละติน) ต่อด้วย **Noto Sans Thai** (ภาษาไทย) ทั้งคู่โหลดผ่าน `next/font/google` ใน `app/layout.tsx` แล้วลบ `font-family: Arial` ใน `globals.css` ทิ้ง เพราะ Geist ไม่มีอักษรไทยและข้อความจาก LINE ส่วนใหญ่เป็นภาษาไทย
- ใช้ font เดียวทั้งหน้า น้ำหนัก 400 กับ 600 เท่านั้น
- Scale คงที่ อัตราส่วนประมาณ 1.125 ไม่มี fluid type

| Role | Size / line-height | Weight | ใช้ที่ |
|---|---|---|---|
| `text-xs` | 12 / 16 | 400 | เวลาในห้องแชท, สถานะ "กำลังส่ง" |
| `text-sm` | 14 / 20 | 400 | ข้อความล่าสุดในรายชื่อ, label |
| `text-base` | 16 / 24 | 400 | bubble, composer (ห้ามต่ำกว่า 16px เพราะ iOS จะ zoom) |
| `text-lg` | 18 / 26 | 600 | ชื่อ user ที่หัวห้องแชท |
| ชื่อในรายชื่อ | 15 / 20 | 600 | ชื่อ user ในแถว |

- ภาษาไทยต้องการ line-height ≥ 1.5 สำหรับข้อความยาว bubble จึงใช้ 24/16
- ตัวเลขเวลาและ badge ใช้ `font-variant-numeric: tabular-nums`
- **ห้าม** label ตัวพิมพ์ใหญ่ทั้งคำหรือ letter-spacing กว้าง (`uppercase tracking-wide`), eyebrow เหนือหัวข้อ และคำเอียงคำเดียวในหัวข้อ

## Layout

```
≥ 960px                                  < 960px (มือถือ/แท็บเล็ต)
┌──────────────┬─────────────────────┐   ┌─────────────────┐   ┌─────────────────┐
│ Chats   320px│ หัวห้อง        56px   │   │ Chats           │ → │ ← หัวห้อง         │
│──────────────│─────────────────────│   │ แถว 72px         │   │ thread          │
│ แถว 72px      │ thread (เลื่อนได้)     │   │ ...             │   │ composer        │
│ ...          │ max-width 720px     │   └─────────────────┘   └─────────────────┘
│              │─────────────────────│   เลือกแถว = ไปห้องแชท (`?u=<userId>`)
│              │ composer            │
└──────────────┴─────────────────────┘
```

- เต็มความสูงจอด้วย `height: 100dvh` ไม่ใช้ `100vh` และตั้ง `overflow-x: clip` ที่ `html` และ `body`
- Sidebar ใช้ `paper-2` กว้าง 320px คั่นกับห้องแชทด้วยเส้น `rule` 1px (ไม่ใช้เงา)
- เนื้อหาในห้องแชทกว้างไม่เกิน 720px จัดกลาง จอ 1920px จะมีขอบข้างกว้างขึ้นแต่ bubble ไม่กว้างตาม
- **State อยู่ใน URL:** user ที่เลือกคือ `/?u=<userId>` refresh หรือแชร์ลิงก์แล้วต้องกลับมาที่ห้องเดิม
- Spacing ใช้สเกล 4px ของ Tailwind ระยะที่ใช้คือ 4, 8, 12, 16, 24

## Components

**ConversationRow** (สูง 72px, padding 12/16)
- Avatar 40px วงกลม ใช้ `pictureUrl` ถ้าไม่มีรูปให้ใช้อักษรตัวแรกของชื่อบน `paper-3`
- บรรทัดแรก: ชื่อ (600, ตัดด้วย ellipsis) ชิดขวาเป็นเวลา (`muted`, `text-xs`) วันนี้แสดง `14:05` เมื่อวานแสดง `เมื่อวาน` เก่ากว่านั้นแสดง `3 ธ.ค.`
- บรรทัดสอง: ข้อความล่าสุด 1 บรรทัด (`ink-2`, `text-sm`) ถ้าเป็นข้อความที่เราส่งให้ขึ้นต้นด้วย `คุณ: ` ชิดขวาเป็น badge จำนวนที่ยังไม่อ่าน (`accent`, pill, min-width 20px) ถ้ามีข้อความยังไม่อ่าน ชื่อและข้อความล่าสุดจะเป็นสี `ink` น้ำหนัก 600
- Hover ใช้พื้น `paper-3` แถวที่เลือกใช้พื้น `accent-soft` พร้อมแถบซ้าย 3px สี `accent` และ `aria-current="true"`
- ทำเป็น `<a>` หรือ `<button>` ทั้งแถว ไม่ใช่ div ที่ผูก onClick

**Thread header** (สูง 56px, เส้นล่าง `rule`)
- Avatar 32px + ชื่อ `text-lg` บนมือถือมีปุ่มย้อนกลับ 44×44 ทางซ้าย ไม่มีจุดสถานะออนไลน์ (LINE ไม่ได้ส่งข้อมูลนี้มา)

**MessageBubble**
- ขาเข้าชิดซ้าย พื้น `paper-2` ตัวอักษร `ink` มุมบนซ้าย 4px ขาออกชิดขวา พื้น `accent` ตัวอักษร `accent-ink` มุมบนขวา 4px
- กว้างไม่เกิน 75% ของห้อง (มือถือ 85%) และใช้ `white-space: pre-wrap; overflow-wrap: anywhere` เพราะ URL ยาวต้องไม่ล้นกรอบ
- ข้อความติดกันจากคนเดียวกันภายใน 2 นาทีรวมเป็นกลุ่ม ห่างกัน 4px (ระหว่างกลุ่มห่าง 16px) และแสดงเวลาเฉพาะใต้ bubble สุดท้ายของกลุ่ม
- มีตัวคั่นวันกลางห้อง (`วันนี้`, `เมื่อวาน`, `3 ธันวาคม 2026`) ใช้ `muted`, `text-xs` ไม่มีกรอบ
- สติกเกอร์ที่รู้ id แสดงเป็นรูปขนาด 120px ไม่มีพื้นหลัง bubble
- LINE emoji ในข้อความแสดงเป็นรูปขนาด 24px ในบรรทัด ถ้าโหลดรูปไม่ได้แสดงคำแทน เช่น `(love)`
- ข้อความที่ไม่ใช่ text (หรือสติกเกอร์ที่โหลดรูปไม่ได้) แสดงเป็น `[สติกเกอร์]` หรือ `[รูปภาพ]` เป็นตัวเอียงสี `muted` ใน bubble
- สถานะขาออกแสดงใต้ bubble: กำลังส่ง (bubble opacity 0.6), ส่งแล้ว (แสดงแค่เวลา), ส่งไม่สำเร็จ (ขอบ `danger` พร้อมข้อความ "ส่งไม่สำเร็จ" ตามด้วยปุ่ม "ลองอีกครั้ง")

**Composer** (พื้น `paper-2`, เส้นบน `rule`, padding 12)
- textarea สูงอัตโนมัติ 1 ถึง 6 บรรทัด ใช้ `text-base` และ placeholder `พิมพ์ข้อความถึง <ชื่อ>`
- Enter = ส่ง, Shift+Enter = ขึ้นบรรทัดใหม่ และไม่ส่งระหว่างพิมพ์ภาษาไทยผ่าน IME (เช็ค `isComposing`)
- ปุ่มส่งเป็นปุ่มหลักปุ่มเดียวของหน้า มีข้อความ "ส่ง" (ไม่ใช้ไอคอนอย่างเดียว) และถูกปิดเมื่อข้อความว่าง
- เกิน 5000 ตัวอักษรให้แสดงตัวนับสี `danger` และปิดปุ่มส่ง
- ปุ่มอีโมจิ (ปุ่มรองแบบไอคอน มี `aria-label` และ `aria-expanded`) อยู่ซ้าย textarea กดแล้วเปิดแผงอีโมจิแบบ inline ใต้แถวพิมพ์ (ไม่ใช่ popover/modal) กดอีโมจิแล้วแทรกที่ตำแหน่ง cursor แผงเปิดค้างไว้จนกดปุ่มอีกครั้งหรือกด Esc

## Controls (ทุกตัวต้องมีครบ 8 state)

| State | ปุ่มหลัก (ส่ง) | ปุ่มรอง / แถว |
|---|---|---|
| default | `accent` / `accent-ink`, สูง 40px, radius 8 | โปร่ง / `ink` |
| hover | สว่างขึ้น (`color-mix` กับ paper 10%) | `paper-3` |
| focus-visible | outline 2px `focus` offset 2px แสดงทันที (ไม่มี transition) | เหมือนกัน |
| active | `translateY(1px)` | `paper-3` เข้มขึ้น |
| disabled | opacity 0.45, `cursor: not-allowed` | เหมือนกัน |
| loading | ข้อความ "กำลังส่ง…" ความกว้างคงที่ | – |
| error | ใต้ bubble (ดู MessageBubble) | – |
| success | ไม่มีเอฟเฟกต์ เพราะ bubble ที่ปรากฏคือ feedback | – |

- พื้นที่กดขั้นต่ำ 44×44px บนมือถือ
- ใช้ปุ่มหลักแบบเดียวทั้งหน้า

## Data states (ทุก region ที่โหลดข้อมูล)

| Region | Loading | Empty | Error |
|---|---|---|---|
| รายชื่อแชท | skeleton 6 แถวขนาดเท่าแถวจริง (วงกลม + 2 เส้น) | "ยังไม่มีแชท" + "เพิ่มเพื่อน LINE OA แล้วทักมาเพื่อเริ่มแชท" + ลิงก์/QR ของ OA | "โหลดรายชื่อไม่ได้" + ปุ่ม "ลองอีกครั้ง" |
| ห้องแชท (ยังไม่เลือก) | – | "เลือกแชททางซ้ายเพื่อเริ่มตอบ" (`muted` จัดกลาง ไม่มีภาพประกอบ) | – |
| ห้องแชท (เลือกแล้ว) | skeleton bubble 4 อัน สลับซ้ายขวา | "ยังไม่มีข้อความ" | "โหลดข้อความไม่ได้" + ลองอีกครั้ง |
| การเชื่อมต่อหลุด (โหลดข้อมูลไม่ได้) | – | – | แถบบางใต้ header "ขาดการเชื่อมต่อ กำลังลองใหม่…" ไม่บังข้อความ |

## Motion

- Character: brisk ใช้กับ state เท่านั้น ไม่มี animation ตอนโหลดหน้า
- ใช้ได้เฉพาะ `opacity` กับ `transform` และ `--dur-micro`/`--dur-short` ห้าม `transition: all` และห้าม animate width/height/top/left
- ข้อความใหม่ fade-in 200ms ส่วน auto-scroll ลงล่างทำเฉพาะเมื่อผู้ใช้อยู่ล่างสุดอยู่แล้ว ถ้าเลื่อนขึ้นไปอ่านให้แสดงปุ่ม "ข้อความใหม่" แทน
- Skeleton ใช้ pulse ที่ opacity
- `prefers-reduced-motion: reduce` ทำให้ทุกอย่างจบทันที (duration 0) และ scroll ไม่ smooth

## Accessibility

- Contrast ของข้อความ ≥ 4.5:1 ทั้งโหมดสว่างและมืด (คำนวณแล้ว: คู่ที่ต่ำสุดคือ `muted` บน `paper-3` ได้ 4.85:1 ในโหมดสว่าง ส่วน `accent-ink` บน `accent` ได้ 5.87:1) ถ้าแก้สีต้องเช็คใหม่
- รายการข้อความใช้ `role="log"` และ `aria-live="polite"` และ textarea มี `aria-label`
- ใช้งานด้วยคีย์บอร์ดได้ครบ: Tab ไปรายชื่อ → ห้อง → composer และ Esc บนมือถือเพื่อย้อนกลับไปหน้ารายชื่อ
- `lang="th"` ที่ `<html>`

## ห้ามทำ

- เขียว LINE, gradient ม่วงไปน้ำเงิน, glassmorphism, เงาบนการ์ด, การ์ดซ้อนการ์ด
- Emoji หรือไอคอนแทนคำบนปุ่มหลัก, จุดสถานะตกแต่ง, ตัวเลขสถิติที่ไม่มีจริง (เช่น "ตอบเร็วขึ้น 3 เท่า")
- Label ตัวพิมพ์ใหญ่ทั้งคำหรือ tracked, eyebrow, meta ที่เชื่อมด้วยจุดกลาง (`·`) ในรายชื่อ
- `100vw`, `overflow-x: hidden`, modal (ใช้ inline แทน)

## Exports

Token ทั้งหมดอยู่ใน `app/globals.css` (block `@theme` ด้านบน) จึงไม่ต้องมีไฟล์ token แยก Tailwind v4 สร้าง utility จากชื่อ token ให้เอง

- สี: `bg-paper`, `bg-paper-2`, `text-ink`, `text-muted`, `border-rule`, `bg-accent`, `text-accent-ink`, `bg-accent-soft`, `outline-focus`, `text-danger`
- มุม: `rounded-control`, `rounded-bubble`, `rounded-pill`
- Font: `font-sans` (Geist + Noto Sans Thai), `font-mono`

ห้ามใช้ `zinc-*`, `bg-[#…]` และ `font-[…]` ใน className
