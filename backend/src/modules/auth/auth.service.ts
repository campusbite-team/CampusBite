import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { unauthenticated } from '../../common/access.errors';
import { PrismaService } from '../../prisma.service';
import type { Credentials, Register, User } from './auth.dto';
import { DEFAULT_IMAGE } from '../../common/images';
import { hashPassword, verifyPassword } from './password';
import { refreshDigest, sessionLifetime, Tokens } from './tokens';

const profile = {
  id: true,
  email: true,
  name: true,
  role: true,
  phone: true,
  shopId: true,
  defaultPickupPointId: true,
} satisfies Prisma.UserSelect;

function toUser(row: Prisma.UserGetPayload<{ select: typeof profile }>): User {
  const { id, email, name, role, phone, shopId, defaultPickupPointId } = row;
  return {
    id,
    email,
    name,
    role,
    phone,
    shopId: shopId ?? undefined,
    defaultPickupPointId: defaultPickupPointId ?? undefined,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: PrismaService,
    private readonly tokens: Tokens,
  ) {}

  /** Vai trò do server quyết định: có thông tin quán thì là chủ quán, không thì là sinh viên. */
  async register(input: Register) {
    const { shop } = input;
    const passwordHash = await hashPassword(input.password);
    try {
      return toUser(
        await this.db.user.create({
          data: {
            email: input.email.toLowerCase(),
            role: shop ? 'SHOP' : 'STUDENT',
            passwordHash,
            name: input.name.trim(),
            phone: input.phone,
            // Ghi cùng một giao dịch: trùng email thì không để lại quán thừa.
            shop: shop && {
              create: {
                name: shop.name.trim(),
                address: shop.address.trim(),
                area: shop.address.trim(),
                imageUrl: DEFAULT_IMAGE,
                isOpen: false,
                deliveryFeeEnabled: false,
                deliveryFee: 5000,
              },
            },
          },
          select: profile,
        }),
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException({ code: 'EMAIL_IN_USE', message: 'Email đã được sử dụng.' });
      throw e;
    }
  }

  async login({ email, password }: Credentials) {
    const row = await this.db.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { ...profile, passwordHash: true },
    });
    const valid = await verifyPassword(password, row?.passwordHash);
    if (!row || !valid)
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email hoặc mật khẩu không đúng.',
      });
    const id = randomUUID();
    const expiresAt = new Date(Date.now() + sessionLifetime * 1000);
    const result = this.tokens.issue(toUser(row), id, 1, expiresAt);
    await this.db.$transaction([
      this.db.authSession.deleteMany({ where: { userId: row.id, expiresAt: { lte: new Date() } } }),
      this.db.authSession.create({
        data: {
          id,
          userId: row.id,
          expiresAt,
          refreshDigest: refreshDigest(result.refreshToken),
        },
      }),
    ]);
    return result;
  }

  private async session(token: string, purpose: 'access' | 'refresh') {
    const { id, userId, version, role, shopId } = this.tokens.read(token, purpose);
    const row = await this.db.authSession.findUnique({
      where: { id, userId, version, expiresAt: { gt: new Date() } },
      select: { id: true, version: true, expiresAt: true, user: { select: profile } },
    });
    if (!row || row.user.role !== role || (row.user.shopId ?? undefined) !== shopId)
      throw unauthenticated();
    return {
      sessionId: row.id,
      version: row.version,
      expiresAt: row.expiresAt,
      user: toUser(row.user),
    };
  }

  async authenticate(token: string) {
    const { sessionId, user } = await this.session(token, 'access');
    return { sessionId, user };
  }

  async refresh(token: string) {
    const { sessionId, version, expiresAt, user } = await this.session(token, 'refresh');
    const result = this.tokens.issue(user, sessionId, version + 1, expiresAt);
    // Only one caller can consume the current token. Logout cannot resurrect a session.
    const changed = await this.db.authSession.updateMany({
      where: {
        id: sessionId,
        userId: user.id,
        version,
        refreshDigest: refreshDigest(token),
        expiresAt: { gt: new Date() },
      },
      data: { version: { increment: 1 }, refreshDigest: refreshDigest(result.refreshToken) },
    });
    if (!changed.count) throw unauthenticated();
    return result;
  }

  async logout(sessionId: string) {
    await this.db.authSession.deleteMany({ where: { id: sessionId } });
  }
}
