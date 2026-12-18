import { isUUID } from 'class-validator';
import {
  BadRequestException,
  Body,
  Patch,
  Post,
  Controller,
  Get,
  Header,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateOrderDto, UpdateOrderStatusDto } from '../../customer/customer.dto';
import { Order } from '../../models';
import { Store } from '../../store';
import { OrdersService } from './orders.service';
import { StudentGuard, type StudentRequest } from './student.guard';

@ApiTags('Sinh viên')
@ApiBearerAuth()
@ApiResponse({ status: 400, description: 'Tham số không hợp lệ' })
@ApiResponse({ status: 401, description: 'Phiên không hợp lệ' })
@ApiResponse({ status: 403, description: 'Cần tài khoản sinh viên' })
@UseGuards(StudentGuard)
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly store: Store,
  ) {}

  @Post()
  @ApiOperation({ operationId: 'placeOrder', summary: 'Tạo đơn cho sinh viên đang đăng nhập' })
  @ApiCreatedResponse({ type: Order })
  @ApiResponse({ status: 409, description: 'Quán đóng cửa, món hết hoặc tổng thay đổi' })
  create(@Req() req: StudentRequest, @Body() body: CreateOrderDto) {
    return this.store.createOrder(body, req.studentId);
  }

  @Patch(':orderId')
  @ApiOperation({ operationId: 'cancelOrder', summary: 'Hủy đơn của mình khi còn chờ nhận' })
  @ApiParam({ name: 'orderId', format: 'uuid' })
  @ApiOkResponse({ type: Order })
  @ApiResponse({ status: 404, description: 'Không tìm thấy đơn hàng' })
  @ApiResponse({ status: 409, description: 'INVALID_TRANSITION kèm currentStatus. Tải lại đơn.' })
  cancel(
    @Req() req: StudentRequest,
    @Param('orderId') id: string,
    @Body() body: UpdateOrderStatusDto,
  ) {
    if (!isUUID(id))
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Mã đơn không hợp lệ.',
        errors: [{ field: 'orderId', message: 'Cần UUID.' }],
      });
    return this.store.transitionOrder(id, body, { studentId: req.studentId });
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'myOrders', summary: 'Xem đơn của tôi, mới nhất trước' })
  @ApiQuery({ name: 'group', enum: ['active', 'closed'], required: false })
  @ApiQuery({
    name: 'limit',
    schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
    required: false,
  })
  @ApiQuery({ name: 'cursor', type: String, required: false })
  list(@Req() req: StudentRequest, @Query() query: Record<string, unknown>) {
    return this.orders.list(req.studentId, query);
  }

  @Get(':orderId')
  @ApiOkResponse({ type: Order })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'orderDetail', summary: 'Theo dõi đơn hoặc xem biên lai của tôi' })
  @ApiParam({ name: 'orderId', format: 'uuid' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy đơn hàng' })
  detail(@Req() req: StudentRequest, @Param('orderId') id: string) {
    return this.orders.detail(req.studentId, id);
  }
}
