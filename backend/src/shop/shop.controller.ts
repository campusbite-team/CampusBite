import { ParseUUIDPipe, Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ORDER_STATUSES, Dish, Order, Restaurant, ShopSummary } from '../models';
import { CurrentShop, RequireAccess } from '../common/access.guard';
import { OrderId, ShopOrderChange } from '../modules/orders/transition-api';
import { Store } from '../store';
import {
  ShopFilter,
  CreateDishDto,
  UpdateDishDto,
  UpdateShopDto,
  UpdateShopOrderStatusDto,
} from './shop.dto';

@ApiTags('Cửa hàng')
@RequireAccess('SHOP')
@ApiParam({
  name: 'shopId',
  example: '00000000-0000-4000-8000-000000000001',
  description: 'UUID của chính quán trong phiên. Dùng /shops/me cho luồng đơn mới.',
})
@Controller('shops/:shopId')
export class ShopController {
  constructor(private readonly store: Store) {}
  @Get()
  @ApiOperation({ summary: 'Thông tin cửa hàng' })
  @ApiOkResponse({ type: Restaurant })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  getShop(@CurrentShop() shopId: string) {
    return this.store.findRestaurant(shopId);
  }

  @Patch()
  @ApiOperation({ summary: 'Cập nhật cửa hàng (mở / tạm đóng)' })
  @ApiOkResponse({ type: Restaurant })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  patchShop(@CurrentShop() shopId: string, @Body() body: UpdateShopDto) {
    return this.store.patchShop(shopId, body);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Số liệu tổng quan trong ngày của cửa hàng' })
  @ApiOkResponse({ type: ShopSummary })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  summary(@CurrentShop() shopId: string) {
    return this.store.shopSummary(shopId);
  }

  @Get('orders')
  @ApiOperation({ summary: 'Danh sách đơn của cửa hàng, lọc theo trạng thái' })
  @ApiQuery({ name: 'status', enum: ORDER_STATUSES, required: false, example: 'PENDING' })
  @ApiOkResponse({ type: [Order] })
  getOrders(@CurrentShop() shopId: string, @Query() query: ShopFilter) {
    return this.store.listShopOrders(shopId, query.status);
  }

  @Patch('orders/:orderId')
  @ApiOperation({ summary: 'Cập nhật đơn theo UUID quán (tương thích cũ)' })
  @ShopOrderChange()
  patchOrder(
    @CurrentShop() shopId: string,
    @OrderId() id: string,
    @Body() body: UpdateShopOrderStatusDto,
  ) {
    return this.store.transitionOrder(id, body, { shopId });
  }

  @Get('dishes')
  @ApiOperation({ summary: 'Thực đơn của cửa hàng' })
  @ApiOkResponse({ type: [Dish] })
  getDishes(@CurrentShop() shopId: string) {
    return this.store.listDishes(shopId, true);
  }

  @Post('dishes')
  @ApiOperation({ summary: 'Thêm món vào thực đơn' })
  @ApiCreatedResponse({ type: Dish })
  @ApiBadRequestResponse({ description: 'Dữ liệu món không hợp lệ' })
  createDish(@CurrentShop() shopId: string, @Body() body: CreateDishDto) {
    return this.store.addDish(shopId, body);
  }

  @Patch('dishes/:id')
  @ApiOperation({ summary: 'Cập nhật món (giá, tên, mô tả, còn hàng)' })
  @ApiOkResponse({ type: Dish })
  @ApiNotFoundResponse({ description: 'Không tìm thấy món của cửa hàng' })
  patchDish(
    @CurrentShop() shopId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateDishDto,
  ) {
    return this.store.updateDish(shopId, id, body);
  }
}
