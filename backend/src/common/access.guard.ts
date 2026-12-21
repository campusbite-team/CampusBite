import { createHash } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { verify, type JwtPayload } from 'jsonwebtoken';
import { PrismaService } from '../prisma.service';

export type Actor = {
  userId: string;
  role: 'SHOP' | 'STUDENT';
  sessionId: string;
  shopId?: string;
  recipient: string;
};
export type AuthRequest = { headers: { authorization?: string }; actor: Actor };

// Replace this adapter with the shared access guard once #18 is merged.
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly db: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const secret = process.env.JWT_ACCESS_SECRET;
    const unauthorized = new UnauthorizedException({
      code: 'UNAUTHENTICATED',
      message: 'Phiên không hợp lệ.',
    });
    if (!token || !secret || Buffer.byteLength(secret) < 32) throw unauthorized;
    let claims: JwtPayload | string;
    try {
      claims = verify(token, secret, {
        algorithms: ['HS256'],
        audience: 'campusbite-api',
        issuer: 'campusbite',
      });
    } catch {
      throw unauthorized;
    }
    if (
      typeof claims === 'string' ||
      !claims.sub ||
      !isUUID(claims.sub) ||
      (claims.sid !== undefined && !isUUID(claims.sid)) ||
      typeof claims.exp !== 'number'
    )
      throw unauthorized;
    if (claims.role !== 'STUDENT' && (claims.role !== 'SHOP' || !isUUID(claims.shopId)))
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Tài khoản không có quyền truy cập.',
      });
    // #18 should keep sid stable across refresh. Legacy #22 tokens have no refresh session.
    const userId = claims.sub.toLowerCase();
    const sessionId = createHash('sha256')
      .update(JSON.stringify([userId, claims.sid?.toLowerCase() ?? token]))
      .digest('hex');
    if (await this.db.revokedSession.findUnique({ where: { sessionId } })) throw unauthorized;
    req.actor = {
      userId,
      role: claims.role,
      ...(claims.role === 'SHOP' ? { shopId: claims.shopId.toLowerCase() } : {}),
      sessionId,
      recipient:
        claims.role === 'SHOP' ? 'shop:' + claims.shopId.toLowerCase() : 'student:' + userId,
    };
    return true;
  }
}

@Injectable()
export class StudentGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { actor } = context.switchToHttp().getRequest<AuthRequest>();
    if (actor.role !== 'STUDENT')
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Chỉ sinh viên được xem đơn của mình.',
      });
    return true;
  }
}
