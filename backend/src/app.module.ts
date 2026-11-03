import { Module } from '@nestjs/common';
import { CustomerController } from './customer/customer.controller';
import { ShopController } from './shop/shop.controller';

@Module({
  controllers: [CustomerController, ShopController],
})
export class AppModule {}
