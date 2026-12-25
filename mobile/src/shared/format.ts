/** Tiền VND nguyên theo contract → "49.000đ". */
export function formatVnd(amount: number) {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${digits}đ`;
}

/** Giờ trên máy: trong ngày chỉ ghi "23:38", khác ngày ghi "23:38, 22/12/2026". */
export function formatTime(iso: string, now = new Date()) {
  const at = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  const time = `${pad(at.getHours())}:${pad(at.getMinutes())}`;
  if (at.toDateString() === now.toDateString()) return time;
  return `${time}, ${pad(at.getDate())}/${pad(at.getMonth() + 1)}/${at.getFullYear()}`;
}
