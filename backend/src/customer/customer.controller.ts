import { ParseUUIDPipe, Controller, Get, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Dish, Restaurant, RestaurantPage } from '../models';
import { Store } from '../store';
import { QueryRestaurantsDto } from './customer.dto';

@ApiTags('Khách hàng (Sinh viên)')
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
}
