import {
  applyDecorators,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { Role } from '@prisma/client';
import type { IncomingMessage } from 'node:http';
import type { User } from '../modules/auth/auth.dto';
import { AuthService } from '../modules/auth/auth.service';
import { forbidden, unauthenticated } from './access.errors';

export type Actor = { sessionId: string; user: User };
type AuthRequest = IncomingMessage & { actor: Actor; params: { shopId?: string } };
const access = Symbol('access');
export const Public = () => SetMetadata(access, 'public');
export const RequireAccess = (role?: Role) =>
  applyDecorators(
    SetMetadata(access, role ?? 'authenticated'),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' }),
    ...(role ? [ApiForbiddenResponse({ description: 'FORBIDDEN' })] : []),
  );

export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthRequest>().actor,
);

export const CurrentShop = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const { user } = ctx.switchToHttp().getRequest<AuthRequest>().actor;
  if (user.role !== 'SHOP' || !user.shopId) throw forbidden();
  return user.shopId;
});

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const policy = this.reflector.getAllAndOverride<Role | 'authenticated' | 'public'>(access, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (policy === 'public') return true;
    const request = ctx.switchToHttp().getRequest<AuthRequest>();
    const token = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    if (!token) throw unauthenticated();
    const actor = await this.auth.authenticate(token);
    if (policy !== 'authenticated' && policy !== actor.user.role) throw forbidden();
    // The legacy path can only narrow access. Store always receives the DB identity.
    const target = request.params.shopId;
    if (target !== undefined && target !== 'me' && target.toLowerCase() !== actor.user.shopId)
      throw forbidden();
    request.actor = actor;
    return true;
  }
}
