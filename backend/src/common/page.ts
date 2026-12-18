import { createHmac, timingSafeEqual } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';
export function invalid(field: string): never {
  const message = 'Tham số không hợp lệ.';
  throw new BadRequestException({
    code: 'VALIDATION_ERROR',
    message,
    errors: [{ field, message }],
  });
}

// Sign the position rather than looking up the previous row, which may have moved groups.
function signCursor(scope: string[], position: string) {
  return createHmac('sha256', process.env.JWT_ACCESS_SECRET!)
    .update(JSON.stringify([...scope, position]))
    .digest('base64url');
}
export function after(cursor: unknown, scope: string[]) {
  if (cursor === undefined) return {};
  if (typeof cursor !== 'string' || cursor.length > 120) return invalid('cursor');
  const [time, id, signature, ...extra] = cursor.split('~');
  const date = new Date(Number(time));
  const expected = signCursor(scope, time + '~' + id);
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

export function pageLimit(limit: unknown = '20') {
  if (typeof limit !== 'string' || !/^(?:[1-9]|[1-4]\d|50)$/.test(limit)) invalid('limit');
  return Number(limit);
}
export function page<T extends { createdAt: Date; id: string }>(
  rows: T[],
  limit: number,
  scope: string[],
) {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  if (!last || rows.length <= limit) return { items, nextCursor: null };
  const position = last.createdAt.getTime() + '~' + last.id;
  return { items, nextCursor: position + '~' + signCursor(scope, position) };
}
