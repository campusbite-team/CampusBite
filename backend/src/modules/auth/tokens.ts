import { Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { isUUID } from 'class-validator';
import { sign, verify } from 'jsonwebtoken';
import { unauthenticated } from '../../common/access.errors';
import type { Session, User } from './auth.dto';

const issuer = 'campusbite';
const audience = 'campusbite-api';
export const sessionLifetime = 30 * 24 * 60 * 60;
const accessLifetime = 900;

type Purpose = 'access' | 'refresh';

export function refreshDigest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function key(name: string) {
  const value = process.env[name]?.trim();
  if (!value || Buffer.byteLength(value) < 32)
    throw new Error(name + ' must contain at least 32 bytes');
  return value;
}

@Injectable()
export class Tokens {
  private readonly keys = {
    access: key('JWT_ACCESS_SECRET'),
    refresh: key('JWT_REFRESH_SECRET'),
  };

  constructor() {
    if (this.keys.access === this.keys.refresh) throw new Error('JWT signing keys must differ');
  }

  issue(user: User, sid: string, version: number, expiresAt: Date): Session {
    const now = Math.floor(Date.now() / 1000);
    const end = Math.floor(expiresAt.getTime() / 1000);
    const expiresInSeconds = Math.min(accessLifetime, end - now);
    if (expiresInSeconds <= 0) throw unauthenticated();
    const token = (purpose: Purpose, exp: number) =>
      sign(
        { sid, version, role: user.role, shopId: user.shopId, purpose, iat: now, exp },
        this.keys[purpose],
        { algorithm: 'HS256', issuer, audience, subject: user.id, jwtid: randomUUID() },
      );
    return {
      accessToken: token('access', now + expiresInSeconds),
      refreshToken: token('refresh', end),
      expiresInSeconds,
      user,
    };
  }

  read(token: string, purpose: Purpose) {
    try {
      const claims = verify(token, this.keys[purpose], { algorithms: ['HS256'], issuer, audience });
      if (
        typeof claims !== 'string' &&
        claims.purpose === purpose &&
        typeof claims.exp === 'number' &&
        isUUID(claims.sub) &&
        isUUID(claims.sid) &&
        Number.isSafeInteger(claims.version) &&
        claims.version > 0 &&
        claims.version <= 2147483647
      ) {
        return {
          id: String(claims.sid),
          userId: claims.sub,
          version: Number(claims.version),
          role: claims.role as unknown,
          shopId: claims.shopId as unknown,
        };
      }
    } catch {
      // Never expose a token or verification details to the client or logs.
    }
    throw unauthenticated();
  }
}
