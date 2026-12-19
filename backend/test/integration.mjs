import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/app.module.js';
import { PrismaService } from '../dist/prisma.service.js';
import { VersioningType, ValidationPipe } from '@nestjs/common';
import { checkOrders } from './orders.integration.mjs';
import { checkNotifications } from './notifications.integration.mjs';

const db = new URL(process.env.DATABASE_URL);
assert.ok(
  ['127.0.0.1', 'localhost'].includes(db.hostname) && db.pathname.endsWith('_test'),
  'Use a local *_test database',
);
const app = await NestFactory.create(AppModule, { logger: false });
const prisma = app.get(PrismaService);
const id = crypto.randomUUID();
try {
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.listen(0, '127.0.0.1');
  const base = (await app.getUrl()) + '/api/v1';
  const point = await prisma.pickupPoint.create({ data: { id, name: `Test ${id}` } });
  const result = await fetch(`${base}/pickup-points`);
  assert.equal(result.status, 200);
  assert.deepEqual(
    (await result.json()).find((row) => row.id === id),
    point,
  );
  const { stdout } = await promisify(execFile)(process.execPath, ['test/api.smoke.js', base]);
  console.log(stdout);
  await checkOrders(prisma, base);
  await checkNotifications(app, prisma, base);
} finally {
  try {
    await prisma.pickupPoint.deleteMany({ where: { id } });
  } finally {
    await app.close();
  }
}
