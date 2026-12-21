import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const format = 'scrypt-32768-8-3';
const parameters = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, parameters, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return [format, salt.toString('hex'), key.toString('hex')].join('$');
}

export async function verifyPassword(password: string, encoded: string | null) {
  const [version, salt, key, ...rest] = (encoded ?? '').split('$');
  const valid =
    version === format &&
    !rest.length &&
    /^[a-f0-9]{32}$/.test(salt) &&
    /^[a-f0-9]{128}$/.test(key);
  // Unknown email and accounts without credentials still pay the same scrypt cost.
  const actual = await derive(password, valid ? Buffer.from(salt, 'hex') : Buffer.alloc(16));
  return valid && timingSafeEqual(actual, Buffer.from(key, 'hex'));
}
