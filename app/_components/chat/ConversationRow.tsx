import Link from "next/link";
import { Avatar } from "./Avatar";
import type { Conversation } from "@/lib/types";

type ConversationRowProps = {
  conversation: Conversation;
  /** เวลาที่จัดรูปแบบแล้ว เช่น "14:05", "เมื่อวาน", "3 ธ.ค." */
  timeLabel: string;
  selected?: boolean;
  href?: string;
  onSelect?: () => void;
  /** ใช้ในหน้า /design เพื่อบังคับแสดง state */
  forceState?: "hover";
};

export function ConversationRow({
  conversation,
  timeLabel,
  selected = false,
  href,
  onSelect,
  forceState,
}: ConversationRowProps) {
  const { displayName, pictureUrl, lastMessage, lastDirection, unread } = conversation;
  const hasUnread = unread > 0;
  const className = `conv-row${forceState === "hover" ? " is-hover" : ""}`;

  const body = (
    <>
      <Avatar name={displayName} pictureUrl={pictureUrl} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-name font-semibold">{displayName}</span>
          <span className="shrink-0 text-xs tabular-nums text-muted">{timeLabel}</span>
        </span>
        <span className="flex items-center gap-2">
          <span
            className={`min-w-0 flex-1 truncate text-sm ${
              hasUnread ? "font-semibold text-ink" : "text-ink-2"
            }`}
          >
            {lastDirection === "out" ? `คุณ: ${lastMessage}` : lastMessage}
          </span>
          {hasUnread && (
            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-pill bg-accent px-1.5 text-xs font-semibold tabular-nums text-accent-ink">
              <span className="sr-only">ยังไม่อ่าน </span>
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </span>
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className} aria-current={selected ? "true" : undefined}>
        {body}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className={className}
      aria-current={selected ? "true" : undefined}
    >
      {body}
    </button>
  );
}
