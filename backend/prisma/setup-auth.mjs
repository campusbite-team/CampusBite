import { PrismaClient } from '@prisma/client';
import { provision } from './provision.mjs';

const url = new URL(process.env.DATABASE_URL);
if (
  process.env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1'].includes(url.hostname) ||
  url.pathname !== '/campusbite' ||
  url.search ||
  url.protocol !== 'postgresql:'
) {
  throw new Error('Only the local campusbite demo database is supported.');
}

const file = new URL('../.env.auth.local', import.meta.url);
const db = new PrismaClient();
try {
  const count = await provision(db, file);
  console.log('Local demo accounts initialized:', count, '(existing passwords preserved)');
} finally {
  await db.$disconnect();
}
