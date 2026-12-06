"use client";

import Link from "next/link";
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "./chat/Avatar";
import { Composer } from "./chat/Composer";
import { DayDivider, MessageBubble } from "./chat/MessageBubble";
import { dayKey, formatDayLabel, formatTime, groupMessages } from "@/lib/chat-format";
import type { Conversation, Message } from "@/lib/types";

/** ระยะจากล่างสุดที่ยังถือว่า "อยู่ล่างสุด" */
const BOTTOM_THRESHOLD_PX = 48;

export type ThreadStatus = "loading" | "ready" | "error";

type MessageThreadProps = {
  conversation: Conversation;
  messages: Message[];
  status: ThreadStatus;
  freshIds: ReadonlySet<string>;
  now: number;
  offline: boolean;
  onSend: (text: string) => void;
  onRetry: (id: string) => void;
  onReload: () => void;
};

export function MessageThread({
  conversation,
  messages,
  status,
  freshIds,
  now,
  offline,
  onSend,
  onRetry,
  onReload,
}: MessageThreadProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(true);
  const [seenId, setSeenId] = useState<string | undefined>(undefined);

  const last = messages.at(-1);
  const lastId = last?.id;

  // เลื่อนลงล่างอัตโนมัติเฉพาะตอนที่ผู้ใช้อยู่ล่างสุดอยู่แล้ว
  useLayoutEffect(() => {
    const el = logRef.current;
    if (el && pinned) el.scrollTop = el.scrollHeight;
  }, [lastId, messages.length, pinned, status]);

  // ห้องเตี้ยลงเมื่อ composer สูงขึ้น (พิมพ์หลายบรรทัด, เปิดแผงอีโมจิ) ถ้าอยู่ล่างสุดให้ข้อความล่าสุดยังเห็นอยู่
  useLayoutEffect(() => {
    const el = logRef.current;
    if (!el || !pinned) return;
    const observer = new ResizeObserver(() => {
      el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [pinned]);

  function handleScroll() {
    const el = logRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_THRESHOLD_PX;
    setPinned(atBottom);
    if (atBottom) setSeenId(lastId);
  }

  function scrollToBottom() {
    const el = logRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }

  function send(text: string) {
    setPinned(true);
    onSend(text);
  }

  const showNewButton = !pinned && lastId !== undefined && lastId !== seenId && last?.direction === "in";
  const items = groupMessages(messages);

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-rule px-2 desk:px-4">
        <Link
          href="/"
          aria-label="กลับไปรายชื่อแชท"
          className="btn btn-secondary size-11 px-0 shadow-none desk:hidden"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M12.5 4.5 7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <Avatar name={conversation.displayName} pictureUrl={conversation.pictureUrl} size={32} />
        <h2 className="min-w-0 truncate text-lg font-semibold">{conversation.displayName}</h2>
      </header>

      {offline && <OfflineBar />}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={logRef}
          role="log"
          aria-live="polite"
          aria-label={`ข้อความกับ ${conversation.displayName}`}
          aria-busy={status === "loading"}
          onScroll={handleScroll}
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
        >
          <div className="mx-auto flex h-full max-w-[720px] flex-col">
            {status === "loading" && <ThreadSkeleton />}
            {status === "error" && (
              <div className="m-auto flex flex-col items-center gap-3">
                <p className="text-sm text-ink-2">โหลดข้อความไม่ได้</p>
                <button type="button" className="btn btn-secondary" onClick={onReload}>
                  ลองอีกครั้ง
                </button>
              </div>
            )}
            {status === "ready" && messages.length === 0 && (
              <p className="m-auto text-sm text-muted">ยังไม่มีข้อความ</p>
            )}
            {status === "ready" &&
              items.map(({ message, firstInGroup, lastInGroup }, i) => {
                const newDay = i === 0 || dayKey(items[i - 1].message.createdAt) !== dayKey(message.createdAt);
                return (
                  <Fragment key={message.id}>
                    {newDay && (
                      <div className="mt-4">
                        <DayDivider label={formatDayLabel(message.createdAt, now)} />
                      </div>
                    )}
                    <div
                      className={`${firstInGroup && !newDay ? "mt-4" : "mt-1"} ${
                        freshIds.has(message.id) ? "fade-in" : ""
                      }`}
                    >
                      <MessageBubble
                        message={message}
                        firstInGroup={firstInGroup || newDay}
                        timeLabel={lastInGroup ? formatTime(message.createdAt) : undefined}
                        onRetry={() => onRetry(message.id)}
                      />
                    </div>
                  </Fragment>
                );
              })}
          </div>
        </div>

        {showNewButton && (
          <button
            type="button"
            onClick={scrollToBottom}
            className="btn btn-primary fade-in absolute bottom-3 left-1/2 -translate-x-1/2 shadow-(--shadow-pop)"
          >
            ข้อความใหม่
          </button>
        )}
      </div>

      <Composer key={conversation.userId} recipientName={conversation.displayName} onSend={send} />
    </>
  );
}

export function OfflineBar() {
  return (
    <p role="status" className="shrink-0 bg-danger-soft px-4 py-1 text-center text-xs text-danger">
      ขาดการเชื่อมต่อ กำลังลองใหม่…
    </p>
  );
}

function ThreadSkeleton() {
  const widths = ["w-1/2", "w-2/5", "w-3/5", "w-1/3"];
  return (
    <div aria-hidden="true" className="flex flex-col gap-4 pt-6">
      {widths.map((w, i) => (
        <span
          key={w}
          className={`skeleton h-10 rounded-bubble ${w} ${i % 2 === 0 ? "self-start" : "self-end"}`}
        />
      ))}
    </div>
  );
}
