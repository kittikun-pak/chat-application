import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const USER_ID = `U${"c".repeat(32)}`;

const chat = {
  conversationExists: vi.fn(),
  findMessage: vi.fn(),
  recordOutgoing: vi.fn(),
  receiveMessage: vi.fn(),
  updateProfile: vi.fn(),
  pruneWebhookEvents: vi.fn(),
  listConversations: vi.fn(),
  listMessages: vi.fn(),
  markRead: vi.fn(),
};

vi.mock("@/lib/services/chat-service", () => ({ getChatService: async () => chat }));
// after() ต้องมี request context ของ Next.js ตอนทดสอบให้รันทันที
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => void task(),
  // connection() ต้องมี request context ของ Next.js เช่นกัน
  connection: async () => {},
}));

const { POST: webhookPOST } = await import("@/app/api/line/webhook/route");
const { POST: messagesPOST } = await import("@/app/api/messages/route");
const { GET: conversationsGET } = await import("@/app/api/conversations/route");
const { GET: threadGET } = await import("@/app/api/conversations/[userId]/messages/route");
const { POST: readPOST } = await import("@/app/api/conversations/[userId]/read/route");
const { GET: realtimeTokenGET } = await import("@/app/api/realtime/token/route");

beforeAll(() => {
  process.env.LINE_CHANNEL_SECRET = "route-secret";
  process.env.LINE_CHANNEL_ACCESS_TOKEN = "route-token";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function post(url: string, body: string, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost${url}`, { method: "POST", body, headers });
}

function get(url: string) {
  return new NextRequest(`http://localhost${url}`);
}

/** context ของ dynamic route แบบเดียวกับที่ Next.js ส่งให้ (params เป็น promise) */
function params(userId: string) {
  return { params: Promise.resolve({ userId }) };
}

/** ปิด console.error ที่ route log ตอนจำลอง error จะได้ไม่รก output */
function silenceErrors() {
  vi.spyOn(console, "error").mockImplementation(() => {});
}

describe("POST /api/line/webhook", () => {
  it("returns 401 without a signature", async () => {
    const res = await webhookPOST(post("/api/line/webhook", JSON.stringify({ events: [] })));
    expect(res.status).toBe(401);
  });

  it("returns 200 for the console Verify request (no events)", async () => {
    const body = JSON.stringify({ destination: "x", events: [] });
    const signature = createHmac("sha256", "route-secret").update(body).digest("base64");
    const res = await webhookPOST(post("/api/line/webhook", body, { "x-line-signature": signature }));
    expect(res.status).toBe(200);
  });

  it("stores a text message from a new user with their LINE profile", async () => {
    chat.conversationExists.mockResolvedValue(false);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ userId: USER_ID, displayName: "Somchai", pictureUrl: "https://p/1" })),
    );
    const body = JSON.stringify({
      destination: "x",
      events: [
        {
          type: "message",
          mode: "active",
          timestamp: 1,
          webhookEventId: "evt-9",
          deliveryContext: { isRedelivery: false },
          source: { type: "user", userId: USER_ID },
          replyToken: "r",
          message: { id: "m9", type: "text", text: "สวัสดีครับ" },
        },
      ],
    });
    const signature = createHmac("sha256", "route-secret").update(body).digest("base64");
    const res = await webhookPOST(post("/api/line/webhook", body, { "x-line-signature": signature }));

    expect(res.status).toBe(200);
    expect(chat.receiveMessage).toHaveBeenCalledWith(
      { userId: USER_ID, displayName: "Somchai", pictureUrl: "https://p/1" },
      "evt-9",
      expect.objectContaining({ id: "m9", direction: "in", text: "สวัสดีครับ" }),
    );
  });
});

