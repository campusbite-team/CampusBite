import {
  BadRequestException,
  Controller,
  Req,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { IncomingMessage } from 'node:http';
import { Order } from './models';
import { Store } from './store';

// Local seed accounts only. Replace with the session principal from #18.
// No fallback credentials or shop IDs supplied by the request.
function demoActor(header: string | undefined, role: 'STUDENT' | 'SHOP') {
  const accounts = [
    {
      role: 'STUDENT',
      id: '00000000-0000-4000-8000-000000000020',
      token: process.env.DEMO_STUDENT_TOKEN,
    },
    {
      role: 'SHOP',
      id: '00000000-0000-4000-8000-000000000021',
      token: process.env.DEMO_SHOP_1_TOKEN,
    },
    {
      role: 'SHOP',
      id: '00000000-0000-4000-8000-000000000023',
      token: process.env.DEMO_SHOP_2_TOKEN,
    },
  ];
  const matches = accounts.filter((a) => a.token && header === 'Bearer ' + a.token);
  if (process.env.NODE_ENV === 'production' || matches.length !== 1)
    throw new UnauthorizedException({
      code: 'UNAUTHENTICATED',
      message: 'Phiên demo không hợp lệ.',
    });
  if (matches[0].role !== role)
    throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Sai vai trò.' });
  return matches[0].id;
}

function parseVersion(value?: string) {
  if (!value || !/^"[1-9][0-9]*"$/.test(value) || !Number.isSafeInteger(Number(value.slice(1, -1))))
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'If-Match phải là version trong dấu nháy kép.',
      errors: [{ field: 'If-Match', message: 'Ví dụ "2"' }],
    });
  return Number(value.slice(1, -1));
}

@ApiTags('Đối soát QR thử nghiệm')
@ApiBearerAuth()
@ApiHeader({
  name: 'If-Match',
  required: true,
  description: 'Version hiện tại trong dấu nháy kép',
  schema: { type: 'string', example: '"2"' },
})
@ApiOkResponse({ type: Order })
@ApiResponse({ status: 400, description: 'VALIDATION_ERROR' })
@ApiResponse({ status: 401, description: 'UNAUTHENTICATED' })
@ApiResponse({ status: 403, description: 'FORBIDDEN' })
@ApiResponse({ status: 404, description: 'NOT_FOUND' })
@ApiResponse({ status: 409, description: 'PAYMENT_CONFLICT' })
@ApiResponse({ status: 412, description: 'STALE_ORDER, currentVersion' })
@Controller()
export class PaymentController {
  constructor(private readonly store: Store) {}

  @Post('orders/:orderId/payment/report')
  @HttpCode(200)
  report(@Param('orderId', ParseUUIDPipe) id: string, @Req() request: IncomingMessage) {
    return this.store.changePayment(
      id,
      'report',
      demoActor(request.headers.authorization, 'STUDENT'),
      parseVersion(request.headers['if-match']),
    );
  }

  @Post('shops/me/orders/:orderId/payment/confirm')
  @HttpCode(200)
  confirm(@Param('orderId', ParseUUIDPipe) id: string, @Req() request: IncomingMessage) {
    return this.store.changePayment(
      id,
      'confirm',
      demoActor(request.headers.authorization, 'SHOP'),
      parseVersion(request.headers['if-match']),
    );
  }
}
