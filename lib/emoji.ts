/**
 * ชุดอีโมจิในแผงของช่องพิมพ์ คัดมาสำหรับงานตอบแชทร้านค้า
 * ใช้เฉพาะอีโมจิตัวเดียว (ไม่ใช้ ZWJ sequence) เพื่อให้แสดงได้ทั้งในเว็บและในแอป LINE ทุกเครื่อง
 * อีโมจิอื่น ๆ ใช้แป้นอีโมจิของระบบได้ (macOS: ⌃⌘Space, Windows: Win+.)
 */
export const EMOJI_GROUPS: readonly { label: string; emojis: readonly string[] }[] = [
  { label: "หน้ายิ้ม", emojis: ["😀", "😊", "😂", "🥹", "😍", "🥰", "😘", "😉", "🙂", "🤔", "😅", "😢", "😭", "😮", "😴", "🙏"] },
  { label: "มือ", emojis: ["👍", "👌", "👏", "🙌", "🤝", "✌️", "👋", "💪"] },
  { label: "หัวใจและสัญลักษณ์", emojis: ["❤️", "💕", "💯", "✨", "🎉", "🔥", "✅", "❌", "⭐", "⚠️"] },
  { label: "ร้านค้า", emojis: ["📦", "🚚", "🛍️", "🛒", "💰", "💳", "🧾", "🎁", "📍", "⏰", "📞", "📸"] },
];

/**
 * แทรกข้อความแทนช่วงที่เลือก [start, end) แล้วคืนตำแหน่ง caret หลังข้อความที่แทรก
 * start/end เป็น index แบบ UTF-16 เหมือน selectionStart/selectionEnd ของ textarea
 */
export function insertText(value: string, start: number, end: number, insert: string): { value: string; caret: number } {
  const from = clamp(Math.min(start, end), 0, value.length);
  const to = clamp(Math.max(start, end), 0, value.length);
  return { value: value.slice(0, from) + insert + value.slice(to), caret: from + insert.length };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}
