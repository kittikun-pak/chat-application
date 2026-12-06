import { describe, expect, it, vi } from "vitest";
import {
  createCoalescer,
  inboxEventKey,
  mergeById,
  parseInboxEvent,
  realtimeEndpoint,
  TOKEN_REFRESH_MARGIN_MS,
  tokenNeedsRefresh,
  type InboxEvent,
} from "@/lib/realtime-client";
import type { Message } from "@/lib/types";

const USER_A = `U${"a".repeat(32)}`;
const USER_B = `U${"b".repeat(32)}`;

/** promise ที่สั่ง resolve/reject จากข้างนอกได้ ใช้คุมว่างานของ handler จบเมื่อไร */
function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** ปล่อยให้ microtask ที่ค้างอยู่ (await ใน coalescer) ทำงานจนหมด */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("parseInboxEvent", () => {
  it("accepts a payload with a userId", () => {
    expect(parseInboxEvent("message", { userId: USER_A })).toEqual({ type: "message", userId: USER_A });
    // realtime.send อาจแนบ field อื่นมาด้วย
    expect(parseInboxEvent("conversation", { userId: USER_A, id: "x" })).toEqual({
      type: "conversation",
      userId: USER_A,
    });
  });

  it("rejects payloads without a usable userId", () => {
    expect(parseInboxEvent("message", null)).toBeNull();
    expect(parseInboxEvent("message", undefined)).toBeNull();
    expect(parseInboxEvent("message", "U1")).toBeNull();
    expect(parseInboxEvent("message", {})).toBeNull();
    expect(parseInboxEvent("message", { userId: 42 })).toBeNull();
    expect(parseInboxEvent("message", { userId: "" })).toBeNull();
  });
});

describe("inboxEventKey", () => {
  it("shares one key for all conversation events and splits message events by room", () => {
    expect(inboxEventKey({ type: "conversation", userId: USER_A })).toBe(
      inboxEventKey({ type: "conversation", userId: USER_B }),
    );
    expect(inboxEventKey({ type: "message", userId: USER_A })).not.toBe(
      inboxEventKey({ type: "message", userId: USER_B }),
    );
    expect(inboxEventKey({ type: "message", userId: USER_A })).not.toBe(
      inboxEventKey({ type: "conversation", userId: USER_A }),
    );
  });
});

describe("createCoalescer", () => {
  const msg = (userId: string): InboxEvent => ({ type: "message", userId });

  it("runs the handler once per event when nothing overlaps", async () => {
    const handler = vi.fn();
    const events = createCoalescer(inboxEventKey, handler);

    events.dispatch(msg(USER_A));
    await flush();
    events.dispatch(msg(USER_A));
    await flush();

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("does not overlap work for the same key and reruns once with the latest event", async () => {
    const first = deferred();
    const handler = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    const events = createCoalescer((e: { key: string; n: number }) => e.key, handler);

    events.dispatch({ key: "k", n: 1 });
    events.dispatch({ key: "k", n: 2 });
    events.dispatch({ key: "k", n: 3 });
    expect(handler).toHaveBeenCalledTimes(1);

    first.resolve();
    await flush();

    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler).toHaveBeenLastCalledWith({ key: "k", n: 3 });
  });

  it("runs different keys in parallel", () => {
    const handler = vi.fn(() => new Promise<void>(() => {}));
    const events = createCoalescer(inboxEventKey, handler);

    events.dispatch(msg(USER_A));
    events.dispatch(msg(USER_B));
    events.dispatch({ type: "conversation", userId: USER_A });

    expect(handler).toHaveBeenCalledTimes(3);
  });

  it("keeps going after the handler throws", async () => {
    const handler = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue(undefined);
    const events = createCoalescer(inboxEventKey, handler);

    events.dispatch(msg(USER_A));
    await flush();
    events.dispatch(msg(USER_A));
    await flush();

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("reruns after a failed run when an event arrived meanwhile", async () => {
    const first = deferred();
    const handler = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    const events = createCoalescer(inboxEventKey, handler);

    events.dispatch(msg(USER_A));
    events.dispatch(msg(USER_A));
    first.reject(new Error("network"));
    await flush();

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("ignores new events and skips pending reruns after dispose", async () => {
    const first = deferred();
    const handler = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    const events = createCoalescer(inboxEventKey, handler);

    events.dispatch(msg(USER_A));
    events.dispatch(msg(USER_A)); // ค้างไว้รอรันซ้ำ
    events.dispose();
    events.dispatch(msg(USER_B));
    first.resolve();
    await flush();

    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe("mergeById", () => {
  const m = (id: string, createdAt: number, text = id): Message => ({
    id,
    userId: USER_A,
    direction: "in",
    kind: "text",
    text,
    createdAt,
  });

  it("returns the same array when there is nothing new (no re-render)", () => {
    const current = [m("a", 1)];
    expect(mergeById(current, [])).toBe(current);
  });

  it("drops duplicates by id, lets the incoming copy win, and sorts by time", () => {
    const merged = mergeById([m("b", 2), m("a", 1, "old")], [m("c", 3), m("a", 1, "new"), m("z", 0)]);
    expect(merged.map((x) => x.id)).toEqual(["z", "a", "b", "c"]);
    expect(merged.find((x) => x.id === "a")?.text).toBe("new");
  });

  it("does not mutate its inputs", () => {
    const current = [m("b", 2)];
    const incoming = [m("a", 1)];
    mergeById(current, incoming);
    expect(current.map((x) => x.id)).toEqual(["b"]);
    expect(incoming.map((x) => x.id)).toEqual(["a"]);
  });
});

describe("tokenNeedsRefresh", () => {
  const now = 1_700_000_000_000;

  it("keeps a token with plenty of time left", () => {
    expect(tokenNeedsRefresh(now + 60 * 60_000, now)).toBe(false);
    expect(tokenNeedsRefresh(now + TOKEN_REFRESH_MARGIN_MS, now)).toBe(false);
  });

  it("refreshes a token that is about to expire or already expired", () => {
    expect(tokenNeedsRefresh(now + TOKEN_REFRESH_MARGIN_MS - 1, now)).toBe(true);
    expect(tokenNeedsRefresh(now - 1, now)).toBe(true);
  });
});

describe("realtimeEndpoint", () => {
  it("turns the project URL into the Realtime websocket URL", () => {
    expect(realtimeEndpoint("https://abc.supabase.co")).toBe("wss://abc.supabase.co/realtime/v1");
    expect(realtimeEndpoint("https://abc.supabase.co/")).toBe("wss://abc.supabase.co/realtime/v1");
  });

  it("uses ws:// for a local http Supabase", () => {
    expect(realtimeEndpoint("http://127.0.0.1:54321")).toBe("ws://127.0.0.1:54321/realtime/v1");
  });
});
