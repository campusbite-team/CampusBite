import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { NotificationType, OrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma.service';
import { ExpoService, message } from './expo.service';

const events: Partial<Record<OrderStatus, NotificationType>> = {
  PENDING: 'NEW_ORDER',
  PREPARING: 'PREPARING',
  DELIVERING: 'DELIVERING',
  ARRIVED: 'ARRIVED',
  REJECTED: 'REJECTED',
};
const receiptDelay = 15 * 60_000;

@Injectable()
export class NotificationWorker implements OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private active = false;
  constructor(
    private readonly db: PrismaService,
    private readonly expo: ExpoService,
  ) {}

  start() {
    this.timer = setInterval(() => {
      if (this.active) return;
      this.active = true;
      this.runOnce()
        .catch(() => Logger.error('Notification worker failed. Will retry on next tick.'))
        .finally(() => {
          this.active = false;
        });
    }, 3000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async runOnce() {
    await this.collect();
    if (!this.expo.enabled) return;
    const due = await this.db.pushDelivery.findMany({
      where: { nextAttempt: { lte: new Date() } },
      orderBy: { nextAttempt: 'asc' },
      take: 50,
      select: { id: true },
    });
    for (let offset = 0; offset < due.length; offset += 5) {
      await Promise.all(due.slice(offset, offset + 5).map((row) => this.deliver(row.id)));
    }
  }

  // The order writers commit OrderEvent with the order. Only committed events are visible here.
  private async collect() {
    await this.db.$transaction(async (tx) => {
      const rows = await tx.orderEvent.findMany({
        where: { notification: null, status: { in: Object.keys(events) as OrderStatus[] } },
        select: {
          orderId: true,
          version: true,
          at: true,
          status: true,
          order: { select: { restaurantId: true, studentId: true } },
        },
        orderBy: [{ at: 'asc' }, { orderId: 'asc' }, { version: 'asc' }],
        take: 100,
      });
      if (!rows.length) return;
      const notifications = await tx.notification.createManyAndReturn({
        data: rows.map(({ orderId, version, at, status, order }) => ({
          orderId,
          version,
          createdAt: at,
          type: events[status],
          recipient:
            status === 'PENDING' ? 'shop:' + order.restaurantId : 'student:' + order.studentId,
        })),
        skipDuplicates: true,
      });
      if (!this.expo.enabled || !notifications.length) return;
      const devices = await tx.pushDevice.findMany({
        where: {
          recipient: { in: notifications.map((n) => n.recipient) },
          session: { expiresAt: { gt: new Date() } },
        },
        select: { recipient: true, id: true, registeredAt: true },
      });
      // Use the polling clock for new work as well as retries.
      const nextAttempt = new Date();
      const deliveries = notifications.flatMap((n) =>
        devices
          .filter((d) => d.recipient === n.recipient && d.registeredAt <= n.createdAt)
          .map((d) => ({ bindingId: d.id, eventId: n.id, nextAttempt })),
      );
      if (deliveries.length) await tx.pushDelivery.createMany({ data: deliveries });
    });
  }

  private async deliver(id: string) {
    // Claim a short lease. Never hold a DB transaction while calling Expo.
    const lease = new Date(Date.now() + 60_000);
    const claimed = await this.db.pushDelivery.updateMany({
      where: { id, nextAttempt: { lte: new Date() } },
      data: { nextAttempt: lease, attempts: { increment: 1 } },
    });
    if (!claimed.count) return;
    const job = await this.db.pushDelivery.findUnique({
      where: { id },
      include: {
        device: { select: { token: true } },
        notification: {
          include: {
            source: { select: { order: { select: { etaAt: true, status: true } }, status: true } },
          },
        },
      },
    });
    if (!job) return; // Unregistered or moved to a new account.
    const { notification, device, ticketId, attempts } = job;
    const { order, status } = notification.source;
    const where = { id, nextAttempt: lease };
    if (!ticketId && order.status !== status) {
      await this.db.pushDelivery.updateMany({
        where,
        data: { nextAttempt: null, outcome: 'SUPERSEDED' },
      });
      return;
    }
    const result = ticketId
      ? await this.expo.receipt(ticketId)
      : await this.expo.send(message(device.token, notification, order.etaAt));
    if (result === 'UNREGISTERED') {
      await this.db.pushDevice.deleteMany({ where: { id: job.bindingId } });
      return;
    }
    if (typeof result === 'object') {
      await this.db.pushDelivery.updateMany({
        where,
        data: {
          ticketId: result.ticketId,
          attempts: 0,
          nextAttempt: new Date(Date.now() + receiptDelay),
        },
      });
      return;
    }
    if (result === 'RETRY' && attempts < 5) {
      const delay = ticketId ? receiptDelay : 30_000 * 2 ** (attempts - 1);
      await this.db.pushDelivery.updateMany({
        where,
        data: { nextAttempt: new Date(Date.now() + delay) },
      });
      return;
    }
    await this.db.pushDelivery.updateMany({
      where,
      data: { nextAttempt: null, outcome: result === 'ACCEPTED' ? 'PROVIDER_ACCEPTED' : 'FAILED' },
    });
  }
}
