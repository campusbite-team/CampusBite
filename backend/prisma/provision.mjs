import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { hashPassword } from '../dist/modules/auth/password.js';

export const accounts = ['student1', 'shop1', 'student2', 'shop2'];

export async function provision(db, file) {
  if (!existsSync(file)) {
    const keys = [
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
      ...accounts.map((a) => a.toUpperCase() + '_PASSWORD'),
    ];
    const lines = keys.map((k) => k + '=' + randomBytes(32).toString('hex'));
    writeFileSync(file, lines.join('\n') + '\n', { mode: 0o600, flag: 'wx' });
  }
  return provisionAccounts(db, parseEnv(readFileSync(file, 'utf8')), accounts);
}

export async function provisionAccounts(db, config, selected) {
  const updates = [];
  for (const [index, account] of accounts.entries()) {
    if (!selected.includes(account)) continue;
    const id = '00000000-0000-4000-8000-' + String(20 + index).padStart(12, '0');
    const email = account + '@example.invalid';
    const user = await db.user.findUnique({ where: { id, email }, select: { passwordHash: true } });
    if (!user) throw new Error('Run db:seed on the local demo database first.');
    if (user.passwordHash) continue;
    const password = config[account.toUpperCase() + '_PASSWORD'];
    if (!password || password.length < 8 || password.length > 128)
      throw new Error('Invalid local demo password');
    const passwordHash = await hashPassword(password);
    updates.push(
      db.user.updateMany({ where: { id, email, passwordHash: null }, data: { passwordHash } }),
    );
  }
  const results = await db.$transaction(updates);
  return results.reduce((total, row) => total + row.count, 0);
}
