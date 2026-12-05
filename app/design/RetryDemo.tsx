"use client";

import { useState } from "react";
import { MessageBubble } from "@/app/_components/chat/MessageBubble";
import type { MessageStatus } from "@/lib/types";

/** bubble ที่ส่งไม่สำเร็จ กด "ลองอีกครั้ง" แล้วจะเห็นสถานะกำลังส่งและส่งแล้ว */
export function RetryDemo() {
  const [status, setStatus] = useState<MessageStatus>("failed");

  return (
    <MessageBubble
      message={{ direction: "out", kind: "text", text: "ส่งเลขพัสดุให้แล้วนะคะ", status }}
      timeLabel="10:52"
      onRetry={() => {
        setStatus("sending");
        window.setTimeout(() => setStatus("sent"), 700);
      }}
    />
  );
}
