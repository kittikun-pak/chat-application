"use client";

import { useRef } from "react";
import { LineOaQr } from "./LineOaQr";

type LineOaMenuProps = {
  /** ลิงก์เพิ่มเพื่อน LINE OA */
  oaUrl?: string;
};

/** เมนูท้ายรายชื่อแชท: กดแล้วเปิดหน้าต่าง QR เพิ่มเพื่อน LINE OA */
export function LineOaMenu({ oaUrl }: LineOaMenuProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary w-full"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        เพิ่มเพื่อน LINE OA
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="line-oa-dialog-title"
        className="m-auto rounded-bubble bg-paper p-6 text-ink shadow-pop backdrop:bg-ink/40"
        // คลิกพื้นหลังนอกกล่อง = ปิด
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="flex flex-col items-center gap-4">
          <h2 id="line-oa-dialog-title" className="text-name font-semibold">
            เพิ่มเพื่อน LINE OA
          </h2>
          <LineOaQr oaUrl={oaUrl} />
          <button type="button" className="btn btn-secondary" onClick={() => dialogRef.current?.close()}>
            ปิด
          </button>
        </div>
      </dialog>
    </>
  );
}
