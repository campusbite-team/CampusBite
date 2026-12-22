import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { invalidOrderField } from './transitions';

type Scope = { userId: string; restaurantId: string; status?: string };

// Bind the position to the account, shop and status filter. The previous row may
// have moved to another status by the time the next page is requested.
function signature(scope: Scope, position: string) {
  return createHmac('sha256', process.env.JWT_ACCESS_SECRET!)
    .update(
      JSON.stringify(['shop-orders-v1', scope.userId, scope.restaurantId, scope.status, position]),
    )
    .digest('base64url');
}

export function shopCursor(scope: Scope, row: { id: string; createdAt: Date }) {
  const position = row.createdAt.getTime() + '~' + row.id;
  return position + '~' + signature(scope, position);
}

export function afterShopCursor(scope: Scope, cursor?: string): Prisma.OrderWhereInput {
  if (cursor === undefined) return {};
  const [time, id, mac, ...extra] = cursor.split('~');
  const createdAt = new Date(Number(time));
  const expected = signature(scope, time + '~' + id);
  if (
    extra.length ||
    !isUUID(id) ||
    !Number.isFinite(createdAt.getTime()) ||
    !mac ||
    Buffer.byteLength(mac) !== expected.length ||
    !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))
  )
    throw invalidOrderField('cursor', 'Tải lại danh sách từ trang đầu.');
  return { OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { gt: id } }] };
}
