import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentActor, RequireAccess, type Actor } from '../../common/access.guard';
import { NotificationsService } from './notifications.service';

@ApiTags('Thông báo')
@RequireAccess()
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
    @CurrentActor() actor: Actor,
    @Param('deviceId') deviceId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.register(actor, deviceId, body);
  }

  @Delete('devices/:deviceId')
  @HttpCode(204)
  @ApiOperation({ operationId: 'removeDevice', summary: 'Gỡ thiết bị của phiên hiện tại' })
  remove(@CurrentActor() actor: Actor, @Param('deviceId') deviceId: string) {
    return this.service.remove(actor, deviceId);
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
  list(@CurrentActor() actor: Actor, @Query() query: Record<string, unknown>) {
    return this.service.list(actor, query);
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
    @CurrentActor() actor: Actor,
    @Param('notificationId') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.read(actor, id, body);
  }
}
