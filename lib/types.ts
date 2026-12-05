export type LineUser = {
  userId: string;
  displayName: string;
  pictureUrl?: string;
};

export type MessageKind = "text" | "sticker" | "image";

export type MessageStatus = "sending" | "sent" | "failed";

export type Message = {
  id: string;
  userId: string;
  /** in = จาก LINE user, out = จาก webchat */
  direction: "in" | "out";
  kind: MessageKind;
  text: string;
  /** epoch ms */
  createdAt: number;
  /** ใช้กับข้อความขาออกเท่านั้น */
  status?: MessageStatus;
};

export type Conversation = LineUser & {
  lastMessage: string;
  lastDirection: "in" | "out";
  lastMessageAt: number;
  unread: number;
};
