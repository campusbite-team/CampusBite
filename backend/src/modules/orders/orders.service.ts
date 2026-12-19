import { after, invalid, pageLimit, page } from '../../common/page';
import { Injectable, NotFoundException } from '@nestjs/common';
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

@Injectable()
export class OrdersService {
  constructor(private readonly db: PrismaService) {}

  async list(studentId: string, query: Record<string, unknown>) {
    for (const key of Object.keys(query)) {
      if (!['group', 'limit', 'cursor'].includes(key)) invalid(key);
    }
    const { group, cursor } = query;
    if (group !== undefined && group !== 'active' && group !== 'closed') invalid('group');
    const limit = pageLimit(query.limit);
    const filter = group === 'active' || group === 'closed' ? group : undefined;
    const scope = ['orders-v1', studentId, filter ?? 'all'];
    const rows = await this.db.order.findMany({
      where: {
        studentId,
        status: filter ? { in: groups[filter] } : undefined,
        ...after(cursor, scope),
      },
      include,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const { items, nextCursor } = page(rows, limit, scope);
    return { items: items.map(toOrder), nextCursor };
  }

  async detail(studentId: string, id: string) {
    if (!isUUID(id)) invalid('orderId');
    const row = await this.db.order.findFirst({ where: { id, studentId }, include });
    if (!row)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' });
    return toOrder(row);
  }
}
