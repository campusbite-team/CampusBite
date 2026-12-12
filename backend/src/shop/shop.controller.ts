import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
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
import {
  addDish,
  findRestaurant,
  listDishes,
  listShopOrders,
  patchShop,
  shopSummary,
  transitionOrder,
  updateDish,
} from '../store';
import { CreateDishDto, UpdateDishDto, UpdateShopDto, UpdateShopOrderStatusDto } from './shop.dto';

@ApiTags('Cửa hàng')
@ApiParam({
  name: 'shopId',
  example: 'R01',
  description: 'Mã cửa hàng, lấy từ GET /api/v1/restaurants',
})
@Controller('shops/:shopId')
export class ShopController {
  @Get()
  @ApiOperation({ summary: 'Thông tin cửa hàng' })
  @ApiOkResponse({ type: Restaurant })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  getShop(@Param('shopId') shopId: string) {
    return findRestaurant(shopId);
  }

  @Patch()
  @ApiOperation({ summary: 'Cập nhật cửa hàng (mở / tạm đóng)' })
  @ApiOkResponse({ type: Restaurant })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  patchShop(@Param('shopId') shopId: string, @Body() body: UpdateShopDto) {
    return patchShop(shopId, body);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Số liệu tổng quan trong ngày của cửa hàng' })
  @ApiOkResponse({ type: ShopSummary })
  @ApiNotFoundResponse({ description: 'Không tìm thấy cửa hàng' })
  summary(@Param('shopId') shopId: string) {
    return shopSummary(shopId);
  }

  @Get('orders')
  @ApiOperation({ summary: 'Danh sách đơn của cửa hàng, lọc theo trạng thái' })
  @ApiQuery({ name: 'status', enum: ORDER_STATUSES, required: false, example: 'PENDING' })
  @ApiOkResponse({ type: [Order] })
  getOrders(@Param('shopId') shopId: string, @Query('status') status?: string) {
    return listShopOrders(shopId, status);
  }

  @Patch('orders/:id')
  @ApiOperation({
    summary: 'Đổi trạng thái đơn (PENDING→ACCEPTED/REJECTED, ACCEPTED→READY, READY→COMPLETED)',
  })
  @ApiOkResponse({ type: Order })
  @ApiForbiddenResponse({ description: 'Đơn không thuộc cửa hàng này' })
  @ApiConflictResponse({ description: 'Chuyển trạng thái không hợp lệ' })
  patchOrder(
    @Param('shopId') shopId: string,
    @Param('id') id: string,
    @Body() body: UpdateShopOrderStatusDto,
  ) {
    return transitionOrder(id, body.status, { shopId, note: body.reason });
  }

  @Get('dishes')
  @ApiOperation({ summary: 'Thực đơn của cửa hàng' })
  @ApiOkResponse({ type: [Dish] })
  getDishes(@Param('shopId') shopId: string) {
    return listDishes(shopId);
  }

  @Post('dishes')
  @ApiOperation({ summary: 'Thêm món vào thực đơn' })
  @ApiCreatedResponse({ type: Dish })
  @ApiBadRequestResponse({ description: 'Dữ liệu món không hợp lệ' })
  createDish(@Param('shopId') shopId: string, @Body() body: CreateDishDto) {
    return addDish(shopId, body);
  }

  @Patch('dishes/:id')
  @ApiOperation({ summary: 'Cập nhật món (giá, tên, mô tả, còn hàng)' })
  @ApiOkResponse({ type: Dish })
  @ApiNotFoundResponse({ description: 'Không tìm thấy món của cửa hàng' })
  patchDish(@Param('shopId') shopId: string, @Param('id') id: string, @Body() body: UpdateDishDto) {
    return updateDish(shopId, id, body);
  }
}