describe("POST /api/messages", () => {
  it("returns 400 for empty text", async () => {
    const res = await messagesPOST(post("/api/messages", JSON.stringify({ userId: USER_ID, text: "  " })));
    expect(res.status).toBe(400);
  });

  it("returns 404 for a userId that never messaged the OA", async () => {
    chat.conversationExists.mockResolvedValue(false);
    const res = await messagesPOST(post("/api/messages", JSON.stringify({ userId: USER_ID, text: "hi" })));
    expect(res.status).toBe(404);
  });

  it("returns 502 when the LINE push fails and stores nothing", async () => {
    chat.conversationExists.mockResolvedValue(true);
    chat.findMessage.mockResolvedValue(null);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ message: "boom" }, { status: 500 })));

    const res = await messagesPOST(post("/api/messages", JSON.stringify({ userId: USER_ID, text: "hi" })));
    expect(res.status).toBe(502);
    expect(chat.recordOutgoing).not.toHaveBeenCalled();
  });

  it("returns 201 with the stored message and sends the id as X-Line-Retry-Key", async () => {
    chat.conversationExists.mockResolvedValue(true);
    chat.findMessage.mockResolvedValue(null);
    const fetchMock = vi.fn(async () => Response.json({ sentMessages: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const id = "11111111-2222-4333-8444-555555555555";

    const res = await messagesPOST(post("/api/messages", JSON.stringify({ id, userId: USER_ID, text: "hi" })));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ id, userId: USER_ID, direction: "out", text: "hi" });
    expect(chat.recordOutgoing).toHaveBeenCalledOnce();

    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL | string, RequestInit];
    expect(String(url)).toContain("/v2/bot/message/push");
    expect(new Headers(init.headers).get("x-line-retry-key")).toBe(id);
  });

  it("treats a retry of an already-stored message as success without pushing again", async () => {
    chat.conversationExists.mockResolvedValue(true);
    const id = "11111111-2222-4333-8444-555555555555";
    chat.findMessage.mockResolvedValue({ id, userId: USER_ID, direction: "out", kind: "text", text: "hi", createdAt: 1 });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await messagesPOST(post("/api/messages", JSON.stringify({ id, userId: USER_ID, text: "hi" })));
    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("GET /api/conversations", () => {
  it("returns the conversation list without caching", async () => {
    const list = [{ userId: USER_ID, displayName: "Somchai", lastMessage: "hi", lastDirection: "in", lastMessageAt: 1, unread: 2 }];
    chat.listConversations.mockResolvedValue(list);

    const res = await conversationsGET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual(list);
  });

  it("returns 500 when the database fails", async () => {
    silenceErrors();
    chat.listConversations.mockRejectedValue(new Error("db down"));
    const res = await conversationsGET();
    expect(res.status).toBe(500);
  });
});

describe("GET /api/conversations/{userId}/messages", () => {
  it("returns 400 for a malformed userId", async () => {
    const res = await threadGET(get("/api/conversations/nope/messages"), params("nope"));
    expect(res.status).toBe(400);
    expect(chat.listMessages).not.toHaveBeenCalled();
  });

  it("returns 400 for a malformed after", async () => {
    const res = await threadGET(get(`/api/conversations/${USER_ID}/messages?after=-5`), params(USER_ID));
    expect(res.status).toBe(400);
    expect(chat.listMessages).not.toHaveBeenCalled();
  });

  it("returns the whole history when after is missing", async () => {
    chat.listMessages.mockResolvedValue([]);
    const res = await threadGET(get(`/api/conversations/${USER_ID}/messages`), params(USER_ID));
    expect(res.status).toBe(200);
    expect(chat.listMessages).toHaveBeenCalledWith(USER_ID, undefined);
  });

  it("passes after through and returns only newer messages without caching", async () => {
    const messages = [{ id: "m1", userId: USER_ID, direction: "in", kind: "text", text: "hi", createdAt: 2000 }];
    chat.listMessages.mockResolvedValue(messages);

    const res = await threadGET(get(`/api/conversations/${USER_ID}/messages?after=1500`), params(USER_ID));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(chat.listMessages).toHaveBeenCalledWith(USER_ID, 1500);
    expect(await res.json()).toEqual(messages);
  });

  it("returns 500 when the database fails", async () => {
    silenceErrors();
    chat.listMessages.mockRejectedValue(new Error("db down"));
    const res = await threadGET(get(`/api/conversations/${USER_ID}/messages`), params(USER_ID));
    expect(res.status).toBe(500);
  });
});

describe("POST /api/conversations/{userId}/read", () => {
  it("returns 400 for a malformed userId", async () => {
    const res = await readPOST(post("/api/conversations/nope/read", ""), params("nope"));
    expect(res.status).toBe(400);
    expect(chat.markRead).not.toHaveBeenCalled();
  });

  it("marks the conversation read and returns 204", async () => {
    chat.markRead.mockResolvedValue(undefined);
    const res = await readPOST(post(`/api/conversations/${USER_ID}/read`, ""), params(USER_ID));
    expect(res.status).toBe(204);
    expect(chat.markRead).toHaveBeenCalledWith(USER_ID);
  });

  it("returns 500 when the database fails", async () => {
    silenceErrors();
    chat.markRead.mockRejectedValue(new Error("db down"));
    const res = await readPOST(post(`/api/conversations/${USER_ID}/read`, ""), params(USER_ID));
    expect(res.status).toBe(500);
  });
});

describe("GET /api/realtime/token", () => {
  it("reports Realtime as disabled when Supabase env is missing", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("SUPABASE_JWT_SECRET", "");

    const res = await realtimeTokenGET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enabled: false });
  });

  it("issues a token without caching when Supabase env is set", async () => {
    vi.stubEnv("SUPABASE_URL", "https://abc.supabase.co");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "pk");
    vi.stubEnv("SUPABASE_JWT_SECRET", "secret");

    const res = await realtimeTokenGET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as { enabled: boolean; url: string; apiKey: string; token: string };
    expect(body).toMatchObject({ enabled: true, url: "https://abc.supabase.co", apiKey: "pk" });
    expect(body.token.split(".")).toHaveLength(3);
  });
});
