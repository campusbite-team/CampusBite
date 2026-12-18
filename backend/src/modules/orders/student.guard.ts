import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { verify } from 'jsonwebtoken';

export type StudentRequest = { headers: { authorization?: string }; studentId: string };

// Replace this adapter with the shared access guard once #18 is merged.
@Injectable()
export class StudentGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<StudentRequest>();
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const secret = process.env.JWT_ACCESS_SECRET;
    const unauthorized = new UnauthorizedException({
      code: 'UNAUTHENTICATED',
      message: 'Phiên không hợp lệ.',
    });
    if (!token || !secret || Buffer.byteLength(secret) < 32) throw unauthorized;
    let claims;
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
      !isUUID(claims.sub) ||
      !claims.sub ||
      typeof claims.exp !== 'number'
    )
      throw unauthorized;
    if (claims.role !== 'STUDENT')
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Chỉ sinh viên được xem đơn của mình.',
      });
    req.studentId = claims.sub.toLowerCase();
    return true;
  }
}
