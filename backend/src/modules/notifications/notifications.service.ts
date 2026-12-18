import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { PrismaService } from '../../prisma.service';
import type { Actor } from '../../common/access.guard';
import { after, invalid, page, pageLimit } from '../../common/page';

const select = { id: true, orderId: true, type: true, createdAt: true, isRead: true };

@Injectable()
export class NotificationsService {
  constructor(private readonly db: PrismaService) {}

  async register({ recipient, sessionId }: Actor, deviceId: string, body: Record<string, unknown>) {
    if (!isUUID(deviceId)) invalid('deviceId');
    const token = body?.expoPushToken;
    if (
      typeof token !== 'string' ||
      !/^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{1,256}\]$/.test(token) ||
      Object.keys(body).length !== 1
    )
      invalid('expoPushToken');
    deviceId = deviceId.toLowerCase();
    await this.db.$transaction(async (tx) => {
      // Serialize concurrent registration and logout for the same session/installation/token.
      for (const key of [sessionId, deviceId, token].sort()) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`;
      }
      if (await tx.revokedSession.findUnique({ where: { sessionId } }))
        throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Phiên đã kết thúc.' });
      const current = await tx.pushDevice.findUnique({ where: { deviceId } });
      if (
        current?.sessionId === sessionId &&
        current.token === token &&
        current.recipient === recipient
      )
        return;
      await tx.pushDevice.deleteMany({ where: { OR: [{ deviceId }, { token }] } });
      await tx.pushDevice.create({ data: { deviceId, token, sessionId, recipient } });
    });
  }

  async remove({ sessionId }: Actor, deviceId: string) {
    if (!isUUID(deviceId)) invalid('deviceId');
    await this.db.pushDevice.deleteMany({ where: { sessionId, deviceId } });
  }

  async logout({ sessionId }: Actor) {
    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${sessionId},0))`;
      await tx.revokedSession.upsert({ where: { sessionId }, create: { sessionId }, update: {} });
      await tx.pushDevice.deleteMany({ where: { sessionId } });
    });
  }

  async list({ userId, recipient }: Actor, query: Record<string, unknown>) {
    for (const key of Object.keys(query))
      if (!['unreadOnly', 'limit', 'cursor'].includes(key)) invalid(key);
    const { unreadOnly = 'false', cursor } = query;
    if (unreadOnly !== 'false' && unreadOnly !== 'true') invalid('unreadOnly');
    const limit = pageLimit(query.limit);
    const scope = ['notifications-v1', userId, recipient, unreadOnly];
    const rows = await this.db.notification.findMany({
      where: {
        recipient,
        isRead: unreadOnly === 'true' ? false : undefined,
        ...after(cursor, scope),
      },
      select,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: limit + 1,
    });
    return page(rows, limit, scope);
  }

  async read({ recipient }: Actor, id: string, body: Record<string, unknown>) {
    if (!isUUID(id)) invalid('notificationId');
    if (body?.isRead !== true || Object.keys(body).length !== 1) invalid('isRead');
    const [item] = await this.db.notification.updateManyAndReturn({
      where: { id, recipient },
      data: { isRead: true },
      select,
    });
    if (!item)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy thông báo.' });
    return item;
  }
}
