import { Controller, Get, Header, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { AccessGuard, StudentGuard, type AuthRequest } from '../../common/access.guard';

@ApiTags('Sinh viên')
@ApiBearerAuth()
@ApiResponse({ status: 400, description: 'Tham số không hợp lệ' })
@ApiResponse({ status: 401, description: 'Phiên không hợp lệ' })
@ApiResponse({ status: 403, description: 'Cần tài khoản sinh viên' })
@UseGuards(AccessGuard, StudentGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'myOrders', summary: 'Xem đơn của tôi, mới nhất trước' })
  @ApiQuery({ name: 'group', enum: ['active', 'closed'], required: false })
  @ApiQuery({
    name: 'limit',
    schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
    required: false,
  })
  @ApiQuery({ name: 'cursor', type: String, required: false })
  list(@Req() req: AuthRequest, @Query() query: Record<string, unknown>) {
    return this.orders.list(req.actor.userId, query);
  }

  @Get(':orderId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'orderDetail', summary: 'Theo dõi đơn hoặc xem biên lai của tôi' })
  @ApiParam({ name: 'orderId', format: 'uuid' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy đơn hàng' })
  detail(@Req() req: AuthRequest, @Param('orderId') id: string) {
    return this.orders.detail(req.actor.userId, id);
  }
}
