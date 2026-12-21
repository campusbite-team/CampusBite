import { Store } from './store';
import { Module } from '@nestjs/common';
import { CustomerController } from './customer/customer.controller';
import { ShopController } from './shop/shop.controller';
import { PickupPointsController } from './pickup-points.controller';
import { PrismaService } from './prisma.service';

@Module({
  controllers: [CustomerController, ShopController, PickupPointsController],
  providers: [PrismaService, Store],
})
export class AppModule {}
