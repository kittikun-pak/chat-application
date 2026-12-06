import { createHmac } from "node:crypto";
import type { webhook } from "@line/bot-sdk";
import { beforeAll, describe, expect, it } from "vitest";
import { formatListTime, messagePreview } from "@/lib/chat-format";
import { verifySignature } from "@/lib/line";
import { toIncomingMessage } from "@/lib/line-events";
import { toConversation, toMessage } from "@/lib/repositories/mappers";
import { stickerImageUrls } from "@/lib/sticker";
import { parseAfter, parseSendMessage } from "@/lib/validation";

const SECRET = "test-channel-secret";
const USER_ID = `U${"a".repeat(32)}`;

beforeAll(() => {
  process.env.LINE_CHANNEL_SECRET = SECRET;
});

const sign = (body: string) => createHmac("sha256", SECRET).update(body).digest("base64");

describe("verifySignature", () => {
  const body = JSON.stringify({ destination: "x", events: [] });

  it("accepts a correct signature", () => {
    expect(verifySignature(body, sign(body))).toBe(true);
  });

  it("rejects a wrong or missing signature", () => {
    expect(verifySignature(body, sign(body + " "))).toBe(false);
    expect(verifySignature(body, null)).toBe(false);
  });
});

describe("toIncomingMessage", () => {
  const base = {
    mode: "active",
    timestamp: 1,
    webhookEventId: "evt-1",
    deliveryContext: { isRedelivery: false },
    source: { type: "user", userId: USER_ID },
    replyToken: "r",
  };

  it("maps a text message", () => {
    const event = { ...base, type: "message", message: { id: "m1", type: "text", text: "สวัสดีครับ" } };
    expect(toIncomingMessage(event as unknown as webhook.Event, 1000)).toEqual({
      webhookEventId: "evt-1",
      message: { id: "m1", userId: USER_ID, direction: "in", kind: "text", text: "สวัสดีครับ", createdAt: 1000 },
    });
  });

  it("keeps the sticker ids and whether the sticker is animated", () => {
    const sticker = (stickerResourceType: string) => ({
      ...base,
      type: "message",
      message: { id: "m2", type: "sticker", packageId: "446", stickerId: "1988", stickerResourceType, quoteToken: "q" },
    });
    expect(toIncomingMessage(sticker("STATIC") as unknown as webhook.Event, 1)?.message).toMatchObject({
      kind: "sticker",
      text: "",
      sticker: { packageId: "446", stickerId: "1988", animated: false },
    });
    expect(toIncomingMessage(sticker("ANIMATION_SOUND") as unknown as webhook.Event, 1)?.message.sticker).toEqual({
      packageId: "446",
      stickerId: "1988",
      animated: true,
    });
  });

  it("maps stickers without ids and unsupported types to placeholders", () => {
    const sticker = { ...base, type: "message", message: { id: "m2", type: "sticker" } };
    const parsed = toIncomingMessage(sticker as unknown as webhook.Event, 1)?.message;
    expect(parsed).toMatchObject({ kind: "sticker", text: "" });
    expect(parsed).not.toHaveProperty("sticker");
    const video = { ...base, type: "message", message: { id: "m3", type: "video" } };
    expect(toIncomingMessage(video as unknown as webhook.Event, 1)?.message).toMatchObject({ kind: "text", text: "[วิดีโอ]" });
  });

  it("ignores non-message events and group chats", () => {
    const follow = { ...base, type: "follow" };
    expect(toIncomingMessage(follow as unknown as webhook.Event, 1)).toBeNull();
    const group = {
      ...base,
      type: "message",
      source: { type: "group", groupId: "G1", userId: USER_ID },
      message: { id: "m4", type: "text", text: "hi" },
    };
    expect(toIncomingMessage(group as unknown as webhook.Event, 1)).toBeNull();
  });
});

