import { createHmac, timingSafeEqual } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { PrismaService } from '../../prisma.service';

const groups = {
  active: [OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.DELIVERING, OrderStatus.ARRIVED],
  closed: [OrderStatus.COMPLETED, OrderStatus.REJECTED, OrderStatus.CANCELLED],
};
const include = {
  items: { orderBy: { position: 'asc' } },
  history: { orderBy: [{ at: 'asc' }, { version: 'asc' }] },
} satisfies Prisma.OrderInclude;

function toOrder(row: Prisma.OrderGetPayload<{ include: typeof include }>) {
  return {
    id: row.id,
    code: row.code,
    restaurantId: row.restaurantId,
    restaurantName: row.restaurantName,
    shopPhone: row.shopPhone,
    customer: { name: row.customerName, phone: row.customerPhone },
    pickupPoint: { id: row.pickupPointId, name: row.pickupPointName },
    items: row.items.map(({ dishId, name, quantity, unitPrice, note }) => ({
      dishId,
      name,
      quantity,
      unitPrice,
      note: note ?? undefined,
    })),
    note: row.note ?? undefined,
    subtotal: row.subtotal,
    deliveryFee: row.deliveryFee,
    total: row.total,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    paymentRejectionReason: row.paymentRejectionReason ?? undefined,
    status: row.status,
    etaAt: row.etaAt ?? undefined,
    createdAt: row.createdAt,
    history: row.history.map(({ status, at, reason }) => ({
      status,
      at,
      reason: reason ?? undefined,
    })),
    version: row.version,
    updatedAt: row.updatedAt,
  };
}

function invalid(field: string): never {
  const message = 'Tham số không hợp lệ.';
  throw new BadRequestException({
    code: 'VALIDATION_ERROR',
    message,
    errors: [{ field, message }],
  });
}

// Sign the position rather than looking up the previous row, which may have moved groups.
function signCursor(studentId: string, group: string, position: string) {
  return createHmac('sha256', process.env.JWT_ACCESS_SECRET!)
    .update(JSON.stringify(['orders-v1', studentId, group, position]))
    .digest('base64url');
}
function after(cursor: unknown, studentId: string, group: string): Prisma.OrderWhereInput {
  if (cursor === undefined) return {};
  if (typeof cursor !== 'string' || cursor.length > 120) return invalid('cursor');
  const [time, id, signature, ...extra] = cursor.split('~');
  const date = new Date(Number(time));
  const expected = signCursor(studentId, group, time + '~' + id);
  if (
    extra.length ||
    !isUUID(id) ||
    !Number.isFinite(date.getTime()) ||
    !signature ||
    Buffer.byteLength(signature) !== expected.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  )
    return invalid('cursor');
  return { OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { gt: id } }] };
}

@Injectable()
export class OrdersService {
  constructor(private readonly db: PrismaService) {}

  async list(studentId: string, query: Record<string, unknown>) {
    for (const key of Object.keys(query)) {
      if (!['group', 'limit', 'cursor'].includes(key)) invalid(key);
    }
    const { group, limit = '20', cursor } = query;
    if (group !== undefined && group !== 'active' && group !== 'closed') invalid('group');
    if (typeof limit !== 'string' || !/^(?:[1-9]|[1-4]\d|50)$/.test(limit)) invalid('limit');
    const filter = group === 'active' || group === 'closed' ? group : undefined;
    const rows = await this.db.order.findMany({
      where: {
        studentId,
        status: filter ? { in: groups[filter] } : undefined,
        ...after(cursor, studentId, filter ?? 'all'),
      },
      include,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: Number(limit) + 1,
    });
    const items = rows.slice(0, Number(limit)).map(toOrder);
    let nextCursor: string | null = null;
    if (rows.length > items.length) {
      const last = items[items.length - 1];
      const position = last.createdAt.getTime() + '~' + last.id;
      nextCursor = position + '~' + signCursor(studentId, filter ?? 'all', position);
    }
    return { items, nextCursor };
  }

  async detail(studentId: string, id: string) {
    if (!isUUID(id)) invalid('orderId');
    const row = await this.db.order.findFirst({ where: { id, studentId }, include });
    if (!row)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' });
    return toOrder(row);
  }
}
