import type { Message } from "@/lib/types";
import { MessageText } from "./MessageText";
import { StickerImage } from "./StickerImage";

type MessageBubbleProps = {
  message: Pick<Message, "direction" | "kind" | "text" | "status" | "sticker" | "emojis">;
  /** bubble แรกของกลุ่ม: มุมฝั่งผู้พูดเหลือ 4px */
  firstInGroup?: boolean;
  /** แสดงเวลาใต้ bubble สุดท้ายของกลุ่ม */
  timeLabel?: string;
  onRetry?: () => void;
};

const KIND_LABEL: Record<Message["kind"], string> = {
  text: "",
  sticker: "[สติกเกอร์]",
  image: "[รูปภาพ]",
};

export function MessageBubble({ message, firstInGroup = true, timeLabel, onRetry }: MessageBubbleProps) {
  const isOut = message.direction === "out";
  const isFailed = isOut && message.status === "failed";
  const isSending = isOut && message.status === "sending";

  const tone = isOut ? "bg-accent text-accent-ink" : "bg-paper-2 text-ink";
  const tail = firstInGroup ? (isOut ? "rounded-tr-tail" : "rounded-tl-tail") : "";
  const failedRing = isFailed ? "ring-2 ring-danger ring-offset-2 ring-offset-paper" : "";

  const bubble = (
    <p
      className={`max-w-[85%] rounded-bubble px-3.5 py-2 text-base whitespace-pre-wrap [overflow-wrap:anywhere] sm:max-w-[75%] ${tone} ${tail} ${failedRing} ${
        isSending ? "opacity-60" : ""
      } transition-opacity duration-(--dur-short)`}
    >
      {message.kind === "text" ? (
        <MessageText text={message.text} emojis={message.emojis} />
      ) : (
        <span className="italic opacity-80">{KIND_LABEL[message.kind]}</span>
      )}
    </p>
  );

  return (
    <div className={`flex flex-col gap-1 ${isOut ? "items-end" : "items-start"}`}>
      {message.kind === "sticker" && message.sticker ? (
        // สติกเกอร์ไม่มีพื้นหลัง bubble เหมือนในแอป LINE
        <div className={`${isSending ? "opacity-60" : ""} transition-opacity duration-(--dur-short)`}>
          <StickerImage sticker={message.sticker} fallback={bubble} />
        </div>
      ) : (
        bubble
      )}

      {isFailed ? (
        <span className="flex items-center gap-2 text-xs text-danger">
          ส่งไม่สำเร็จ
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-control px-2 py-1 font-semibold underline underline-offset-2 hover:bg-danger-soft"
            >
              ลองอีกครั้ง
            </button>
          )}
        </span>
      ) : isSending ? (
        <span className="text-xs text-muted">กำลังส่ง…</span>
      ) : (
        timeLabel && <span className="text-xs tabular-nums text-muted">{timeLabel}</span>
      )}
    </div>
  );
}

export function DayDivider({ label }: { label: string }) {
  return (
    <p role="separator" className="py-2 text-center text-xs text-muted">
      {label}
    </p>
  );
}
