import { Body, Controller, Get, Header, HttpCode, Post, Req } from '@nestjs/common';
import {
  ApiBody,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { IncomingMessage } from 'node:http';
import { CurrentActor, RequireAccess, type Actor } from './common/access.guard';
import { Order, Payment } from './models';
import { OrderId } from './modules/orders/transition-api';
import { RejectPaymentDto } from './modules/payments/payment.dto';
import { parseIfMatchVersion } from './modules/payments/payment.rules';
import { Store } from './store';

@ApiTags('Đối soát QR thử nghiệm')
@ApiResponse({ status: 400, description: 'VALIDATION_ERROR' })
@ApiResponse({ status: 401, description: 'UNAUTHENTICATED' })
@ApiResponse({ status: 403, description: 'FORBIDDEN' })
@ApiResponse({ status: 404, description: 'NOT_FOUND' })
@ApiResponse({ status: 409, description: 'PAYMENT_CONFLICT' })
@Controller()
export class PaymentController {
  constructor(private readonly store: Store) {}

  @Get('orders/:orderId/payment')
  @RequireAccess('STUDENT')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Lấy mã thử sau khi quán đã nhận đơn QR' })
  @ApiParam({ name: 'orderId', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: Payment })
  readQr(@OrderId() id: string, @CurrentActor() actor: Actor) {
    return this.store.getOrderPayment(id, actor.user.id);
  }

  @Post('orders/:orderId/payment/report')
  @RequireAccess('STUDENT')
  @HttpCode(200)
  @ApiOperation({ summary: 'Báo đã chuyển trong bản thử nghiệm' })
  @ApiParam({ name: 'orderId', type: 'string', format: 'uuid' })
  @ApiHeader({
    name: 'If-Match',
    required: true,
    description: 'Version hiện tại trong dấu nháy kép',
    schema: { type: 'string', example: '"2"' },
  })
  @ApiOkResponse({ type: Order })
  @ApiResponse({ status: 412, description: 'STALE_ORDER, currentVersion' })
  report(@OrderId() id: string, @CurrentActor() actor: Actor, @Req() request: IncomingMessage) {
    return this.store.changePayment(
      id,
      'report',
      actor.user.id,
      parseIfMatchVersion(request.headers['if-match']),
    );
  }

  @Post('shops/me/orders/:orderId/payment/confirm')
  @RequireAccess('SHOP')
  @HttpCode(200)
  @ApiOperation({ summary: 'Quán xác nhận giao dịch thử sau khi kiểm tra mã và số tiền' })
  @ApiParam({ name: 'orderId', type: 'string', format: 'uuid' })
  @ApiHeader({
    name: 'If-Match',
    required: true,
    description: 'Version hiện tại trong dấu nháy kép',
    schema: { type: 'string', example: '"3"' },
  })
  @ApiOkResponse({ type: Order })
  @ApiResponse({ status: 412, description: 'STALE_ORDER, currentVersion' })
  confirm(@OrderId() id: string, @CurrentActor() actor: Actor, @Req() request: IncomingMessage) {
    return this.store.changePayment(
      id,
      'confirm',
      actor.user.id,
      parseIfMatchVersion(request.headers['if-match']),
    );
  }

  @Post('shops/me/orders/:orderId/payment/reject')
  @RequireAccess('SHOP')
  @HttpCode(200)
  @ApiOperation({ summary: 'Báo chưa nhận được giao dịch thử' })
  @ApiParam({ name: 'orderId', type: 'string', format: 'uuid' })
  @ApiHeader({
    name: 'If-Match',
    required: true,
    description: 'Version hiện tại trong dấu nháy kép',
    schema: { type: 'string', example: '"3"' },
  })
  @ApiBody({ type: RejectPaymentDto })
  @ApiOkResponse({ type: Order })
  @ApiResponse({ status: 412, description: 'STALE_ORDER, currentVersion' })
  reject(
    @OrderId() id: string,
    @CurrentActor() actor: Actor,
    @Req() request: IncomingMessage,
    @Body() body: RejectPaymentDto,
  ) {
    return this.store.changePayment(
      id,
      'reject',
      actor.user.id,
      parseIfMatchVersion(request.headers['if-match']),
      body.reason,
    );
  }
}
