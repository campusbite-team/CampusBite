import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const ORDER_STATUSES = [
  'PENDING',
  'PREPARING',
  'DELIVERING',
  'ARRIVED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const AREAS = ['Ký túc xá khu A', 'Ký túc xá khu B', 'Làng Đại học'] as const;

export class Dish {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  name: string;
  @ApiProperty()
  price: number;
  @ApiProperty()
  isAvailable: boolean;
  @ApiProperty({ format: 'uri' })
  imageUrl: string;
  @ApiProperty()
  description: string;
  @ApiProperty()
  isHidden: boolean;
}
export class Restaurant {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  name: string;
  @ApiProperty()
  address: string;
  @ApiProperty({ format: 'uri' })
  imageUrl: string;
  @ApiProperty()
  isOpen: boolean;
  @ApiProperty()
  deliveryFee: number;
}
export class Pickup {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  name: string;
}
export class Contact {
  @ApiProperty()
  name: string;
  @ApiProperty()
  phone: string;
}
export class PurchasedLine {
  @ApiProperty({ format: 'uuid' })
  dishId: string;
  @ApiProperty()
  quantity: number;
  @ApiPropertyOptional()
  note?: string;
  @ApiProperty()
  name: string;
  @ApiProperty()
  unitPrice: number;
}
export class Quote {
  @ApiProperty({ format: 'uuid' }) restaurantId: string;
  @ApiProperty() pickupPoint: Pickup;
  @ApiProperty({ type: [PurchasedLine], minItems: 1 }) items: PurchasedLine[];
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 2147483647 }) subtotal: number;
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 2147483647 }) deliveryFee: number;
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 2147483647 }) total: number;
}
export class Event {
  @ApiProperty({
    enum: ORDER_STATUSES,
  })
  status: string;
  @ApiProperty({ format: 'date-time' })
  at: string;
  @ApiPropertyOptional()
  reason?: string;
}
export class Order {
  @ApiProperty({ format: 'uuid' })
  id: string;
  @ApiProperty()
  code: string;
  @ApiProperty({ format: 'uuid' })
  restaurantId: string;
  @ApiProperty()
  restaurantName: string;
  @ApiProperty()
  shopPhone: string;
  @ApiProperty()
  customer: Contact;
  @ApiProperty()
  pickupPoint: Pickup;
  @ApiProperty({ type: [PurchasedLine] })
  items: PurchasedLine[];
  @ApiPropertyOptional()
  note?: string;
  @ApiProperty()
  subtotal: number;
  @ApiProperty()
  deliveryFee: number;
  @ApiProperty()
  total: number;
  @ApiProperty({ enum: ['COD', 'QR'] })
  paymentMethod: string;
  @ApiProperty({ enum: ['UNPAID', 'REPORTED', 'PAID'] })
  paymentStatus: string;
  @ApiProperty({
    enum: ORDER_STATUSES,
  })
  status: string;
  @ApiPropertyOptional({ format: 'date-time' })
  etaAt?: string;
  @ApiProperty({ format: 'date-time' })
  createdAt: string;
  @ApiProperty({ type: [Event] })
  history: Event[];
  @ApiProperty()
  version: number;
  @ApiProperty({ format: 'date-time' })
  updatedAt: string;
  @ApiPropertyOptional()
  paymentRejectionReason?: string;
}

export class Payment {
  @ApiProperty({ format: 'uuid' })
  orderId: string;
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 2147483647 })
  amount: number;
  @ApiProperty({ minLength: 1, maxLength: 200 })
  reference: string;
  @ApiProperty({ pattern: '^CAMPUSBITE-TEST:' })
  qrPayload: string;
  @ApiProperty({ type: 'boolean', enum: [true] })
  testOnly: true;
}

export class RestaurantPage {
  @ApiProperty({ type: [Restaurant] }) items: Restaurant[];
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null;
}
export class OrderPage {
  @ApiProperty({ type: [Order] }) items: Order[];
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null;
}
export class ShopProfile {
  @ApiProperty() restaurant: Restaurant;
  @ApiProperty({ type: 'integer', minimum: 0 }) completedToday: number;
}
export class ShopSummary {
  @ApiProperty({ type: 'integer', minimum: 0 }) completedToday: number;

  @ApiProperty({ example: 5 })
  ordersToday: number;

  @ApiProperty({ example: 3 })
  pending: number;

  @ApiProperty({ example: 285000, description: 'Tổng tiền đơn COMPLETED hôm nay (VND)' })
  revenueToday: number;

  @ApiProperty({ example: 12 })
  dishes: number;

  @ApiProperty({ example: true })
  isOpen: boolean;
}
