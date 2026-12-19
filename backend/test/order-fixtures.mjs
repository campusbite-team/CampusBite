import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import jwt from 'jsonwebtoken';
import { parse } from 'yaml';

const db = new URL(process.env.DATABASE_URL);
assert.ok(
  ['127.0.0.1', 'localhost'].includes(db.hostname) && db.pathname.endsWith('_test'),
  'Use a local *_test database',
);
process.env.JWT_ACCESS_SECRET = randomBytes(32).toString('hex');

export const examples = parse(
  readFileSync(new URL('../../docs/api/openapi.yaml', import.meta.url), 'utf8'),
).components.examples;
export const students = { A: randomUUID(), B: randomUUID() };
export function session(id, role = 'STUDENT', expiresIn = 3600, claims = {}) {
  return {
    user: { id, role },
    accessToken: jwt.sign({ role, ...claims }, process.env.JWT_ACCESS_SECRET, {
      subject: id,
      issuer: 'campusbite',
      audience: 'campusbite-api',
      expiresIn,
      algorithm: 'HS256',
    }),
  };
}

export async function seedOrder(prisma, studentId, sample, changes = {}) {
  const { customer, pickupPoint, items, history, ...fields } = examples[sample].value;
  const id = randomUUID();
  return prisma.order.create({
    data: {
      ...fields,
      studentId,
      id,
      code: 'CB' + id.slice(0, 6).toUpperCase(),
      customerName: customer.name,
      customerPhone: customer.phone,
      pickupPointId: pickupPoint.id,
      pickupPointName: pickupPoint.name,
      items: { create: items.map((line, position) => ({ ...line, position })) },
      history: { create: history.map((event, index) => ({ ...event, version: index + 1 })) },
      ...changes,
    },
  });
}

export function cleanOrders(prisma) {
  return prisma.order.deleteMany({ where: { studentId: { in: Object.values(students) } } });
}
