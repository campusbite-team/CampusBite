import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AccessGuard } from './common/access.guard';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { Tokens } from './modules/auth/tokens';
import { ExpoService } from './modules/notifications/expo.service';
import { NotificationWorker } from './modules/notifications/notification.worker';
import { NotificationsController } from './modules/notifications/notifications.controller';
import { NotificationsService } from './modules/notifications/notifications.service';
import { OrdersController } from './modules/orders/orders.controller';
import { OrdersService } from './modules/orders/orders.service';
import { PaymentController } from './payment.controller';
import { Store } from './store';
import { CustomerController } from './customer/customer.controller';
import { ShopController } from './shop/shop.controller';
import { ShopOrdersController } from './shop/shop-orders.controller';
import { PickupPointsController } from './pickup-points.controller';
import { PrismaService } from './prisma.service';
import { HealthController } from './health.controller';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 10 }])],
  controllers: [
    HealthController,
    AuthController,
    PaymentController,
    CustomerController,
    OrdersController,
    // Match /shops/me before the legacy /shops/:shopId routes.
    ShopOrdersController,
    ShopController,
    PickupPointsController,
    NotificationsController,
  ],
  providers: [
    PrismaService,
    Store,
    OrdersService,
    NotificationsService,
    NotificationWorker,
    ExpoService,
    AuthService,
    Tokens,
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
})
export class AppModule {}
