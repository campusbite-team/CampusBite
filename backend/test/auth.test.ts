import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { hashPassword, verifyPassword } from '../src/modules/auth/password';
import { Tokens } from '../src/modules/auth/tokens';

test('passwords use independent salts and malformed or missing hashes never authenticate', async () => {
  const password = randomBytes(20).toString('hex');
  const hash = await hashPassword(password);
  assert.ok(hash !== (await hashPassword(password)));
  assert.ok(await verifyPassword(password, hash));
  for (const invalid of [null, password, hash.slice(0, -1), hash + '$extra'])
    assert.equal(await verifyPassword(password, invalid), false);
});

test('API requires two distinct JWT signing keys of at least 32 bytes', (t) => {
  const names = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
  for (const name of names) {
    const initial = process.env[name];
    t.after(() => {
      if (initial === undefined) delete process.env[name];
      else process.env[name] = initial;
    });
    delete process.env[name];
  }
  assert.throws(() => new Tokens(), /JWT_ACCESS_SECRET/);
  process.env.JWT_ACCESS_SECRET = randomBytes(32).toString('hex');
  process.env.JWT_REFRESH_SECRET = 'short';
  assert.throws(() => new Tokens(), /JWT_REFRESH_SECRET/);
  process.env.JWT_REFRESH_SECRET = process.env.JWT_ACCESS_SECRET;
  assert.throws(() => new Tokens(), /must differ/);
  process.env.JWT_REFRESH_SECRET = randomBytes(32).toString('hex');
  assert.doesNotThrow(() => new Tokens());
});
