import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Dish, Order, OrderStatus, Restaurant } from './models';

/** Luồng trạng thái hợp lệ: from -> [to...] */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['READY'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

/** Trạng thái mà khách hàng được phép tự đặt. */
export const CUSTOMER_TRANSITIONS: OrderStatus[] = ['CANCELLED'];

const restaurants: Restaurant[] = [
  {
    id: 'R01',
    name: 'Quán Cơm Tấm Cô Ba',
    address: '45 Tô Ký, Ký túc xá khu B',
    area: 'Ký túc xá khu B',
    rating: 4.6,
    isOpen: true,
    imageUrl: 'https://placehold.co/600x400?text=Com+tam',
  },
  {
    id: 'R02',
    name: 'Bún Bò Huế Oanh',
    address: '12 Nội khu Ký túc xá khu A',
    area: 'Ký túc xá khu A',
    rating: 4.4,
    isOpen: true,
    imageUrl: 'https://placehold.co/600x400?text=Bun+bo',
  },
  {
    id: 'R03',
    name: 'Trà Sữa Mộc',
    address: '8 Làng Đại học, Thủ Đức',
    area: 'Làng Đại học',
    rating: 4.8,
    isOpen: false,
    imageUrl: 'https://placehold.co/600x400?text=Tra+sua',
  },
];

const dishes: Dish[] = [
  {
    id: 'D01',
    restaurantId: 'R01',
    name: 'Cơm tấm sườn bì chả',
    price: 35000,
    description: 'Sườn nướng, bì, chả trứng, đồ chua',
    imageUrl: 'https://placehold.co/300x200?text=Com+tam',
    isAvailable: true,
  },
  {
    id: 'D02',
    restaurantId: 'R01',
    name: 'Cơm tấm sườn nướng',
    price: 32000,
    description: 'Sườn nướng mật ong',
    imageUrl: 'https://placehold.co/300x200?text=Suon',
    isAvailable: true,
  },
  {
    id: 'D03',
    restaurantId: 'R01',
    name: 'Canh chua cá lóc',
    price: 20000,
    description: 'Canh chua miền Nam',
    imageUrl: 'https://placehold.co/300x200?text=Canh',
    isAvailable: false,
  },
  {
    id: 'D04',
    restaurantId: 'R02',
    name: 'Bún bò Huế đặc biệt',
    price: 40000,
    description: 'Bò bắp, chả, giò heo',
    imageUrl: 'https://placehold.co/300x200?text=Bun+bo',
    isAvailable: true,
  },
  {
    id: 'D05',
    restaurantId: 'R02',
    name: 'Bún bò tái',
    price: 35000,
    description: 'Bò tái mềm',
    imageUrl: 'https://placehold.co/300x200?text=Bun+tai',
    isAvailable: true,
  },
  {
    id: 'D06',
    restaurantId: 'R03',
    name: 'Trà sữa trân châu đường đen',
    price: 25000,
    description: 'Size M, ít đá',
    imageUrl: 'https://placehold.co/300x200?text=Tra+sua',
    isAvailable: true,
  },
  {
    id: 'D07',
    restaurantId: 'R03',
    name: 'Trà đào cam sả',
    price: 22000,
    description: 'Size M',
    imageUrl: 'https://placehold.co/300x200?text=Tra+dao',
    isAvailable: true,
  },
];

const orders: Order[] = [];
let orderSeq = 0;
let dishSeq = dishes.length;

const now = () => new Date().toISOString();
const dayKey = (iso: string) => iso.slice(0, 10).replace(/-/g, '');

export function listRestaurants(query: { q?: string; area?: string; openOnly?: boolean }) {
  const keyword = query.q?.trim().toLowerCase();
  return restaurants.filter((r) => {
    if (query.area && r.area !== query.area) return false;
    if (query.openOnly && !r.isOpen) return false;
    if (keyword && !`${r.name} ${r.address}`.toLowerCase().includes(keyword)) return false;
    return true;
  });
}

export function findRestaurant(id: string) {
  const restaurant = restaurants.find((r) => r.id === id);
  if (!restaurant) throw new NotFoundException(`Không tìm thấy cửa hàng ${id}`);
  return restaurant;
}

export function listDishes(restaurantId: string) {
  findRestaurant(restaurantId);
  return dishes.filter((d) => d.restaurantId === restaurantId);
}

export function createOrder(input: {
  restaurantId: string;
  customerName: string;
  phone: string;
  address: string;
  note?: string;
  items: { dishId: string; quantity: number }[];
}) {
  const restaurant = findRestaurant(input.restaurantId);
  if (!restaurant.isOpen) {
    throw new BadRequestException(`Cửa hàng ${restaurant.name} đang đóng cửa`);
  }

  const seen = new Set<string>();
  const items = input.items.map((line) => {
    if (seen.has(line.dishId)) {
      throw new BadRequestException(`Món ${line.dishId} bị lặp trong đơn`);
    }
    seen.add(line.dishId);

    const dish = dishes.find((d) => d.id === line.dishId && d.restaurantId === restaurant.id);
    if (!dish) {
      throw new BadRequestException(`Món ${line.dishId} không thuộc cửa hàng ${restaurant.id}`);
    }
    if (!dish.isAvailable) {
      throw new BadRequestException(`Món ${dish.name} đang tạm hết`);
    }
    return {
      dishId: dish.id,
      name: dish.name,
      unitPrice: dish.price,
      quantity: line.quantity,
      lineTotal: dish.price * line.quantity,
    };
  });

  orderSeq += 1;
  const at = now();
  const order: Order = {
    id: `CB${dayKey(at)}-${String(orderSeq).padStart(3, '0')}`,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    customerName: input.customerName.trim(),
    phone: input.phone,
    address: input.address.trim(),
    note: input.note?.trim() || undefined,
    items,
    total: items.reduce((sum, item) => sum + item.lineTotal, 0),
    status: 'PENDING',
    createdAt: at,
    updatedAt: at,
    statusHistory: [{ status: 'PENDING', at }],
  };
  orders.push(order);
  return order;
}

export function findOrder(id: string) {
  const order = orders.find((o) => o.id === id);
  if (!order) throw new NotFoundException(`Không tìm thấy đơn hàng ${id}`);
  return order;
}

export function listShopOrders(shopId: string, status?: string) {
  findRestaurant(shopId);
  const list = orders.filter((o) => o.restaurantId === shopId);
  return status ? list.filter((o) => o.status === status) : list;
}

/**
 * Đổi trạng thái đơn. `shopId` null = khách hàng (chỉ được CANCELLED).
 * Sai thứ tự trạng thái -> 409; sai quyền -> 403.
 */
export function transitionOrder(
  orderId: string,
  to: OrderStatus,
  opts: { shopId?: string; note?: string },
) {
  const order = findOrder(orderId);

  if (opts.shopId) {
    findRestaurant(opts.shopId);
    if (order.restaurantId !== opts.shopId) {
      throw new ForbiddenException(`Đơn ${orderId} không thuộc cửa hàng ${opts.shopId}`);
    }
  } else if (!CUSTOMER_TRANSITIONS.includes(to)) {
    throw new ForbiddenException(`Khách hàng không được đổi đơn sang ${to}`);
  }

  if (!TRANSITIONS[order.status].includes(to)) {
    throw new ConflictException(
      `Không thể chuyển đơn từ ${order.status} sang ${to}. Cho phép: ${TRANSITIONS[order.status].join(', ') || 'không có'}`,
    );
  }

  order.status = to;
  order.updatedAt = now();
  order.statusHistory.push(
    opts.note
      ? { status: to, at: order.updatedAt, note: opts.note }
      : { status: to, at: order.updatedAt },
  );
  return order;
}

export function patchShop(shopId: string, patch: { isOpen?: boolean }) {
  const restaurant = findRestaurant(shopId);
  if (patch.isOpen !== undefined) restaurant.isOpen = patch.isOpen;
  return restaurant;
}

export function addDish(
  shopId: string,
  input: {
    name: string;
    price: number;
    description?: string;
    imageUrl?: string;
    isAvailable?: boolean;
  },
) {
  findRestaurant(shopId);
  dishSeq += 1;
  const dish: Dish = {
    id: `D${String(dishSeq).padStart(2, '0')}`,
    restaurantId: shopId,
    name: input.name.trim(),
    price: input.price,
    description: input.description?.trim() ?? '',
    imageUrl: input.imageUrl ?? 'https://placehold.co/300x200?text=CampusBite',
    isAvailable: input.isAvailable ?? true,
  };
  dishes.push(dish);
  return dish;
}

export function updateDish(
  shopId: string,
  id: string,
  patch: { name?: string; price?: number; description?: string; isAvailable?: boolean },
) {
  const dish = dishes.find((d) => d.id === id && d.restaurantId === shopId);
  if (!dish) throw new NotFoundException(`Không tìm thấy món ${id} của cửa hàng ${shopId}`);
  if (patch.name !== undefined) dish.name = patch.name.trim();
  if (patch.price !== undefined) dish.price = patch.price;
  if (patch.description !== undefined) dish.description = patch.description.trim();
  if (patch.isAvailable !== undefined) dish.isAvailable = patch.isAvailable;
  return dish;
}

export function shopSummary(shopId: string) {
  const restaurant = findRestaurant(shopId);
  const shopOrders = orders.filter((o) => o.restaurantId === shopId);
  const today = dayKey(now());
  const todays = shopOrders.filter((o) => dayKey(o.createdAt) === today);
  return {
    ordersToday: todays.length,
    pending: shopOrders.filter((o) => o.status === 'PENDING').length,
    revenueToday: todays
      .filter((o) => o.status === 'COMPLETED')
      .reduce((sum, o) => sum + o.total, 0),
    dishes: dishes.filter((d) => d.restaurantId === shopId).length,
    isOpen: restaurant.isOpen,
  };
}
