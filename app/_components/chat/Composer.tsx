"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { MAX_MESSAGE_LENGTH } from "@/lib/constants";
import { insertText } from "@/lib/emoji";
import { EmojiPanel } from "./EmojiPanel";

const MAX_ROWS = 6;
const LINE_HEIGHT = 24;

type ComposerProps = {
  recipientName: string;
  onSend?: (text: string) => void;
  initialValue?: string;
  /** เปิดแผงอีโมจิไว้ตั้งแต่แรก (ใช้ในหน้า /design) */
  initialEmojiOpen?: boolean;
  disabled?: boolean;
};

export function Composer({ recipientName, onSend, initialValue = "", initialEmojiOpen = false, disabled = false }: ComposerProps) {
  const [value, setValue] = useState(initialValue);
  const [emojiOpen, setEmojiOpen] = useState(initialEmojiOpen);
  const ref = useRef<HTMLTextAreaElement>(null);
  const emojiButtonRef = useRef<HTMLButtonElement>(null);
  /** ช่วงที่เลือกล่าสุดใน textarea (null = ยังไม่เคยแตะ ให้แทรกท้ายข้อความ) */
  const selection = useRef<{ start: number; end: number } | null>(null);
  /** caret ที่ต้องตั้งหลังแทรกอีโมจิ (ตั้งได้หลัง render ค่าใหม่แล้วเท่านั้น) */
  const pendingCaret = useRef<number | null>(null);
  const counterId = useId();
  const panelId = useId();

  const length = Array.from(value).length;
  const tooLong = length > MAX_MESSAGE_LENGTH;
  const canSend = !disabled && value.trim().length > 0 && !tooLong;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_ROWS * LINE_HEIGHT + 16)}px`;

    const caret = pendingCaret.current;
    if (caret === null) return;
    pendingCaret.current = null;
    el.setSelectionRange(caret, caret);
    selection.current = { start: caret, end: caret };
    // จอสัมผัสไม่ focus เพราะแป้นพิมพ์จะเด้งขึ้นมาบังแผงอีโมจิ
    if (window.matchMedia("(pointer: fine)").matches) el.focus();
  }, [value]);

  function send() {
    if (!canSend) return;
    onSend?.(value.trim());
    setValue("");
    selection.current = null;
  }

  function insertEmoji(emoji: string) {
    const { start, end } = selection.current ?? { start: value.length, end: value.length };
    const next = insertText(value, start, end, emoji);
    pendingCaret.current = next.caret;
    setValue(next.value);
  }

  function rememberSelection(el: HTMLTextAreaElement) {
    selection.current = { start: el.selectionStart, end: el.selectionEnd };
  }

  return (
    <form
      className="flex flex-col gap-2 border-t border-rule bg-paper-2 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !emojiOpen) return;
        // Esc ปิดแผงก่อน ไม่ให้ไปถึง handler Esc ของ ChatApp (ย้อนกลับหน้ารายชื่อบนมือถือ)
        e.stopPropagation();
        const focusInPanel = document.getElementById(panelId)?.contains(document.activeElement);
        setEmojiOpen(false);
        if (focusInPanel) emojiButtonRef.current?.focus();
      }}
    >
      <div className="flex items-end gap-2">
        <button
          ref={emojiButtonRef}
          type="button"
          className="btn btn-secondary size-11 shrink-0 px-0 desk:size-10 aria-expanded:bg-paper-3"
          aria-label="อีโมจิ"
          aria-expanded={emojiOpen}
          aria-controls={emojiOpen ? panelId : undefined}
          disabled={disabled}
          onClick={() => setEmojiOpen((open) => !open)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" />
            <path d="M9 9.5h.01M15 9.5h.01" strokeWidth={2.5} />
          </svg>
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <textarea
            ref={ref}
            rows={1}
            value={value}
            disabled={disabled}
            onChange={(e) => {
              setValue(e.target.value);
              rememberSelection(e.target);
            }}
            onSelect={(e) => rememberSelection(e.currentTarget)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            aria-label={`ข้อความถึง ${recipientName}`}
            aria-describedby={tooLong ? counterId : undefined}
            aria-invalid={tooLong || undefined}
            placeholder={`พิมพ์ข้อความถึง ${recipientName}`}
            className={`block w-full resize-none rounded-control bg-paper px-3 py-2 text-base text-ink placeholder:text-muted ring-1 ring-inset disabled:cursor-not-allowed disabled:opacity-45 ${
              tooLong ? "ring-danger" : "ring-rule"
            }`}
          />
          {length > MAX_MESSAGE_LENGTH - 500 && (
            <span id={counterId} className={`text-xs tabular-nums ${tooLong ? "text-danger" : "text-muted"}`}>
              {length.toLocaleString("th-TH")} / {MAX_MESSAGE_LENGTH.toLocaleString("th-TH")}
            </span>
          )}
        </div>
        <button type="submit" className="btn btn-primary" disabled={!canSend}>
          ส่ง
        </button>
      </div>
      {emojiOpen && !disabled && <EmojiPanel id={panelId} onPick={insertEmoji} />}
    </form>
  );
}
