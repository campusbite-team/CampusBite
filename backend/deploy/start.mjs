import { spawnSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { Tokens } from '../dist/modules/auth/tokens.js';
import { provisionAccounts } from '../prisma/provision.mjs';

const env = process.env;
const revision = env.APP_REVISION || env.RENDER_GIT_COMMIT;
const demo = env.CAMPUSBITE_DEMO === 'true';
let stage = 'configuration';

try {
  if (!/^[a-f0-9]{40}$/.test(revision ?? '')) throw new Error();
  if (!['postgres:', 'postgresql:'].includes(new URL(env.DATABASE_URL).protocol)) throw new Error();
  if (env.PORT && (!/^\d+$/.test(env.PORT) || Number(env.PORT) < 1 || Number(env.PORT) > 65535))
    throw new Error();
  // Use the same key validation as the API, before changing the database.
  new Tokens();
  if (demo) {
    const keys = [env.STUDENT1_PASSWORD, env.SHOP1_PASSWORD];
    if (
      keys.some((p) => !p || p.trim().length < 16 || p.length > 128) ||
      new Set([...keys, env.JWT_ACCESS_SECRET.trim(), env.JWT_REFRESH_SECRET.trim()]).size !== 4
    )
      throw new Error();
  }
  stage = 'prisma migrate deploy';
  // Prisma CLI output can contain connection details, even on failure.
  const result = spawnSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
    {
      stdio: 'ignore',
      timeout: 120000,
    },
  );
  if (result.status !== 0) throw new Error();
  console.log('Migrations applied for commit', revision);

  if (demo) {
    stage = 'demo seed';
    await import('../prisma/seed.mjs');
    const db = new PrismaClient();
    try {
      await provisionAccounts(db, env, ['student1', 'shop1']);
    } finally {
      await db.$disconnect();
    }
  }
  delete env.STUDENT1_PASSWORD;
  delete env.SHOP1_PASSWORD;
  stage = 'API startup';
  await import('../dist/main.js');
} catch {
  console.error('CampusBite release failed at ' + stage + '.');
  process.exit(1);
}