describe("mappers", () => {
  it("converts Date to epoch ms and null to undefined", () => {
    const at = new Date("2026-12-05T03:04:05.678Z");
    expect(
      toConversation({
        userId: USER_ID,
        displayName: "Somchai",
        pictureUrl: null,
        lastMessage: "hi",
        lastDirection: "in",
        lastMessageAt: at,
        unread: 2,
      }),
    ).toEqual({
      userId: USER_ID,
      displayName: "Somchai",
      pictureUrl: undefined,
      lastMessage: "hi",
      lastDirection: "in",
      lastMessageAt: at.getTime(),
      unread: 2,
    });
    const message = toMessage({ id: "m1", userId: USER_ID, direction: "out", kind: "text", text: "x", sticker: null, createdAt: at });
    expect(message.createdAt).toBe(at.getTime());
    expect(message).not.toHaveProperty("sticker");
  });

  it("passes the sticker through", () => {
    const sticker = { packageId: "446", stickerId: "1988", animated: false };
    const at = new Date(0);
    expect(toMessage({ id: "m1", userId: USER_ID, direction: "in", kind: "sticker", text: "", sticker, createdAt: at }).sticker).toEqual(
      sticker,
    );
  });
});

describe("stickerImageUrls", () => {
  it("uses the still image for static stickers", () => {
    expect(stickerImageUrls({ stickerId: "1988", animated: false })).toEqual([
      "https://stickershop.line-scdn.net/stickershop/v1/sticker/1988/android/sticker.png",
    ]);
  });

  it("tries the animation first and falls back to the still image", () => {
    expect(stickerImageUrls({ stickerId: "52002734", animated: true })).toEqual([
      "https://stickershop.line-scdn.net/stickershop/v1/sticker/52002734/iPhone/sticker_animation@2x.png",
      "https://stickershop.line-scdn.net/stickershop/v1/sticker/52002734/android/sticker.png",
    ]);
  });

  it("escapes the sticker id", () => {
    expect(stickerImageUrls({ stickerId: "../x", animated: false })[0]).toContain("/sticker/..%2Fx/");
  });
});

describe("parseSendMessage", () => {
  const newId = () => "00000000-0000-4000-8000-000000000000";

  it("trims text and generates an id when missing", () => {
    expect(parseSendMessage({ userId: USER_ID, text: "  hi  " }, newId)).toEqual({
      ok: true,
      value: { id: newId(), userId: USER_ID, text: "hi" },
    });
  });

  it("rejects empty text, bad userId, too-long text and bad id", () => {
    expect(parseSendMessage({ userId: USER_ID, text: "   " }, newId).ok).toBe(false);
    expect(parseSendMessage({ userId: "nope", text: "hi" }, newId).ok).toBe(false);
    expect(parseSendMessage({ userId: USER_ID, text: "ก".repeat(5001) }, newId).ok).toBe(false);
    expect(parseSendMessage({ userId: USER_ID, text: "hi", id: "x" }, newId).ok).toBe(false);
    expect(parseSendMessage(null, newId).ok).toBe(false);
  });

  it("allows exactly 5000 characters", () => {
    expect(parseSendMessage({ userId: USER_ID, text: "ก".repeat(5000) }, newId).ok).toBe(true);
  });
});

describe("parseAfter", () => {
  it("parses epoch ms and rejects garbage", () => {
    expect(parseAfter(null)).toBeUndefined();
    expect(parseAfter("1700000000000")).toBe(1700000000000);
    expect(parseAfter("abc")).toBeNull();
    expect(parseAfter("-1")).toBeNull();
  });
});

describe("chat-format", () => {
  it("formats list time relative to now (Asia/Bangkok)", () => {
    const now = Date.parse("2026-12-05T08:00:00+07:00");
    expect(formatListTime(Date.parse("2026-12-05T07:05:00+07:00"), now)).toBe("07:05");
    expect(formatListTime(Date.parse("2026-12-04T23:00:00+07:00"), now)).toBe("เมื่อวาน");
    expect(formatListTime(Date.parse("2026-12-03T10:00:00+07:00"), now)).toBe("3 ธ.ค.");
  });

  it("builds previews for non-text kinds", () => {
    expect(messagePreview({ kind: "text", text: "hi" })).toBe("hi");
    expect(messagePreview({ kind: "sticker", text: "" })).toBe("[สติกเกอร์]");
  });
});
