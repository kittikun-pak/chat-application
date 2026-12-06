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
};

vi.mock("@/lib/services/chat-service", () => ({ getChatService: async () => chat }));
// after() ต้องมี request context ของ Next.js ตอนทดสอบให้รันทันที
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => void task(),
}));

const { POST: webhookPOST } = await import("@/app/api/line/webhook/route");
const { POST: messagesPOST } = await import("@/app/api/messages/route");

beforeAll(() => {
  process.env.LINE_CHANNEL_SECRET = "route-secret";
  process.env.LINE_CHANNEL_ACCESS_TOKEN = "route-token";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function post(url: string, body: string, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost${url}`, { method: "POST", body, headers });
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
