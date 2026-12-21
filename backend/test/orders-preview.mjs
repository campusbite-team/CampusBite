// Local UI preview only. This controller is never part of AppModule or dist.
import assert from 'node:assert/strict';
import { NestFactory } from '@nestjs/core';
import { VersioningType } from '@nestjs/common';
import { AppModule } from '../dist/app.module.js';
import { PrismaService } from '../dist/prisma.service.js';
import { NotificationWorker } from '../dist/modules/notifications/notification.worker.js';
import {
  seededId,
  cleanOrders,
  createStudents,
  seedOrder,
  session,
  students,
} from './order-fixtures.mjs';

assert.notEqual(process.env.NODE_ENV, 'production');
const app = await NestFactory.create(AppModule, { logger: false });
app.setGlobalPrefix('api');
app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
app.enableCors({ origin: /^http:\/\/(localhost|127\.0\.0\.1):8081$/ });
const db = app.get(PrismaService);
async function close() {
  try {
    await cleanOrders(db);
  } finally {
    await app.close();
  }
}
try {
  await createStudents(db);
  for (const [code, sample] of Object.entries({
    CB8842: 'COD_COMPLETED',
    CB8846: 'QR_ARRIVED',
    CB8844: 'COD_REJECTED',
    CB8845: 'COD_CANCELLED',
  })) {
    await seedOrder(db, students.A, sample, { code });
  }
  await seedOrder(db, students.B, 'QR_COMPLETED', { code: 'CB9021' });
  for (const [key, id] of Object.entries(students)) {
    app.getHttpAdapter().post('/api/v1/test/session/' + key, (_req, res) => res.json(session(id)));
  }
  process.env.EXPO_PUSH_ENABLED = 'false';
  await app.get(NotificationWorker).runOnce();
  app
    .getHttpAdapter()
    .post('/api/v1/test/session/shop', (_req, res) =>
      res.json(session(seededId(21), 'SHOP', 3600, { shopId: seededId(1) })),
    );
  await app.listen(3022, '127.0.0.1');
  console.log('Order preview at http://127.0.0.1:3022/api/v1');
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
} catch (error) {
  await close();
  throw error;
}
