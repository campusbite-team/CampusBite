import { Body, Controller, Get, Patch, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor, CurrentShop, RequireAccess, type Actor } from '../common/access.guard';
import { OrderPage, ShopProfile } from '../models';
import { OrderDetail, OrderId, ShopOrderChange } from '../modules/orders/transition-api';
import { Store } from '../store';
import { ShopOrdersQuery, UpdateShopOrderStatusDto } from './shop.dto';

@ApiTags('Cửa hàng')
@RequireAccess('SHOP')
@Controller('shops/me')
export class ShopOrdersController {
  constructor(private readonly store: Store) {}

  @Get()
  @ApiOperation({ summary: 'Thông tin quán và số đơn hoàn tất hôm nay theo giờ Việt Nam' })
  @ApiOkResponse({ type: ShopProfile })
  profile(@CurrentShop() shopId: string) {
    return this.store.shopProfile(shopId);
  }

  @Get('orders')
  @ApiOperation({ summary: 'Đơn mới nhất trước, phân trang theo trạng thái' })
  @ApiOkResponse({ type: OrderPage })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR' })
  list(
    @CurrentShop() shopId: string,
    @CurrentActor() actor: Actor,
    @Query() query: ShopOrdersQuery,
  ) {
    return this.store.shopOrderPage(shopId, actor.user.id, query);
  }

  @Get('orders/:orderId')
  @ApiOperation({ summary: 'Xem chi tiết đơn của quán' })
  @OrderDetail()
  detail(@CurrentShop() shopId: string, @OrderId() id: string) {
    return this.store.findShopOrder(id, shopId);
  }

  @Patch('orders/:orderId')
  @ApiOperation({ summary: 'Nhận đơn với ETA, từ chối kèm lý do hoặc cập nhật giao hàng' })
  @ShopOrderChange()
  advance(
    @CurrentShop() shopId: string,
    @OrderId() id: string,
    @Body() body: UpdateShopOrderStatusDto,
  ) {
    return this.store.transitionOrder(id, body, { shopId });
  }
}
