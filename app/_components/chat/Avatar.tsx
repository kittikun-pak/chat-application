import Image from "next/image";

type AvatarProps = {
  name: string;
  pictureUrl?: string;
  size?: 32 | 40;
};

export function Avatar({ name, pictureUrl, size = 40 }: AvatarProps) {
  const sizeClass = size === 40 ? "size-10 text-name" : "size-8 text-sm";

  if (pictureUrl) {
    return (
      <Image
        src={pictureUrl}
        alt=""
        width={size}
        height={size}
        className={`${sizeClass} shrink-0 rounded-pill object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-pill bg-paper-3 font-semibold text-ink-2`}
    >
      {Array.from(name.trim())[0] ?? "?"}
    </span>
  );
}
