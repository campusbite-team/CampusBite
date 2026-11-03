import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const ORDER_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'READY',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const AREAS = ['Ký túc xá khu A', 'Ký túc xá khu B', 'Làng Đại học'] as const;

export class Dish {
  @ApiProperty({ example: 'D01' })
  id: string;

  @ApiProperty({ example: 'R01' })
  restaurantId: string;

  @ApiProperty({ example: 'Cơm tấm sườn bì chả' })
  name: string;

  @ApiProperty({ example: 35000, description: 'Đơn vị: VND' })
  price: number;

  @ApiProperty({ example: 'Sườn nướng, bì, chả trứng, đồ chua' })
  description: string;

  @ApiProperty({ example: 'https://placehold.co/300x200?text=Com+tam' })
  imageUrl: string;

  @ApiProperty({ example: true })
  isAvailable: boolean;
}

export class Restaurant {
  @ApiProperty({ example: 'R01' })
  id: string;

  @ApiProperty({ example: 'Quán Cơm Tấm Cô Ba' })
  name: string;

  @ApiProperty({ example: '45 Tô Ký, Ký túc xá khu B' })
  address: string;

  @ApiProperty({ enum: AREAS, example: 'Ký túc xá khu B' })
  area: string;

  @ApiProperty({ example: 4.6, description: 'Điểm đánh giá 0-5' })
  rating: number;

  @ApiProperty({ example: true, description: 'Quán đang mở nhận đơn hay không' })
  isOpen: boolean;

  @ApiProperty({ example: 'https://placehold.co/600x400?text=Com+tam' })
  imageUrl: string;
}

export class RestaurantDetail extends Restaurant {
  @ApiProperty({ type: [Dish] })
  dishes: Dish[];
}

export class OrderItem {
  @ApiProperty({ example: 'D01' })
  dishId: string;

  @ApiProperty({ example: 'Cơm tấm sườn bì chả' })
  name: string;

  @ApiProperty({ example: 35000 })
  unitPrice: number;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: 70000 })
  lineTotal: number;
}

export class OrderStatusEvent {
  @ApiProperty({ enum: ORDER_STATUSES, example: 'PENDING' })
  status: string;

  @ApiProperty({ example: '2026-11-03T07:10:00.000Z' })
  at: string;

  @ApiPropertyOptional({ example: 'Hết nguyên liệu' })
  note?: string;
}

export class Order {
  @ApiProperty({ example: 'CB20261103-001' })
  id: string;

  @ApiProperty({ example: 'R01' })
  restaurantId: string;

  @ApiProperty({ example: 'Quán Cơm Tấm Cô Ba' })
  restaurantName: string;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  customerName: string;

  @ApiProperty({ example: '0901234567' })
  phone: string;

  @ApiProperty({ example: 'Ký túc xá B2, phòng 305' })
  address: string;

  @ApiPropertyOptional({ example: 'Ít đá, không hành' })
  note?: string;

  @ApiProperty({ type: [OrderItem] })
  items: OrderItem[];

  @ApiProperty({ example: 70000 })
  total: number;

  @ApiProperty({ enum: ORDER_STATUSES, example: 'PENDING' })
  status: string;

  @ApiProperty({ example: '2026-11-03T07:10:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-11-03T07:12:00.000Z' })
  updatedAt: string;

  @ApiProperty({ type: [OrderStatusEvent] })
  statusHistory: OrderStatusEvent[];
}

export class ShopSummary {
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
