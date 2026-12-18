import { Module } from '@nestjs/common';
import { CustomerController } from './customer/customer.controller';
import { ShopController } from './shop/shop.controller';
import { PickupPointsController } from './pickup-points.controller';
import { PrismaService } from './prisma.service';
import { OrdersController } from './modules/orders/orders.controller';
import { OrdersService } from './modules/orders/orders.service';

@Module({
  controllers: [CustomerController, ShopController, PickupPointsController, OrdersController],
  providers: [PrismaService, OrdersService],
})
export class AppModule {}
