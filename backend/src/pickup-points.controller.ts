import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PrismaService } from './prisma.service';

@ApiTags('Điểm nhận')
@Controller('pickup-points')
export class PickupPointsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'name'],
        properties: { id: { type: 'string', format: 'uuid' }, name: { type: 'string' } },
      },
    },
  })
  list() {
    return this.prisma.pickupPoint.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }
}
