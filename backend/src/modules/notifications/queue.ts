import { Prisma } from '@prisma/client';
import { pushEnabled } from './expo.service';

/** Save notifications and queue their pushes in the caller's transaction, so a rollback leaves none. */
export async function addNotifications(
  tx: Prisma.TransactionClient,
  data: Prisma.NotificationCreateManyInput[],
) {
  const notifications = await tx.notification.createManyAndReturn({ data, skipDuplicates: true });
  if (!pushEnabled() || !notifications.length) return;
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
}
