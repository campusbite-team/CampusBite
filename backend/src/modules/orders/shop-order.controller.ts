import { Controller, ForbiddenException, Get, Header, Param, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AccessGuard, type AuthRequest } from '../../common/access.guard';
import { Order } from '../../models';
import { OrdersService } from './orders.service';

@ApiBearerAuth()
@ApiTags('Cửa hàng')
@UseGuards(AccessGuard)
@Controller('shops/me/orders')
export class ShopOrderController {
  constructor(private readonly orders: OrdersService) {}

  @Get(':orderId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'shopOrder', summary: 'Xem chi tiết đơn của quán' })
  @ApiParam({ name: 'orderId', format: 'uuid' })
  @ApiOkResponse({ type: Order })
  @ApiResponse({ status: 403, description: 'Cần tài khoản quán' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy đơn hàng' })
  detail(@Req() req: AuthRequest, @Param('orderId') id: string) {
    const { actor } = req;
    if (actor.role !== 'SHOP' || !actor.shopId)
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Cần tài khoản quán.' });
    return this.orders.detail({ restaurantId: actor.shopId }, id);
  }
}
