import { Suspense } from "react";
import { ChatApp } from "./_components/ChatApp";
import { ConversationListSkeleton } from "./_components/ConversationList";

export default function Home() {
  return (
    // ChatApp อ่าน ?u= จาก URL จึงต้องอยู่ใน Suspense (static shell คือ skeleton นี้)
    <Suspense fallback={<ChatShell />}>
      <ChatApp oaUrl={process.env.LINE_OA_URL} />
    </Suspense>
  );
}

function ChatShell() {
  return (
    <div className="grid h-dvh grid-cols-1 desk:grid-cols-[320px_minmax(0,1fr)]">
      <nav aria-label="รายชื่อแชท" className="flex min-h-0 flex-col border-rule bg-paper-2 desk:border-r">
        <h1 className="flex h-14 shrink-0 items-center px-4 text-lg font-semibold">แชท</h1>
        <div className="px-2">
          <ConversationListSkeleton />
        </div>
      </nav>
      <main className="hidden bg-paper desk:flex" />
    </div>
  );
}
