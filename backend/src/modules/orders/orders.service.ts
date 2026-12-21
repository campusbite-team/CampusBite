import { after, invalid, pageLimit, page } from '../../common/page';
import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { isUUID } from 'class-validator';
import { receipt as include, present as toOrder } from '../../store';
import { PrismaService } from '../../prisma.service';

const groups = {
  active: [OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.DELIVERING, OrderStatus.ARRIVED],
  closed: [OrderStatus.COMPLETED, OrderStatus.REJECTED, OrderStatus.CANCELLED],
};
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

  async detail(owner: { studentId: string } | { restaurantId: string }, id: string) {
    if (!isUUID(id)) invalid('orderId');
    const row = await this.db.order.findFirst({ where: { id, ...owner }, include });
    if (!row)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' });
    return toOrder(row);
  }
}
