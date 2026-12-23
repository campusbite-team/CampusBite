import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { Register } from '../src/modules/auth/auth.dto';

const student = {
  email: 'new@example.invalid',
  password: 'only-for-examples',
  name: 'Người thử',
  phone: '0123456789',
};
const shop = { name: 'Quán mới', address: 'Cổng C' };
// Cùng tuỳ chọn với ValidationPipe trong main.ts.
const errors = (body: object) =>
  validateSync(plainToInstance(Register, body), { whitelist: true, forbidNonWhitelisted: true });

test('đăng ký nhận sinh viên hoặc quán đủ thông tin', () => {
  assert.deepEqual(errors(student), []);
  assert.deepEqual(errors({ ...student, shop }), []);
});

test('đăng ký từ chối thông tin quán sai và trường tự khai', () => {
  for (const bad of [
    null,
    [],
    [shop],
    'Quán',
    { name: 'Quán mới' },
    { ...shop, name: '  ' },
    { ...shop, address: 'x'.repeat(201) },
    { ...shop, isOpen: true },
  ])
    assert.notEqual(errors({ ...student, shop: bad }).length, 0, JSON.stringify(bad));
  assert.notEqual(errors({ ...student, role: 'SHOP' }).length, 0);
});
