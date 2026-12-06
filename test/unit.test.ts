import { createHmac } from "node:crypto";
import type { webhook } from "@line/bot-sdk";
import { beforeAll, describe, expect, it } from "vitest";
import { formatListTime, messagePreview } from "@/lib/chat-format";
import { verifySignature } from "@/lib/line";
import { EMOJI_GROUPS, insertText } from "@/lib/emoji";
import { lineEmojiImageUrl, splitLineEmojis } from "@/lib/line-emoji";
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

  it("keeps unicode emoji in text as is", () => {
    const event = { ...base, type: "message", message: { id: "m1", type: "text", text: "ขอบคุณครับ 🙏😀👍🏽", quoteToken: "q" } };
    const parsed = toIncomingMessage(event as unknown as webhook.Event, 1)?.message;
    expect(parsed?.text).toBe("ขอบคุณครับ 🙏😀👍🏽");
    expect(parsed).not.toHaveProperty("emojis");
  });

  it("keeps LINE emoji positions from the text message", () => {
    const emojis = [{ index: 6, length: 6, productId: "5ac1bfd5040ab15980c9b435", emojiId: "001" }];
    const event = { ...base, type: "message", message: { id: "m1", type: "text", text: "สวัสดี(love)", emojis, quoteToken: "q" } };
    expect(toIncomingMessage(event as unknown as webhook.Event, 1)?.message).toMatchObject({ text: "สวัสดี(love)", emojis });
  });

  it("drops malformed LINE emoji entries", () => {
    const emojis = [{ index: "x", length: 6, productId: "p", emojiId: "001" }, { index: 0, length: 6, productId: "", emojiId: "001" }];
    const event = { ...base, type: "message", message: { id: "m1", type: "text", text: "(love)", emojis, quoteToken: "q" } };
    expect(toIncomingMessage(event as unknown as webhook.Event, 1)?.message).not.toHaveProperty("emojis");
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
    const message = toMessage({ id: "m1", userId: USER_ID, direction: "out", kind: "text", text: "x", sticker: null, emojis: null, createdAt: at });
    expect(message.createdAt).toBe(at.getTime());
    expect(message).not.toHaveProperty("sticker");
  });

  it("passes the sticker through", () => {
    const sticker = { packageId: "446", stickerId: "1988", animated: false };
    const at = new Date(0);
    expect(toMessage({ id: "m1", userId: USER_ID, direction: "in", kind: "sticker", text: "", sticker, emojis: null, createdAt: at }).sticker).toEqual(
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

describe("insertText", () => {
  it("inserts at the caret and moves the caret after the insert", () => {
    expect(insertText("ขอบคุณค่ะ", 6, 6, "🙏")).toEqual({ value: "ขอบคุณ🙏ค่ะ", caret: 8 });
  });

  it("replaces the selected range, in either direction", () => {
    expect(insertText("ok fine", 3, 7, "👍")).toEqual({ value: "ok 👍", caret: 5 });
    expect(insertText("ok fine", 7, 3, "👍")).toEqual({ value: "ok 👍", caret: 5 });
  });

  it("clamps out-of-range positions to the text", () => {
    expect(insertText("hi", 10, 10, "!")).toEqual({ value: "hi!", caret: 3 });
    expect(insertText("hi", -1, 0, "!")).toEqual({ value: "!hi", caret: 1 });
  });
});

describe("EMOJI_GROUPS", () => {
  it("has no duplicate emoji", () => {
    const all = EMOJI_GROUPS.flatMap((g) => g.emojis);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("splitLineEmojis", () => {
  const love = { productId: "5ac1bfd5040ab15980c9b435", emojiId: "001" };
  const smile = { productId: "5ac1bfd5040ab15980c9b435", emojiId: "002" };

  it("returns the text alone when there are no emojis", () => {
    expect(splitLineEmojis("hello", undefined)).toEqual([{ type: "text", text: "hello" }]);
  });

  it("splits text around LINE emoji placeholders", () => {
    const text = "สวัสดี(love) ครับ(smile)";
    expect(
      splitLineEmojis(text, [
        { index: 6, length: 6, ...love },
        { index: 17, length: 7, ...smile },
      ]),
    ).toEqual([
      { type: "text", text: "สวัสดี" },
      { type: "emoji", alt: "(love)", ...love },
      { type: "text", text: " ครับ" },
      { type: "emoji", alt: "(smile)", ...smile },
    ]);
  });

  it("accepts indexes counted in code points when the text has surrogate pairs", () => {
    // 😀 = 2 UTF-16 units แต่ 1 code point
    expect(splitLineEmojis("😀(love)", [{ index: 1, length: 6, ...love }])).toEqual([
      { type: "text", text: "😀" },
      { type: "emoji", alt: "(love)", ...love },
    ]);
    expect(splitLineEmojis("😀(love)", [{ index: 2, length: 6, ...love }])).toEqual([
      { type: "text", text: "😀" },
      { type: "emoji", alt: "(love)", ...love },
    ]);
  });

  it("leaves entries that do not point at a placeholder as text", () => {
    expect(splitLineEmojis("hi (love)", [{ index: 0, length: 6, ...love }])).toEqual([{ type: "text", text: "hi (love)" }]);
  });

  it("builds the CDN url", () => {
    expect(lineEmojiImageUrl(love)).toBe("https://stickershop.line-scdn.net/sticonshop/v1/sticon/5ac1bfd5040ab15980c9b435/android/001.png");
  });
});
