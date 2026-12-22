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

export const examples = parse(
  readFileSync(new URL('../../docs/api/openapi.yaml', import.meta.url), 'utf8'),
).components.examples;
export const seededId = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
export const students = { A: randomUUID(), B: randomUUID() };
// Open a session in the database, then sign an access token for it like the auth module does.
export async function openSession(db, userId, { expiresIn = 900, shopId } = {}) {
  const { id: sid, version } = await db.authSession.create({
    data: {
      id: randomUUID(),
      userId,
      refreshDigest: randomBytes(32).toString('hex'),
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  return jwt.sign(
    { sid, version, role: shopId ? 'SHOP' : 'STUDENT', shopId, purpose: 'access' },
    process.env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      subject: userId,
      issuer: 'campusbite',
      audience: 'campusbite-api',
      expiresIn,
    },
  );
}

export async function createStudents(db) {
  await db.user.createMany({
    data: Object.values(students).map((id) => ({
      id,
      email: id + '@example.invalid',
      role: 'STUDENT',
      name: 'Sinh viên thử',
      phone: '0000000000',
    })),
  });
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
      pickupName: pickupPoint.name,
      items: { create: items.map((line, position) => ({ ...line, position })) },
      history: { create: history.map((event, index) => ({ ...event, version: index + 1 })) },
      ...changes,
    },
  });
}

export async function cleanOrders(db) {
  const ids = Object.values(students);
  const owned = { studentId: { in: ids } };
  await db.$transaction([
    db.payment.deleteMany({ where: { order: owned } }),
    db.orderLine.deleteMany({ where: { order: owned } }),
    db.orderEvent.deleteMany({ where: { order: owned } }),
    db.order.deleteMany({ where: owned }),
    db.user.deleteMany({ where: { id: { in: ids } } }),
  ]);
}
