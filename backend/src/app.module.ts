import { ShopOrderController } from './modules/orders/shop-order.controller';
import { OrdersController } from './modules/orders/orders.controller';
import { OrdersService } from './modules/orders/orders.service';
import { PaymentController } from './payment.controller';
import { Store } from './store';
import { Module } from '@nestjs/common';
import { CustomerController } from './customer/customer.controller';
import { ShopController } from './shop/shop.controller';
import { PickupPointsController } from './pickup-points.controller';
import { PrismaService } from './prisma.service';

import { NotificationsController } from './modules/notifications/notifications.controller';
import { NotificationsService } from './modules/notifications/notifications.service';
import { NotificationWorker } from './modules/notifications/notification.worker';
import { ExpoService } from './modules/notifications/expo.service';

@Module({
  controllers: [
    PaymentController,
    CustomerController,
    ShopOrderController,
    ShopController,
    PickupPointsController,
    OrdersController,
    NotificationsController,
  ],
  providers: [
    PrismaService,
    Store,
    OrdersService,
    NotificationsService,
    NotificationWorker,
    ExpoService,
  ],
})
export class AppModule {}
