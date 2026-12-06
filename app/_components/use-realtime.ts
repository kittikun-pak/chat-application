"use client";

import { RealtimeClient } from "@supabase/realtime-js";
import { useEffect, useRef, useState } from "react";
import { fetchJSON } from "./use-polling";
import type { RealtimeAccess } from "@/lib/types";

/** สัญญาณจาก trigger ใน DB (ดู migration RealtimeBroadcast) บอกแค่ว่าห้องไหนเปลี่ยน */
export type InboxEvent = { type: "message" | "conversation"; userId: string };

/** ขอ token ใหม่เมื่อเหลืออายุน้อยกว่านี้ (accessToken ถูกเรียกทุก heartbeat ~25 วิ) */
const TOKEN_REFRESH_MARGIN_MS = 5 * 60_000;
/** รอก่อนลองขอ token ใหม่เมื่อขอไม่สำเร็จ */
const RETRY_MS = 15_000;

type Enabled = Extract<RealtimeAccess, { enabled: true }>;

/**
 * subscribe private channel "inbox" ของ Supabase Realtime แล้วเรียก onEvent ทุกครั้งที่มีสัญญาณ
 * งานของ event เดียวกัน (type + userId) จะไม่ซ้อนกัน ถ้ามีสัญญาณใหม่ระหว่างทำอยู่จะทำซ้ำอีกรอบเดียวตอนจบ
 *
 * คืน true เมื่อ subscribe สำเร็จแล้ว ถ้า false (ยังไม่ต่อ / หลุด / server ไม่ได้ตั้งค่า) ผู้เรียกควร polling แทน
 */
export function useRealtimeInbox(onEvent: (event: InboxEvent) => Promise<void> | void): boolean {
  const [live, setLive] = useState(false);

  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  });

  useEffect(() => {
    let disposed = false;
    let retryTimer: number | undefined;
    let client: RealtimeClient | undefined;
    let access: Enabled | undefined;

    const running = new Map<string, { dirty: boolean }>();
    function dispatch(event: InboxEvent) {
      const key = event.type === "conversation" ? "conversation" : `message:${event.userId}`;
      const state = running.get(key);
      if (state) {
        state.dirty = true;
        return;
      }
      const run = async (): Promise<void> => {
        const current = { dirty: false };
        running.set(key, current);
        try {
          await onEventRef.current(event);
        } catch {
          // ผู้เรียกจัดการ error ของตัวเอง
        }
        running.delete(key);
        if (current.dirty && !disposed) await run();
      };
      void run();
    }

    async function fetchAccess(): Promise<RealtimeAccess> {
      return fetchJSON<RealtimeAccess>("/api/realtime/token");
    }

    async function accessToken(): Promise<string | null> {
      if (access && access.expiresAt - Date.now() < TOKEN_REFRESH_MARGIN_MS) {
        try {
          const next = await fetchAccess();
          if (next.enabled) access = next;
        } catch {
          // ใช้ token เดิมไปก่อน รอบ heartbeat ถัดไปจะลองใหม่
        }
      }
      return access?.token ?? null;
    }

    async function start() {
      let first: RealtimeAccess;
      try {
        first = await fetchAccess();
      } catch {
        if (!disposed) retryTimer = window.setTimeout(() => void start(), RETRY_MS);
        return;
      }
      // server ไม่ได้ตั้งค่า Realtime (เช่น dev กับ Postgres ในเครื่อง) ให้ polling ต่อไป
      if (disposed || !first.enabled) return;
      access = first;

      const endpoint = new URL("/realtime/v1", first.url);
      endpoint.protocol = endpoint.protocol.replace("http", "ws");
      client = new RealtimeClient(endpoint.toString(), { params: { apikey: first.apiKey }, accessToken });

      const onBroadcast =
        (type: InboxEvent["type"]) =>
        ({ payload }: { payload: { userId?: unknown } }) => {
          if (typeof payload?.userId === "string") dispatch({ type, userId: payload.userId });
        };

      client
        .channel("inbox", { config: { private: true } })
        .on("broadcast", { event: "message" }, onBroadcast("message"))
        .on("broadcast", { event: "conversation" }, onBroadcast("conversation"))
        // channel จะ rejoin เองเมื่อ socket ต่อใหม่ และเรียก callback นี้ซ้ำด้วย SUBSCRIBED
        .subscribe((status) => {
          if (!disposed) setLive(status === "SUBSCRIBED");
        });
    }

    void start();
    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      setLive(false);
      if (client) {
        void client.removeAllChannels();
        void client.disconnect();
      }
    };
  }, []);

  return live;
}
