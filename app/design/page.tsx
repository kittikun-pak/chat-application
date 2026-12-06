import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/app/_components/chat/Avatar";
import { Composer } from "@/app/_components/chat/Composer";
import { MAX_MESSAGE_LENGTH } from "@/lib/constants";
import { ConversationRow } from "@/app/_components/chat/ConversationRow";
import { DayDivider, MessageBubble } from "@/app/_components/chat/MessageBubble";
import { DemoChat } from "./DemoChat";
import { RetryDemo } from "./RetryDemo";
import { sampleConversations } from "./sample-data";

export const metadata: Metadata = {
  title: "ระบบ UI | Webchat",
  description: "Token, ตัวอักษร, component และ state ของ webchat ตาม design.md",
};

const SECTIONS = [
  { id: "screen", label: "หน้าจอ" },
  { id: "color", label: "สี" },
  { id: "type", label: "ตัวอักษร" },
  { id: "controls", label: "ปุ่ม" },
  { id: "rows", label: "รายชื่อแชท" },
  { id: "bubbles", label: "ข้อความ" },
  { id: "composer", label: "ช่องพิมพ์" },
  { id: "states", label: "สถานะข้อมูล" },
] as const;

const SWATCHES = [
  { token: "paper", className: "bg-paper", role: "พื้นห้องแชท" },
  { token: "paper-2", className: "bg-paper-2", role: "sidebar, bubble ขาเข้า, ช่องพิมพ์" },
  { token: "paper-3", className: "bg-paper-3", role: "hover, skeleton" },
  { token: "ink", className: "bg-ink", role: "ตัวอักษรหลัก" },
  { token: "ink-2", className: "bg-ink-2", role: "ข้อความรอง" },
  { token: "muted", className: "bg-muted", role: "เวลา, placeholder" },
  { token: "rule", className: "bg-rule", role: "เส้นแบ่ง 1px" },
  { token: "accent", className: "bg-accent", role: "ปุ่มส่ง, bubble ขาออก, badge" },
  { token: "accent-ink", className: "bg-accent-ink", role: "ตัวอักษรบน accent" },
  { token: "accent-soft", className: "bg-accent-soft", role: "แถวที่เลือก" },
  { token: "focus", className: "bg-focus", role: "วงโฟกัส" },
  { token: "danger", className: "bg-danger", role: "ส่งไม่สำเร็จ" },
] as const;

/** ค่าที่คำนวณจาก token ตาม WCAG 2 (ดู design.md § Accessibility) */
const CONTRAST = [
  { pair: "ink บน paper-2", light: "15.50", dark: "14.69" },
  { pair: "ink-2 บน paper-2", light: "9.73", dark: "9.38" },
  { pair: "muted บน paper-3", light: "4.85", dark: "4.84" },
  { pair: "accent-ink บน accent", light: "5.87", dark: "7.63" },
  { pair: "danger บน paper", light: "5.76", dark: "6.59" },
] as const;

const TYPE_SCALE = [
  { role: "หัวห้องแชท", spec: "18/26, weight 600", className: "text-lg font-semibold", sample: "สมชาย ใจดี" },
  { role: "ข้อความใน bubble", spec: "16/24, weight 400", className: "text-base", sample: "สนใจเสื้อรุ่นที่โพสต์เมื่อวานครับ ไซซ์ L" },
  { role: "ชื่อในรายชื่อ", spec: "15/20, weight 600", className: "text-name font-semibold", sample: "Malee Rattanakorn" },
  { role: "ข้อความล่าสุด", spec: "14/20, weight 400", className: "text-sm text-ink-2", sample: "ได้รับของแล้ว ขอบคุณค่ะ" },
  { role: "เวลา, สถานะ", spec: "12/16, weight 400", className: "text-xs text-muted tabular-nums", sample: "10:45 กำลังส่ง…" },
] as const;

const BUTTON_STATES = [
  { label: "ปกติ", extra: "" },
  { label: "hover", extra: "is-hover" },
  { label: "focus-visible", extra: "is-focus" },
  { label: "กดค้าง", extra: "is-active" },
  { label: "ปิดใช้งาน", extra: "is-disabled" },
] as const;

