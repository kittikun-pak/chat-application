import { useId } from "react";
import { EMOJI_GROUPS } from "@/lib/emoji";

type EmojiPanelProps = {
  id: string;
  onPick: (emoji: string) => void;
};

/** แผงอีโมจิแบบ inline ใต้ช่องพิมพ์ (design.md ห้ามใช้ modal) */
export function EmojiPanel({ id, onPick }: EmojiPanelProps) {
  const baseId = useId();

  return (
    <div id={id} role="group" aria-label="อีโมจิ" className="max-h-56 overflow-y-auto rounded-control bg-paper p-2 ring-1 ring-inset ring-rule">
      {EMOJI_GROUPS.map((group, i) => (
        <div key={group.label} role="group" aria-labelledby={`${baseId}-${i}`} className={i > 0 ? "mt-2" : undefined}>
          <p id={`${baseId}-${i}`} className="px-1 pb-1 text-xs text-muted">
            {group.label}
          </p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))]">
            {group.emojis.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onPick(emoji)}
                className="flex h-11 items-center justify-center rounded-control text-2xl transition-colors duration-(--dur-micro) hover:bg-paper-3 active:bg-paper-3"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
