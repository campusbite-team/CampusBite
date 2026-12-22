/**
 * Bỏ dấu và chữ hoa giống cột "searchText" (migration 202612220004_restaurant_search), để gõ "com"
 * hay "CƠM" đều ra "Cơm tấm". Ký tự % _ \ người dùng gõ được tìm nguyên văn, không phải đại diện.
 */
export function searchPattern(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim()
    .replace(/[\\%_]/g, '\\$&');
}
