import { Controller, Get, Header, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from './common/access.guard';
import { PrismaService } from './prisma.service';

const revision = process.env.APP_REVISION || process.env.RENDER_GIT_COMMIT || '';
const unavailable = { code: 'NOT_READY', message: 'Dịch vụ tạm thời chưa sẵn sàng.' };

@ApiTags('Không cần đăng nhập')
@Controller('health')
export class HealthController {
  constructor(private readonly db: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ operationId: 'health', summary: 'Kiểm tra dịch vụ và kết nối PostgreSQL' })
  @ApiOkResponse({
    headers: { 'X-CampusBite-Commit': { schema: { type: 'string' } } },
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['status'],
      properties: { status: { type: 'string', enum: ['ok'] } },
    },
  })
  @ApiServiceUnavailableResponse({ schema: { example: unavailable } })
  @Header('Cache-Control', 'no-store')
  @Header('X-CampusBite-Commit', /^[0-9a-f]{40}$/.test(revision) ? revision : 'local')
  async health() {
    let deadline: NodeJS.Timeout;
    try {
      // A reachable server with an unmigrated schema is not ready to take orders.
      await Promise.race([
        this.db.order.findFirst({ select: { id: true } }),
        new Promise((_, reject) => {
          deadline = setTimeout(reject, 3000);
        }),
      ]);
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException(unavailable);
    } finally {
      clearTimeout(deadline);
    }
  }
}