export default function DesignPage() {
  const [first, second, third] = sampleConversations;

  return (
    <main className="mx-auto w-full max-w-[1120px] px-4 pb-24 sm:px-6">
      <header className="flex flex-col gap-4 border-b border-rule pt-12 pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="text-2xl font-semibold">ระบบ UI ของ Webchat</h1>
          <Link href="/" className="btn btn-secondary">
            ไปหน้า webchat
          </Link>
        </div>
        <p className="max-w-[60ch] text-base text-ink-2">
          ทุกสีและขนาดบนหน้านี้มาจาก token ใน design.md สลับโหมดมืดของเครื่องเพื่อดูอีกชุด
        </p>
        <nav aria-label="หัวข้อในหน้านี้" className="-mx-2 flex flex-wrap gap-1">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-control px-2 py-1.5 text-sm text-ink-2 transition-colors duration-(--dur-micro) hover:bg-paper-3 hover:text-ink"
            >
              {s.label}
            </a>
          ))}
        </nav>
      </header>

      <Section id="screen" title="หน้าจอ" note="ข้อมูลตัวอย่าง ทำงานในเบราว์เซอร์เท่านั้น ลองเลือกแชทแล้วพิมพ์ตอบได้">
        <DemoChat />
      </Section>

      <Section id="color" title="สี" note="สีหลักมีจุดเดียวคือน้ำเงินหมึก ใช้กับ action หลัก รายการที่เลือก และ state เท่านั้น">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {SWATCHES.map((s) => (
            <li key={s.token} className="flex flex-col gap-2">
              <span className={`block h-16 rounded-control ring-1 ring-inset ring-rule ${s.className}`} />
              <span className="font-mono text-sm">--color-{s.token}</span>
              <span className="text-sm text-ink-2">{s.role}</span>
            </li>
          ))}
        </ul>

        <table className="mt-10 w-full max-w-[560px] text-left text-sm">
          <caption className="pb-3 text-left text-sm text-ink-2">Contrast ratio (ขั้นต่ำ 4.5:1)</caption>
          <thead className="border-b border-rule text-ink-2">
            <tr>
              <th scope="col" className="py-2 font-normal">คู่สี</th>
              <th scope="col" className="py-2 text-right font-normal">สว่าง</th>
              <th scope="col" className="py-2 text-right font-normal">มืด</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {CONTRAST.map((c) => (
              <tr key={c.pair} className="border-b border-rule">
                <td className="py-2">{c.pair}</td>
                <td className="py-2 text-right">{c.light}</td>
                <td className="py-2 text-right">{c.dark}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section id="type" title="ตัวอักษร" note="Geist สำหรับตัวละติน ต่อด้วย Noto Sans Thai สำหรับภาษาไทย ใช้น้ำหนัก 400 และ 600 เท่านั้น">
        <dl className="divide-y divide-rule border-y border-rule">
          {TYPE_SCALE.map((t) => (
            <div key={t.role} className="grid gap-1 py-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-baseline sm:gap-6">
              <dt className="flex flex-col text-sm text-ink-2">
                {t.role}
                <span className="font-mono text-xs text-muted">{t.spec}</span>
              </dt>
              <dd className={`min-w-0 [overflow-wrap:anywhere] ${t.className}`}>{t.sample}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="controls" title="ปุ่ม" note="ปุ่มหลักมีแบบเดียวทั้งหน้าคือปุ่มส่ง สูง 40px และพื้นที่กดบนมือถือขั้นต่ำ 44px">
        <div className="flex flex-col gap-8">
          <StateRow title="ปุ่มหลัก">
            {BUTTON_STATES.map((s) => (
              <Specimen key={s.label} label={s.label}>
                <span aria-hidden="true" className={`btn btn-primary ${s.extra}`}>
                  ส่ง
                </span>
              </Specimen>
            ))}
            <Specimen label="กำลังโหลด">
              <span aria-hidden="true" className="btn btn-primary is-disabled">
                กำลังส่ง…
              </span>
            </Specimen>
          </StateRow>
          <StateRow title="ปุ่มรอง">
            {BUTTON_STATES.map((s) => (
              <Specimen key={s.label} label={s.label}>
                <span aria-hidden="true" className={`btn btn-secondary ${s.extra}`}>
                  ลองอีกครั้ง
                </span>
              </Specimen>
            ))}
          </StateRow>
          <p className="max-w-[60ch] text-sm text-ink-2">
            สถานะผิดพลาดและสำเร็จของการส่งแสดงที่ bubble ไม่ใช่ที่ปุ่ม ดูหัวข้อข้อความด้านล่าง
          </p>
        </div>
      </Section>

      <Section id="rows" title="รายชื่อแชท" note="แถวสูง 72px คลิกได้ทั้งแถว แถวที่เลือกมีแถบซ้ายสี accent">
        <div className="grid gap-8 md:grid-cols-2">
          <StateColumn title="มีข้อความยังไม่อ่าน">
            <ConversationRow conversation={first} timeLabel={first.timeLabel} href="#rows" />
          </StateColumn>
          <StateColumn title="อ่านแล้ว">
            <ConversationRow conversation={second} timeLabel={second.timeLabel} href="#rows" />
          </StateColumn>
          <StateColumn title="hover">
            <ConversationRow conversation={second} timeLabel={second.timeLabel} href="#rows" forceState="hover" />
          </StateColumn>
          <StateColumn title="เลือกอยู่ และเราเป็นคนส่งล่าสุด">
            <ConversationRow conversation={third} timeLabel={third.timeLabel} href="#rows" selected />
          </StateColumn>
        </div>
        <div className="mt-8 flex items-center gap-6">
          <Specimen label="Avatar 40px">
            <Avatar name={first.displayName} />
          </Specimen>
          <Specimen label="Avatar 32px">
            <Avatar name={second.displayName} size={32} />
          </Specimen>
        </div>
      </Section>

      <Section id="bubbles" title="ข้อความ" note="ขาเข้าเป็นกระดาษชิดซ้าย ขาออกเป็นหมึกชิดขวา ข้อความติดกันภายใน 2 นาทีรวมเป็นกลุ่ม">
        <div className="mx-auto flex max-w-[720px] flex-col rounded-control border border-rule bg-paper px-4 pb-6">
          <div className="mt-4">
            <DayDivider label="วันนี้" />
          </div>
          <div className="mt-2">
            <MessageBubble
              message={{
                direction: "in",
                kind: "text",
                text: "สวัสดีครับ(love) 😀",
                emojis: [{ index: 10, length: 6, productId: "5ac1bfd5040ab15980c9b435", emojiId: "001" }],
              }}
            />
          </div>
          <div className="mt-1">
            <MessageBubble
              firstInGroup={false}
              message={{ direction: "in", kind: "text", text: "ขอดูลิงก์สินค้า https://example.com/products/shirt-white-size-l-limited-edition-2026" }}
            />
          </div>
          <div className="mt-1">
            <MessageBubble
              firstInGroup={false}
              message={{ direction: "in", kind: "sticker", text: "", sticker: { packageId: "446", stickerId: "1988", animated: false } }}
            />
          </div>
          <div className="mt-1">
            {/* สติกเกอร์ที่ไม่รู้ id (ข้อความเก่า) หรือโหลดรูปไม่ได้ */}
            <MessageBubble firstInGroup={false} message={{ direction: "in", kind: "sticker", text: "" }} timeLabel="10:41" />
          </div>
          <div className="mt-4">
            <MessageBubble
              message={{ direction: "out", kind: "text", text: "สวัสดีค่ะ ไซซ์ L ยังมีค่ะ\nสีขาวกับสีกรมท่า", status: "sent" }}
              timeLabel="10:43"
            />
          </div>
          <div className="mt-4">
            <MessageBubble message={{ direction: "out", kind: "text", text: "กำลังเช็คสต็อกให้นะคะ", status: "sending" }} />
          </div>
          <div className="mt-4">
            <RetryDemo />
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-2">
          <li>บน: กลุ่มขาเข้า 3 ข้อความ รวมสติกเกอร์และ URL ยาว</li>
          <li>ล่าง: ส่งแล้ว, กำลังส่ง, ส่งไม่สำเร็จ (กดลองอีกครั้งได้)</li>
        </ul>
      </Section>

      <Section id="composer" title="ช่องพิมพ์" note="Enter เพื่อส่ง Shift+Enter เพื่อขึ้นบรรทัดใหม่ และไม่ส่งระหว่างพิมพ์ภาษาไทยด้วย IME">
        <div className="grid gap-8 lg:grid-cols-3">
          <StateColumn title="ว่าง (ปุ่มส่งปิดอยู่)">
            <ComposerFrame>
              <Composer recipientName="สมชาย ใจดี" />
            </ComposerFrame>
          </StateColumn>
          <StateColumn title="มีข้อความหลายบรรทัด">
            <ComposerFrame>
              <Composer recipientName="สมชาย ใจดี" initialValue={"ไซซ์ L ยังมีค่ะ\nสีขาวกับสีกรมท่า\nสนใจสีไหนคะ"} />
            </ComposerFrame>
          </StateColumn>
          <StateColumn title={`เกิน ${MAX_MESSAGE_LENGTH.toLocaleString("th-TH")} ตัวอักษร`}>
            <ComposerFrame>
              <Composer recipientName="สมชาย ใจดี" initialValue={"ก".repeat(MAX_MESSAGE_LENGTH + 12)} />
            </ComposerFrame>
          </StateColumn>
          <StateColumn title="เปิดแผงอีโมจิ (กดแล้วแทรกที่ตำแหน่ง cursor)">
            <ComposerFrame>
              <Composer recipientName="สมชาย ใจดี" initialValue="ได้รับของแล้วนะคะ " initialEmojiOpen />
            </ComposerFrame>
          </StateColumn>
        </div>
      </Section>

      <Section id="states" title="สถานะข้อมูล" note="ทุกส่วนที่โหลดข้อมูลมีสถานะกำลังโหลด ว่าง และผิดพลาด">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          <StateColumn title="รายชื่อ: กำลังโหลด">
            <Panel>
              <div role="status" aria-label="กำลังโหลดรายชื่อแชท" className="flex flex-col">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex h-[72px] items-center gap-3 px-4">
                    <span className="skeleton size-10 shrink-0 rounded-pill" />
                    <span className="flex flex-1 flex-col gap-2">
                      <span className="skeleton h-3 w-2/5 rounded-pill" />
                      <span className="skeleton h-3 w-4/5 rounded-pill" />
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          </StateColumn>

          <StateColumn title="รายชื่อ: ว่าง">
            <Panel>
              <div className="flex flex-col gap-2 p-6">
                <p className="text-name font-semibold">ยังไม่มีแชท</p>
                <p className="text-sm text-ink-2">เพิ่มเพื่อน LINE OA แล้วทักมา ข้อความจะขึ้นที่นี่</p>
              </div>
            </Panel>
          </StateColumn>

          <StateColumn title="รายชื่อ: ผิดพลาด">
            <Panel>
              <div role="alert" className="flex flex-col items-start gap-3 p-6">
                <p className="text-name font-semibold">โหลดรายชื่อไม่ได้</p>
                <p className="text-sm text-ink-2">ตรวจการเชื่อมต่อแล้วลองใหม่</p>
                <span aria-hidden="true" className="btn btn-secondary">
                  ลองอีกครั้ง
                </span>
              </div>
            </Panel>
          </StateColumn>

          <StateColumn title="ห้องแชท: กำลังโหลด">
            <Panel tone="paper">
              <div role="status" aria-label="กำลังโหลดข้อความ" className="flex flex-col gap-3 p-4">
                <span className="skeleton h-9 w-3/5 rounded-bubble rounded-tl-tail" />
                <span className="skeleton h-9 w-2/5 self-end rounded-bubble rounded-tr-tail" />
                <span className="skeleton h-9 w-1/2 rounded-bubble rounded-tl-tail" />
                <span className="skeleton h-9 w-1/3 self-end rounded-bubble rounded-tr-tail" />
              </div>
            </Panel>
          </StateColumn>

          <StateColumn title="ห้องแชท: ยังไม่ได้เลือก">
            <Panel tone="paper">
              <p className="flex min-h-[184px] items-center justify-center p-6 text-center text-sm text-muted">
                เลือกแชททางซ้ายเพื่อเริ่มตอบ
              </p>
            </Panel>
          </StateColumn>

          <StateColumn title="การเชื่อมต่อหลุด">
            <Panel tone="paper">
              <div className="flex h-14 items-center gap-3 border-b border-rule px-4">
                <Avatar name={first.displayName} size={32} />
                <span className="truncate text-lg font-semibold">{first.displayName}</span>
              </div>
              <p role="status" className="bg-danger-soft px-4 py-1.5 text-xs text-danger">
                ขาดการเชื่อมต่อ กำลังลองใหม่…
              </p>
              <div className="p-4">
                <MessageBubble message={{ direction: "in", kind: "text", text: "สินค้ายังมีอยู่ไหมครับ" }} timeLabel="10:45" />
              </div>
            </Panel>
          </StateColumn>
        </div>
      </Section>
    </main>
  );
}

function Section({ id, title, note, children }: { id: string; title: string; note: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 border-b border-rule py-12">
      <div className="mb-6 flex flex-col gap-1">
        <h2 id={`${id}-title`} className="text-xl font-semibold">
          {title}
        </h2>
        <p className="max-w-[60ch] text-sm text-ink-2">{note}</p>
      </div>
      {children}
    </section>
  );
}

function StateRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="flex flex-wrap gap-x-8 gap-y-6">{children}</div>
    </div>
  );
}

function StateColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="text-sm text-ink-2">{title}</h3>
      {children}
    </div>
  );
}

function Specimen({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col items-start gap-2">
      {children}
      <figcaption className="text-xs text-muted">{label}</figcaption>
    </figure>
  );
}

function Panel({ tone = "paper-2", children }: { tone?: "paper" | "paper-2"; children: ReactNode }) {
  return (
    <div className={`overflow-hidden rounded-control border border-rule ${tone === "paper" ? "bg-paper" : "bg-paper-2"}`}>
      {children}
    </div>
  );
}

function ComposerFrame({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-control border border-rule">{children}</div>;
}
