import {
  ParseUUIDPipe,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import type { IncomingMessage } from 'node:http';
import { Dish, Order, Quote, Restaurant, RestaurantPage } from '../models';
import { CurrentActor, RequireAccess, type Actor } from '../common/access.guard';
import { invalidCheckout } from '../modules/orders/checkout';
import { Store } from '../store';
import {
  CreateOrderDto,
  PreviewInput,
  QueryRestaurantsDto,
  UpdateOrderStatusDto,
} from './customer.dto';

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

  @Post('orders/preview')
  @HttpCode(200)
  @ApiOperation({ summary: 'Kiểm tra giỏ và báo giá, không tạo đơn' })
  @ApiOkResponse({ type: Quote })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'SHOP_CLOSED hoặc DISH_UNAVAILABLE kèm dishIds' })
  preview(@CurrentActor() actor: Actor, @Body() body: PreviewInput) {
    return this.store.previewOrder(body, actor.user.id);
  }

  @Post('orders')
  @ApiOperation({ summary: 'Tạo đơn PENDING hoặc lấy lại đơn đã đặt cùng khóa' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'UUID riêng cho mỗi lần đặt. Khi mất phản hồi, gửi lại cùng khóa và nội dung.',
    schema: { type: 'string', format: 'uuid', example: '00000000-0000-4000-8000-000000000008' },
  })
  @ApiCreatedResponse({ type: Order })
  @ApiConflictResponse({
    description:
      'SHOP_CLOSED, DISH_UNAVAILABLE (dishIds), TOTAL_CHANGED (currentTotal) hoặc KEY_REUSED',
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  create(
    @CurrentActor() actor: Actor,
    @Body() body: CreateOrderDto,
    @Req() request: IncomingMessage,
  ) {
    const key = request.headers['idempotency-key'];
    if (typeof key !== 'string' || !isUUID(key))
      throw invalidCheckout('Idempotency-Key', 'Cần một UUID cho lần đặt món này.');
    return this.store.createOrder(body, actor.user.id, key);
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
