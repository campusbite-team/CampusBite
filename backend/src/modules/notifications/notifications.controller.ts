import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AccessGuard, type AuthRequest } from '../../common/access.guard';
import { NotificationsService } from './notifications.service';

@ApiBearerAuth()
@ApiTags('Thông báo')
@UseGuards(AccessGuard)
@Controller()
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Put('devices/:deviceId')
  @HttpCode(204)
  @ApiOperation({ operationId: 'registerDevice', summary: 'Đăng ký thiết bị cho phiên hiện tại' })
  @ApiBody({
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['expoPushToken'],
      properties: { expoPushToken: { type: 'string' } },
    },
  })
  register(
    @Req() req: AuthRequest,
    @Param('deviceId') deviceId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.register(req.actor, deviceId, body);
  }

  @Delete('devices/:deviceId')
  @HttpCode(204)
  @ApiOperation({ operationId: 'removeDevice', summary: 'Gỡ thiết bị của phiên hiện tại' })
  remove(@Req() req: AuthRequest, @Param('deviceId') deviceId: string) {
    return this.service.remove(req.actor, deviceId);
  }

  @Post('auth/logout')
  @HttpCode(204)
  @ApiOperation({ operationId: 'logout', summary: 'Thu hồi phiên và gỡ thiết bị' })
  logout(@Req() req: AuthRequest) {
    return this.service.logout(req.actor);
  }

  @Get('notifications')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'listNotifications', summary: 'Xem thông báo của tôi' })
  @ApiQuery({ name: 'unreadOnly', type: Boolean, required: false })
  @ApiQuery({
    name: 'limit',
    schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
    required: false,
  })
  @ApiQuery({ name: 'cursor', type: String, required: false })
  list(@Req() req: AuthRequest, @Query() query: Record<string, unknown>) {
    return this.service.list(req.actor, query);
  }

  @Patch('notifications/:notificationId')
  @ApiOperation({ operationId: 'readNotification', summary: 'Đánh dấu đã đọc' })
  @ApiBody({
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['isRead'],
      properties: { isRead: { type: 'boolean', enum: [true] } },
    },
  })
  read(
    @Req() req: AuthRequest,
    @Param('notificationId') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.read(req.actor, id, body);
  }
}
