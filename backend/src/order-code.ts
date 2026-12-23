import { randomInt } from 'node:crypto';
import { Prisma } from '@prisma/client';

/** Bỏ 0 O 1 I L U vì dễ đọc nhầm khi sinh viên đọc mã cho quán. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Mã ngắn để người đọc, ví dụ CB7K3M9Q. Quyền xem đơn vẫn dựa vào id. */
export function orderCode() {
  let code = 'CB';
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

/** Mã vừa sinh đã thuộc về đơn khác. */
export function isCodeTaken(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002')
    return false;
  const target = error.meta?.target;
  return Array.isArray(target) && target.length === 1 && target[0] === 'code';
}
