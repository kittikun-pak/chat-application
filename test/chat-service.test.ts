import { describe, expect, it, vi } from "vitest";
import { ChatService, type Repositories } from "@/lib/services/chat-service";
import type { Message } from "@/lib/types";

vi.mock("@/lib/db/data-source", () => ({ getDataSource: vi.fn() }));

const USER = { userId: `U${"b".repeat(32)}`, displayName: "Malee" };

function fakeRepos(overrides: { markProcessed?: boolean; added?: boolean } = {}) {
  const repos = {
    conversations: { ensure: vi.fn(), touch: vi.fn() },
    messages: { add: vi.fn().mockResolvedValue(overrides.added ?? true) },
    webhookEvents: { markProcessed: vi.fn().mockResolvedValue(overrides.markProcessed ?? true) },
  };
  const service = new ChatService(repos as unknown as Repositories, (work) => work(repos as unknown as Repositories));
  return { repos, service };
}

const message = (direction: "in" | "out"): Message => ({
  id: "m1",
  userId: USER.userId,
  direction,
  kind: "text",
  text: "ขอบคุณค่ะ",
  createdAt: 1_000,
});

describe("ChatService", () => {
  it("increments unread for incoming messages", async () => {
    const { repos, service } = fakeRepos();
    await expect(service.receiveMessage(USER, "evt", message("in"))).resolves.toBe(true);
    expect(repos.conversations.ensure).toHaveBeenCalledWith(USER, new Date(1_000));
    expect(repos.conversations.touch).toHaveBeenCalledWith(USER.userId, "ขอบคุณค่ะ", "in", new Date(1_000), {
      incrementUnread: true,
    });
  });

  it("does not increment unread for outgoing messages", async () => {
    const { repos, service } = fakeRepos();
    await service.recordOutgoing(message("out"));
    expect(repos.conversations.touch).toHaveBeenCalledWith(USER.userId, "ขอบคุณค่ะ", "out", new Date(1_000), {
      incrementUnread: false,
    });
  });

  it("skips a webhook event that was already processed", async () => {
    const { repos, service } = fakeRepos({ markProcessed: false });
    await expect(service.receiveMessage(USER, "evt", message("in"))).resolves.toBe(false);
    expect(repos.messages.add).not.toHaveBeenCalled();
    expect(repos.conversations.touch).not.toHaveBeenCalled();
  });

  it("does not touch the conversation when the message id already exists", async () => {
    const { repos, service } = fakeRepos({ added: false });
    await service.receiveMessage(USER, "evt", message("in"));
    expect(repos.conversations.touch).not.toHaveBeenCalled();
  });
});
