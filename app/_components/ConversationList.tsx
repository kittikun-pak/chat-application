import { ConversationRow } from "./chat/ConversationRow";
import { LineOaQr } from "./LineOaQr";
import { formatListTime } from "@/lib/chat-format";
import type { Conversation } from "@/lib/types";

type ConversationListProps = {
  conversations: Conversation[] | null;
  error: boolean;
  selectedUserId: string | null;
  now: number;
  oaUrl?: string;
  onRetry: () => void;
};

export function ConversationList({ conversations, error, selectedUserId, now, oaUrl, onRetry }: ConversationListProps) {
  if (conversations === null) {
    return error ? (
      <div className="flex flex-col items-start gap-3 px-2 py-4">
        <p className="text-sm text-ink-2">โหลดรายชื่อไม่ได้</p>
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          ลองอีกครั้ง
        </button>
      </div>
    ) : (
      <ConversationListSkeleton />
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col gap-2 px-2 py-4">
        <p className="text-name font-semibold">ยังไม่มีแชท</p>
        <p className="text-sm text-ink-2">เพิ่มเพื่อน LINE OA แล้วทักมาเพื่อเริ่มแชท</p>
        <div className="mt-2">
          <LineOaQr oaUrl={oaUrl} />
        </div>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-1">
      {conversations.map((c) => {
        const selected = c.userId === selectedUserId;
        return (
          <li key={c.userId}>
            <ConversationRow
              // ห้องที่เปิดอยู่ถือว่าอ่านแล้ว ไม่ต้องรอรอบ polling ถัดไป
              conversation={selected ? { ...c, unread: 0 } : c}
              timeLabel={formatListTime(c.lastMessageAt, now)}
              selected={selected}
              href={`/?u=${encodeURIComponent(c.userId)}`}
            />
          </li>
        );
      })}
    </ul>
  );
}

export function ConversationListSkeleton() {
  return (
    <ul aria-busy="true" aria-label="กำลังโหลดรายชื่อแชท" className="flex flex-col gap-1">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex min-h-[72px] items-center gap-3 px-4 py-3">
          <span className="skeleton size-10 shrink-0 rounded-pill" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="skeleton h-3.5 w-2/5 rounded-control" />
            <span className="skeleton h-3 w-4/5 rounded-control" />
          </span>
        </li>
      ))}
    </ul>
  );
}
