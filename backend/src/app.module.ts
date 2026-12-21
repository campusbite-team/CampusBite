import { OrdersController } from './modules/orders/orders.controller';
import { OrdersService } from './modules/orders/orders.service';
import { PaymentController } from './payment.controller';
import { Store } from './store';
import { Module } from '@nestjs/common';
import { CustomerController } from './customer/customer.controller';
import { ShopController } from './shop/shop.controller';
import { PickupPointsController } from './pickup-points.controller';
import { PrismaService } from './prisma.service';

@Module({
  controllers: [
    PaymentController,
    CustomerController,
    ShopController,
    PickupPointsController,
    OrdersController,
  ],
  providers: [PrismaService, Store, OrdersService],
})
export class AppModule {}
