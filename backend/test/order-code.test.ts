import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderCode } from '../src/order-code';

test('mã đơn có 8 ký tự và không dùng ký tự dễ nhầm', () => {
  const codes = Array.from({ length: 2000 }, orderCode);
  for (const code of codes) assert.match(code, /^CB[2-9A-HJKMNP-TV-Z]{6}$/);
  assert.ok(new Set(codes).size > 1990);
});
