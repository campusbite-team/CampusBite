import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { PrismaService } from '../../prisma.service';
import type { Actor } from '../../common/access.guard';
import { forbidden, unauthenticated } from '../../common/access.errors';
import { after, invalid, page, pageLimit } from '../../common/page';

const select = {
  id: true,
  orderId: true,
  order: { select: { code: true } },
  type: true,
  createdAt: true,
  isRead: true,
} satisfies Prisma.NotificationSelect;

type Row = Prisma.NotificationGetPayload<{ select: typeof select }>;
const present = ({ order, ...item }: Row) => ({ ...item, orderCode: order.code });

// Shop alerts belong to the shop, student alerts to the account.
function recipientOf({ user }: Actor) {
  if (user.role === 'STUDENT') return 'student:' + user.id;
  if (!user.shopId) throw forbidden();
  return 'shop:' + user.shopId;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly db: PrismaService) {}

  async register(actor: Actor, deviceId: string, body: Record<string, unknown>) {
    const { sessionId } = actor;
    const recipient = recipientOf(actor);
    if (!isUUID(deviceId)) invalid('deviceId');
    const token = body?.expoPushToken;
    if (
      typeof token !== 'string' ||
      !/^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{1,256}\]$/.test(token) ||
      Object.keys(body).length !== 1
    )
      invalid('expoPushToken');
    deviceId = deviceId.toLowerCase();
    const save = this.db.$transaction(async (tx) => {
      // Serialize concurrent registration and logout for the same installation/token.
      for (const key of [deviceId, token].sort()) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`;
      }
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
    await save.catch((error: unknown) => {
      // The session was signed out after the guard had accepted this request.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003')
        throw unauthenticated();
      throw error;
    });
  }

  async remove({ sessionId }: Actor, deviceId: string) {
    if (!isUUID(deviceId)) invalid('deviceId');
    await this.db.pushDevice.deleteMany({ where: { sessionId, deviceId } });
  }

  async list(actor: Actor, query: Record<string, unknown>) {
    const recipient = recipientOf(actor);
    for (const key of Object.keys(query))
      if (!['unreadOnly', 'limit', 'cursor'].includes(key)) invalid(key);
    const { unreadOnly = 'false', cursor } = query;
    if (unreadOnly !== 'false' && unreadOnly !== 'true') invalid('unreadOnly');
    const limit = pageLimit(query.limit);
    const scope = ['notifications-v1', actor.user.id, recipient, unreadOnly];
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
    return page(rows.map(present), limit, scope);
  }

  async read(actor: Actor, id: string, body: Record<string, unknown>) {
    if (!isUUID(id)) invalid('notificationId');
    if (body?.isRead !== true || Object.keys(body).length !== 1) invalid('isRead');
    const [item] = await this.db.notification.updateManyAndReturn({
      where: { id, recipient: recipientOf(actor) },
      data: { isRead: true },
      select,
    });
    if (!item)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy thông báo.' });
    return present(item);
  }
}
