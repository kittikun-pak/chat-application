"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { MAX_MESSAGE_LENGTH } from "@/lib/constants";

const MAX_ROWS = 6;
const LINE_HEIGHT = 24;

type ComposerProps = {
  recipientName: string;
  onSend?: (text: string) => void;
  initialValue?: string;
  disabled?: boolean;
};

export function Composer({ recipientName, onSend, initialValue = "", disabled = false }: ComposerProps) {
  const [value, setValue] = useState(initialValue);
  const ref = useRef<HTMLTextAreaElement>(null);
  const counterId = useId();

  const length = Array.from(value).length;
  const tooLong = length > MAX_MESSAGE_LENGTH;
  const canSend = !disabled && value.trim().length > 0 && !tooLong;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_ROWS * LINE_HEIGHT + 16)}px`;
  }, [value]);

  function send() {
    if (!canSend) return;
    onSend?.(value.trim());
    setValue("");
  }

  return (
    <form
      className="flex items-end gap-2 border-t border-rule bg-paper-2 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <textarea
          ref={ref}
          rows={1}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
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
    </form>
  );
}
