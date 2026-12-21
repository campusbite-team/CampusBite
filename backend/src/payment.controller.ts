import {
  BadRequestException,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { IncomingMessage } from 'node:http';
import { CurrentActor, RequireAccess, type Actor } from './common/access.guard';
import { Order } from './models';
import { Store } from './store';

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
  @RequireAccess('STUDENT')
  @HttpCode(200)
  report(
    @Param('orderId', ParseUUIDPipe) id: string,
    @CurrentActor() actor: Actor,
    @Req() request: IncomingMessage,
  ) {
    return this.store.changePayment(
      id,
      'report',
      actor.user.id,
      parseVersion(request.headers['if-match']),
    );
  }

  @Post('shops/me/orders/:orderId/payment/confirm')
  @RequireAccess('SHOP')
  @HttpCode(200)
  confirm(
    @Param('orderId', ParseUUIDPipe) id: string,
    @CurrentActor() actor: Actor,
    @Req() request: IncomingMessage,
  ) {
    return this.store.changePayment(
      id,
      'confirm',
      actor.user.id,
      parseVersion(request.headers['if-match']),
    );
  }
}
