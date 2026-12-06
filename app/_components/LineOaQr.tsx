import Image from "next/image";

type LineOaQrProps = {
  /** ลิงก์เพิ่มเพื่อน LINE OA (ถ้ามี จะแสดงลิงก์ใต้ QR ด้วย) */
  oaUrl?: string;
};

/** QR code ให้ผู้ใช้สแกนเพิ่มเพื่อน LINE OA */
export function LineOaQr({ oaUrl }: LineOaQrProps) {
  return (
    <figure className="flex w-fit flex-col items-center gap-2">
      <Image
        src="https://qr-official.line.me/gs/M_235jxsgj_GW.png?oat_content=qr"
        alt="QR code สำหรับเพิ่มเพื่อน LINE OA"
        width={160}
        height={160}
        className="rounded-control border border-rule bg-white p-2"
      />
      <figcaption className="text-center text-sm text-ink-2">สแกนเพื่อเพิ่มเพื่อน LINE OA</figcaption>
      {oaUrl && (
        <a
          href={oaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-control text-sm font-semibold text-accent underline underline-offset-2"
        >
          หรือกดเพิ่มเพื่อนที่นี่
        </a>
      )}
    </figure>
  );
}
