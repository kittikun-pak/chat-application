"use client";

import { useEffect, useRef } from "react";

/**
 * เรียก task ทันทีและทุก intervalMs หลังจากรอบก่อนเสร็จ (ไม่ซ้อนกัน)
 * ข้ามรอบที่แท็บถูกซ่อนอยู่ และเริ่มใหม่เมื่อ key เปลี่ยน
 */
export function usePolling(task: () => Promise<void>, intervalMs: number, key: unknown) {
  const taskRef = useRef(task);
  useEffect(() => {
    taskRef.current = task;
  });

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    async function tick() {
      if (!document.hidden) {
        try {
          await taskRef.current();
        } catch {
          // task จัดการ error ของตัวเอง
        }
      }
      if (!cancelled) timer = window.setTimeout(tick, intervalMs);
    }

    void tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [intervalMs, key]);
}

export async function fetchJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${url} → ${res.status}`);
  return (await res.json()) as T;
}
