import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

export function unauthenticated() {
  return new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Phiên không hợp lệ.' });
}

export function forbidden(message = 'Không có quyền với tài nguyên này.') {
  return new ForbiddenException({ code: 'FORBIDDEN', message });
}
