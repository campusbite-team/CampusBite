import { ParseUUIDPipe, Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ORDER_STATUSES, Dish, Order, Restaurant, ShopSummary } from '../models';
import { Store } from '../store';
import {
  ShopFilter,
  CreateDishDto,
  UpdateDishDto,
  UpdateShopDto,
  UpdateShopOrderStatusDto,
} from './shop.dto';

@ApiTags('Cửa hàng')
@ApiParam({
  name: 'shopId',
  example: '00000000-0000-4000-8000-000000000001',
  description: 'Mã cửa hàng, lấy từ GET /api/v1/restaurants',
})
@Controller('shops/:shopId')
export class ShopController {
  constructor(private readonly store: Store) {}
  @Get()
  @ApiOperation({ summary: 'Thông tin cửa hàng' })
  @ApiOkResponse({ type: Restaurant })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  getShop(@Param('shopId', ParseUUIDPipe) shopId: string) {
    return this.store.findRestaurant(shopId);
  }

  @Patch()
  @ApiOperation({ summary: 'Cập nhật cửa hàng (mở / tạm đóng)' })
  @ApiOkResponse({ type: Restaurant })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  patchShop(@Param('shopId', ParseUUIDPipe) shopId: string, @Body() body: UpdateShopDto) {
    return this.store.patchShop(shopId, body);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Số liệu tổng quan trong ngày của cửa hàng' })
  @ApiOkResponse({ type: ShopSummary })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  summary(@Param('shopId', ParseUUIDPipe) shopId: string) {
    return this.store.shopSummary(shopId);
  }

  @Get('orders')
  @ApiOperation({ summary: 'Danh sách đơn của cửa hàng, lọc theo trạng thái' })
  @ApiQuery({ name: 'status', enum: ORDER_STATUSES, required: false, example: 'PENDING' })
  @ApiOkResponse({ type: [Order] })
  getOrders(@Param('shopId', ParseUUIDPipe) shopId: string, @Query() query: ShopFilter) {
    return this.store.listShopOrders(shopId, query.status);
  }

  @Patch('orders/:id')
  @ApiOperation({
    summary:
      'Đổi trạng thái đơn (PENDING → PREPARING → DELIVERING → ARRIVED → COMPLETED hoặc từ chối khi chờ)',
  })
  @ApiOkResponse({ type: Order })
  @ApiForbiddenResponse({ description: 'Đơn không thuộc cửa hàng này' })
  @ApiConflictResponse({
    description: 'Không thể chuyển trạng thái. Tải lại đơn.',
    schema: {
      example: {
        code: 'INVALID_TRANSITION',
        message: 'Không thể chuyển trạng thái. Tải lại đơn.',
        currentStatus: 'PREPARING',
      },
    },
  })
  patchOrder(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateShopOrderStatusDto,
  ) {
    return this.store.transitionOrder(id, body, { shopId });
  }

  @Get('dishes')
  @ApiOperation({ summary: 'Thực đơn của cửa hàng' })
  @ApiOkResponse({ type: [Dish] })
  getDishes(@Param('shopId', ParseUUIDPipe) shopId: string) {
    return this.store.listDishes(shopId, true);
  }

  @Post('dishes')
  @ApiOperation({ summary: 'Thêm món vào thực đơn' })
  @ApiCreatedResponse({ type: Dish })
  @ApiBadRequestResponse({ description: 'Dữ liệu món không hợp lệ' })
  createDish(@Param('shopId', ParseUUIDPipe) shopId: string, @Body() body: CreateDishDto) {
    return this.store.addDish(shopId, body);
  }

  @Patch('dishes/:id')
  @ApiOperation({ summary: 'Cập nhật món (giá, tên, mô tả, còn hàng)' })
  @ApiOkResponse({ type: Dish })
  @ApiNotFoundResponse({ description: 'Không tìm thấy món của cửa hàng' })
  patchDish(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateDishDto,
  ) {
    return this.store.updateDish(shopId, id, body);
  }
}
