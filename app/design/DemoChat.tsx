"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Avatar } from "@/app/_components/chat/Avatar";
import { Composer } from "@/app/_components/chat/Composer";
import { ConversationRow } from "@/app/_components/chat/ConversationRow";
import { DayDivider, MessageBubble } from "@/app/_components/chat/MessageBubble";
import { dayKey, formatDayLabel, formatTime, groupMessages } from "@/lib/chat-format";
import type { Message } from "@/lib/types";
import { SAMPLE_NOW, sampleConversations, sampleThreads } from "./sample-data";

const SEND_DELAY_MS = 700;

/** หน้าจอ webchat แบบย่อ ทำงานด้วยข้อมูลตัวอย่างในเบราว์เซอร์ ไม่ได้ส่งถึง LINE จริง */
export function DemoChat() {
  const [selectedId, setSelectedId] = useState(sampleConversations[0].userId);
  const [mobileView, setMobileView] = useState<"list" | "thread">("list");
  const [threads, setThreads] = useState(sampleThreads);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [failNext, setFailNext] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const selected = sampleConversations.find((c) => c.userId === selectedId) ?? sampleConversations[0];
  const messages = threads[selectedId] ?? [];

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [selectedId, messages.length, mobileView]);

  function updateMessage(userId: string, id: string, patch: Partial<Message>) {
    setThreads((t) => ({
      ...t,
      [userId]: t[userId].map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }

  function deliver(userId: string, id: string, fail: boolean) {
    window.setTimeout(() => updateMessage(userId, id, { status: fail ? "failed" : "sent" }), SEND_DELAY_MS);
  }

  function select(userId: string) {
    setSelectedId(userId);
    setMobileView("thread");
    setReadIds((ids) => (ids.includes(userId) ? ids : [...ids, userId]));
  }

  function send(text: string) {
    const userId = selectedId;
    const id = crypto.randomUUID();
    const message: Message = {
      id,
      userId,
      direction: "out",
      kind: "text",
      text,
      // ยึดเวลาตัวอย่างไว้ที่ "วันนี้" ของข้อมูลตัวอย่าง เพื่อให้ตัวคั่นวันถูก
      createdAt: Math.max(SAMPLE_NOW, (threads[userId]?.at(-1)?.createdAt ?? 0) + 60_000),
      status: "sending",
    };
    setThreads((t) => ({ ...t, [userId]: [...(t[userId] ?? []), message] }));
    deliver(userId, id, failNext);
  }

  function retry(id: string) {
    updateMessage(selectedId, id, { status: "sending" });
    deliver(selectedId, id, false);
  }

  const items = groupMessages(messages);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid h-[560px] grid-cols-1 overflow-hidden rounded-control border border-rule md:grid-cols-[280px_minmax(0,1fr)]">
        <nav
          aria-label="รายชื่อแชท"
          className={`${mobileView === "list" ? "flex" : "hidden"} min-h-0 flex-col gap-1 overflow-y-auto border-rule bg-paper-2 p-2 md:flex md:border-r`}
        >
          <h3 className="px-2 pt-1 pb-2 text-lg font-semibold">แชท</h3>
          {sampleConversations.map((c) => (
            <ConversationRow
              key={c.userId}
              conversation={{ ...c, unread: readIds.includes(c.userId) ? 0 : c.unread }}
              timeLabel={c.timeLabel}
              selected={c.userId === selectedId}
              onSelect={() => select(c.userId)}
            />
          ))}
        </nav>

        <section
          aria-label={`แชทกับ ${selected.displayName}`}
          className={`${mobileView === "thread" ? "flex" : "hidden"} min-h-0 flex-col bg-paper md:flex`}
        >
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-rule px-2 md:px-4">
            <button
              type="button"
              onClick={() => setMobileView("list")}
              className="btn btn-secondary min-h-11 px-3 shadow-none md:hidden"
            >
              กลับ
            </button>
            <Avatar name={selected.displayName} pictureUrl={selected.pictureUrl} size={32} />
            <h3 className="truncate text-lg font-semibold">{selected.displayName}</h3>
          </header>

          <div ref={logRef} role="log" aria-live="polite" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            <div className="mx-auto flex max-w-[720px] flex-col">
              {items.map(({ message, firstInGroup, lastInGroup }, i) => {
                const newDay = i === 0 || dayKey(items[i - 1].message.createdAt) !== dayKey(message.createdAt);
                return (
                  <Fragment key={message.id}>
                    {newDay && (
                      <div className="mt-4">
                        <DayDivider label={formatDayLabel(message.createdAt, SAMPLE_NOW)} />
                      </div>
                    )}
                    <div className={`fade-in ${firstInGroup && !newDay ? "mt-4" : "mt-1"}`}>
                      <MessageBubble
                        message={message}
                        firstInGroup={firstInGroup || newDay}
                        timeLabel={lastInGroup ? formatTime(message.createdAt) : undefined}
                        onRetry={() => retry(message.id)}
                      />
                    </div>
                  </Fragment>
                );
              })}
            </div>
          </div>

          <Composer key={selectedId} recipientName={selected.displayName} onSend={send} />
        </section>
      </div>

      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-ink-2">
        <input
          type="checkbox"
          checked={failNext}
          onChange={(e) => setFailNext(e.target.checked)}
          className="size-4 accent-accent"
        />
        จำลองว่าการส่งครั้งถัดไปล้มเหลว
      </label>
    </div>
  );
}
