import { ParseUUIDPipe, Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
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
import { Dish, Order, Restaurant, RestaurantPage } from '../models';
import { CurrentActor, RequireAccess, type Actor } from '../common/access.guard';
import { Store } from '../store';
import { CreateOrderDto, QueryRestaurantsDto, UpdateOrderStatusDto } from './customer.dto';

@ApiTags('Khách hàng (Sinh viên)')
@RequireAccess('STUDENT')
@Controller()
export class CustomerController {
  constructor(private readonly store: Store) {}
  @Get('restaurants')
  @ApiOperation({ summary: 'Danh sách quán ăn (lọc theo khu vực, từ khóa, trạng thái mở)' })
  @ApiOkResponse({ type: RestaurantPage })
  getRestaurants(@Query() query: QueryRestaurantsDto) {
    return this.store.listRestaurants(query);
  }

  @Get('restaurants/:id')
  @ApiOperation({ summary: 'Chi tiết quán ăn' })
  @ApiOkResponse({ type: Restaurant })
  @ApiNotFoundResponse({ description: 'Không tìm thấy quán' })
  getRestaurant(@Param('id', ParseUUIDPipe) id: string) {
    return this.store.findRestaurant(id);
  }

  @Get('restaurants/:id/dishes')
  @ApiOperation({ summary: 'Thực đơn của quán' })
  @ApiOkResponse({ type: [Dish] })
  getDishes(@Param('id', ParseUUIDPipe) id: string) {
    return this.store.listDishes(id);
  }

  @Post('orders')
  @ApiOperation({ summary: 'Tạo đơn hàng mới' })
  @ApiCreatedResponse({ type: Order })
  @ApiConflictResponse({ description: 'Quán đóng cửa, món hết hoặc tổng thay đổi' })
  @ApiBadRequestResponse({ description: 'Món không hợp lệ hoặc sai dữ liệu' })
  create(@CurrentActor() actor: Actor, @Body() body: CreateOrderDto) {
    return this.store.createOrder(body, actor.user.id);
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Xem đơn hàng và trạng thái xử lý' })
  @ApiOkResponse({ type: Order })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn' })
  getOrder(@Param('id', ParseUUIDPipe) id: string, @CurrentActor() actor: Actor) {
    return this.store.findOrder(id, actor.user.id);
  }

  @Patch('orders/:id')
  @ApiOperation({ summary: 'Khách huỷ đơn: PATCH status=CANCELLED (chỉ khi đơn còn PENDING)' })
  @ApiOkResponse({ type: Order })
  @ApiForbiddenResponse({ description: 'Khách chỉ được đặt CANCELLED' })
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
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateOrderStatusDto,
    @CurrentActor() actor: Actor,
  ) {
    return this.store.transitionOrder(id, body, { studentId: actor.user.id });
  }
}
