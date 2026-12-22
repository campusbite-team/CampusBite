import { Controller, Get, Header, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentActor, RequireAccess, type Actor } from '../../common/access.guard';
import { OrderPage } from '../../models';
import { OrdersService } from './orders.service';

// Creating, reading and cancelling a single order stay in CustomerController (#24, #25).
@ApiTags('Khách hàng (Sinh viên)')
@RequireAccess('STUDENT')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Xem đơn của tôi, mới nhất trước' })
  @ApiQuery({ name: 'group', enum: ['active', 'closed'], required: false })
  @ApiQuery({
    name: 'limit',
    schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
    required: false,
  })
  @ApiQuery({ name: 'cursor', type: String, required: false })
  @ApiOkResponse({ type: OrderPage })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR' })
  list(@CurrentActor() actor: Actor, @Query() query: Record<string, unknown>) {
    return this.orders.list(actor.user.id, query);
  }
}
