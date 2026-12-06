"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConversationList } from "./ConversationList";
import { LineOaMenu } from "./LineOaMenu";
import { LineOaQr } from "./LineOaQr";
import { MessageThread, OfflineBar, type ThreadStatus } from "./MessageThread";
import { fetchJSON, usePolling } from "./use-polling";
import { useRealtimeInbox } from "./use-realtime";
import { messagePreview } from "@/lib/chat-format";
import type { Conversation, Message } from "@/lib/types";

/** polling สำรองเมื่อ Realtime ยังไม่ต่อ / หลุด / server ไม่ได้ตั้งค่า */
const POLL_MS = 2000;
/**
 * ดึงย้อนหลังเหลื่อมไว้เล็กน้อยแล้วตัดตัวซ้ำด้วย id กันพลาดข้อความที่ transaction commit
 * ช้ากว่าข้อความที่มี created_at ใหม่กว่า
 */
const POLL_OVERLAP_MS = 5000;

type ChatAppProps = {
  /** ลิงก์เพิ่มเพื่อน LINE OA แสดงตอนยังไม่มีแชท */
  oaUrl?: string;
};

function mergeById(current: Message[], incoming: Message[]): Message[] {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.createdAt - b.createdAt);
}

export function ChatApp({ oaUrl }: ChatAppProps) {
  const router = useRouter();
  const selectedUserId = useSearchParams().get("u");

  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [listError, setListError] = useState(false);
  const [listOffline, setListOffline] = useState(false);
  const [now, setNow] = useState(0);

  /** ข้อความที่ server ยืนยันแล้ว แยกตาม userId */
  const [threads, setThreads] = useState<Record<string, Message[]>>({});
  const [threadStatus, setThreadStatus] = useState<Record<string, Exclude<ThreadStatus, "loading">>>({});
  const [threadOffline, setThreadOffline] = useState(false);
  /** ข้อความขาออกที่ยังส่งไม่สำเร็จ (sending / failed) */
  const [pending, setPending] = useState<Message[]>([]);
  /** id ของข้อความที่มาใหม่ระหว่างเปิดห้องอยู่ ใช้ fade-in */
  const [freshIds, setFreshIds] = useState<ReadonlySet<string>>(() => new Set());

  /** createdAt ล่าสุดที่ server ยืนยันแล้วต่อห้อง ใช้เป็นจุดเริ่ม polling */
  const lastSeenRef = useRef<Record<string, number>>({});
  /** id ที่เคยได้รับจาก server แล้วต่อห้อง ใช้แยกข้อความที่มาใหม่จริง ๆ */
  const knownIdsRef = useRef<Record<string, Set<string>>>({});

  const applyServerMessages = useCallback((userId: string, messages: Message[], fresh: boolean) => {
    const known = (knownIdsRef.current[userId] ??= new Set());
    const added = messages.filter((m) => !known.has(m.id)).map((m) => m.id);
    for (const id of added) known.add(id);

    const latest = messages.at(-1)?.createdAt;
    if (latest !== undefined) {
      lastSeenRef.current[userId] = Math.max(lastSeenRef.current[userId] ?? 0, latest);
    }

    setThreads((t) =>
      added.length === 0 && t[userId] ? t : { ...t, [userId]: mergeById(t[userId] ?? [], messages) },
    );
    if (fresh && added.length > 0) {
      setFreshIds((s) => {
        const next = new Set(s);
        for (const id of added) next.add(id);
        return next;
      });
    }
  }, []);

  // ---- รายชื่อแชท ----
  const loadConversations = useCallback(async () => {
    try {
      const list = await fetchJSON<Conversation[]>("/api/conversations");
      setConversations(list);
      setNow(Date.now());
      setListError(false);
      setListOffline(false);
    } catch {
      setListError(true);
      setListOffline(true);
    }
  }, []);


  // ---- ห้องแชทที่เลือก ----
  const loadThread = useCallback(
    async (userId: string) => {
      const loaded = threadStatus[userId] === "ready";
      const since = lastSeenRef.current[userId];
      const url =
        loaded && since !== undefined
          ? `/api/conversations/${encodeURIComponent(userId)}/messages?after=${Math.max(0, since - POLL_OVERLAP_MS)}`
          : `/api/conversations/${encodeURIComponent(userId)}/messages`;
      try {
        const messages = await fetchJSON<Message[]>(url);
        applyServerMessages(userId, messages, loaded);
        setThreadStatus((s) => (s[userId] === "ready" ? s : { ...s, [userId]: "ready" }));
        setThreadOffline(false);
      } catch {
        if (loaded) setThreadOffline(true);
        else setThreadStatus((s) => ({ ...s, [userId]: "error" }));
      }
    },
    [applyServerMessages, threadStatus],
  );

  // ---- Realtime ----
  // ได้สัญญาณจาก Supabase Realtime แล้วค่อยดึงข้อมูลผ่าน API (สัญญาณไม่มีเนื้อหาข้อความ)
  const live = useRealtimeInbox(async (event) => {
    if (event.type === "conversation") await loadConversations();
    else if (event.userId === selectedUserId) await loadThread(event.userId);
  });

  // ตอนต่อ Realtime ได้: ดึงครั้งเดียวต่อการ (re)subscribe เพื่อเก็บสิ่งที่พลาดระหว่างหลุด
  // ตอนยังไม่ต่อหรือหลุด: polling สำรอง
  const interval = live ? null : POLL_MS;
  usePolling(loadConversations, interval, `conversations:${live}`);
  usePolling(
    async () => {
      if (selectedUserId) await loadThread(selectedUserId);
    },
    interval,
    `${selectedUserId}:${live}`,
  );

  const selected = conversations?.find((c) => c.userId === selectedUserId) ?? null;

  // เปิดห้องที่มีข้อความยังไม่อ่าน = อ่านแล้ว
  const selectedUnread = selected?.unread ?? 0;
  useEffect(() => {
    if (!selectedUserId || selectedUnread === 0) return;
    void fetch(`/api/conversations/${encodeURIComponent(selectedUserId)}/read`, { method: "POST" }).then((res) => {
      if (!res.ok) return;
      setConversations((list) => list?.map((c) => (c.userId === selectedUserId ? { ...c, unread: 0 } : c)) ?? list);
    });
  }, [selectedUserId, selectedUnread]);

  // Esc บนจอเล็ก = กลับไปหน้ารายชื่อ
  useEffect(() => {
    if (!selectedUserId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || window.matchMedia("(min-width: 60rem)").matches) return;
      router.push("/");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, selectedUserId]);

  // ---- ส่งข้อความ ----
  async function deliver(message: Message) {
    try {
      const saved = await fetchJSON<Message>("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: message.id, userId: message.userId, text: message.text }),
      });
      applyServerMessages(saved.userId, [saved], false);
      setPending((p) => p.filter((m) => m.id !== message.id));
      setConversations(
        (list) =>
          list
            ?.map((c) =>
              c.userId === saved.userId
                ? { ...c, lastMessage: messagePreview(saved), lastDirection: "out" as const, lastMessageAt: saved.createdAt }
                : c,
            )
            .sort((a, b) => b.lastMessageAt - a.lastMessageAt) ?? list,
      );
    } catch {
      setPending((p) => p.map((m) => (m.id === message.id ? { ...m, status: "failed" } : m)));
    }
  }

  function send(text: string) {
    if (!selectedUserId) return;
    const message: Message = {
      id: crypto.randomUUID(),
      userId: selectedUserId,
      direction: "out",
      kind: "text",
      text,
      createdAt: Date.now(),
      status: "sending",
    };
    setPending((p) => [...p, message]);
    setFreshIds((s) => new Set(s).add(message.id));
    void deliver(message);
  }

  function retry(id: string) {
    const message = pending.find((m) => m.id === id);
    if (!message) return;
    setPending((p) => p.map((m) => (m.id === id ? { ...m, status: "sending" } : m)));
    void deliver(message);
  }

  function reloadThread() {
    if (!selectedUserId) return;
    setThreadStatus((s) => {
      const next = { ...s };
      delete next[selectedUserId];
      return next;
    });
    void loadThread(selectedUserId);
  }

  // ---- render ----
  const confirmed = selectedUserId ? (threads[selectedUserId] ?? []) : [];
  const confirmedIds = new Set(confirmed.map((m) => m.id));
  const threadMessages = [
    ...confirmed,
    ...pending.filter((m) => m.userId === selectedUserId && !confirmedIds.has(m.id)),
  ].sort((a, b) => a.createdAt - b.createdAt);

  const offline = (listOffline && conversations !== null) || threadOffline;
  const showThread = selected !== null;

  return (
    <div className="grid h-dvh grid-cols-1 desk:grid-cols-[320px_minmax(0,1fr)]">
      <nav
        aria-label="รายชื่อแชท"
        className={`${showThread ? "hidden" : "flex"} min-h-0 flex-col border-rule bg-paper-2 desk:flex desk:border-r`}
      >
        <h1 className="flex h-14 shrink-0 items-center px-4 text-lg font-semibold">แชท</h1>
        {offline && !showThread && <OfflineBar />}
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          <ConversationList
            conversations={conversations}
            error={listError}
            selectedUserId={selectedUserId}
            now={now}
            oaUrl={oaUrl}
            onRetry={() => void loadConversations()}
          />
        </div>
        <div className="shrink-0 border-t border-rule p-3">
          <LineOaMenu oaUrl={oaUrl} />
        </div>
      </nav>

      <main
        aria-label={selected ? `แชทกับ ${selected.displayName}` : "ห้องแชท"}
        className={`${showThread ? "flex" : "hidden"} min-h-0 flex-col bg-paper desk:flex`}
      >
        {selected ? (
          <MessageThread
            key={selected.userId}
            conversation={selected}
            messages={threadMessages}
            status={threadStatus[selected.userId] ?? "loading"}
            freshIds={freshIds}
            now={now}
            offline={offline}
            onSend={send}
            onRetry={retry}
            onReload={reloadThread}
          />
        ) : (
          <div className="m-auto flex flex-col items-center gap-6 px-4">
            <p className="text-center text-sm text-muted">
              {selectedUserId && conversations !== null ? "ไม่พบแชทนี้ เลือกแชททางซ้ายเพื่อเริ่มตอบ" : "เลือกแชททางซ้ายเพื่อเริ่มตอบ"}
            </p>
            <LineOaQr oaUrl={oaUrl} />
          </div>
        )}
      </main>
    </div>
  );
}
