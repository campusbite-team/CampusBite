import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Dish, Order, Restaurant, RestaurantDetail } from '../models';
import {
  createOrder,
  findOrder,
  findRestaurant,
  listDishes,
  listRestaurants,
  transitionOrder,
} from '../store';
import { CreateOrderDto, QueryRestaurantsDto, UpdateOrderStatusDto } from './customer.dto';

@ApiTags('Khách hàng (Sinh viên)')
@Controller()
export class CustomerController {
  @Get('restaurants')
  @ApiOperation({ summary: 'Danh sách quán ăn (lọc theo khu vực, từ khóa, trạng thái mở)' })
  @ApiOkResponse({ type: [Restaurant] })
  getRestaurants(@Query() query: QueryRestaurantsDto) {
    return listRestaurants(query);
  }

  @Get('restaurants/:id')
  @ApiOperation({ summary: 'Chi tiết quán ăn kèm thực đơn' })
  @ApiOkResponse({ type: RestaurantDetail })
  @ApiNotFoundResponse({ description: 'Không tìm thấy quán' })
  getRestaurant(@Param('id') id: string): RestaurantDetail {
    return { ...findRestaurant(id), dishes: listDishes(id) };
  }

  @Get('restaurants/:id/dishes')
  @ApiOperation({ summary: 'Thực đơn của quán' })
  @ApiOkResponse({ type: [Dish] })
  getDishes(@Param('id') id: string) {
    return listDishes(id);
  }

  @Post('orders')
  @ApiOperation({ summary: 'Tạo đơn hàng mới' })
  @ApiCreatedResponse({ type: Order })
  @ApiBadRequestResponse({ description: 'Quán đóng cửa / món không hợp lệ / sai dữ liệu' })
  create(@Body() body: CreateOrderDto) {
    return createOrder(body);
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Xem đơn hàng và trạng thái xử lý' })
  @ApiOkResponse({ type: Order })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn' })
  getOrder(@Param('id') id: string) {
    return findOrder(id);
  }

  @Patch('orders/:id')
  @ApiOperation({ summary: 'Khách huỷ đơn: PATCH status=CANCELLED (chỉ khi đơn còn PENDING)' })
  @ApiOkResponse({ type: Order })
  @ApiForbiddenResponse({ description: 'Khách chỉ được đặt CANCELLED' })
  @ApiConflictResponse({ description: 'Đơn đã được cửa hàng xử lý' })
  patchOrder(@Param('id') id: string, @Body() body: UpdateOrderStatusDto) {
    return transitionOrder(id, body.status, {});
  }
}
