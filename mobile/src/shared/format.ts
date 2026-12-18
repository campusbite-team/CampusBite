/** Tiền VND nguyên theo contract → "49.000đ". */
export function formatVnd(amount: number) {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${digits}đ`;
}
