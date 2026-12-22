import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma, Restaurant } from '@prisma/client';
import { createHash } from 'node:crypto';
import { forbidden } from '../../common/access.errors';
import type { CreateOrderDto, PreviewInput } from '../../customer/customer.dto';
import type { Quote } from '../../models';

export function invalidCheckout(field: string, message: string) {
  return new BadRequestException({
    code: 'VALIDATION_ERROR',
    message: 'Dữ liệu không hợp lệ.',
    errors: [{ field, message }],
  });
}

// Field order in JSON objects is irrelevant. Preserve line order and the buyer's exact notes.
export function checkoutHash(input: CreateOrderDto) {
  const content = {
    restaurantId: input.restaurantId.toLowerCase(),
    pickupPointId: input.pickupPointId.toLowerCase(),
    paymentMethod: input.paymentMethod,
    expectedTotal: input.expectedTotal,
    note: input.note,
    items: input.items.map(({ dishId, quantity, note }) => ({
      dishId: dishId.toLowerCase(),
      quantity,
      note,
    })),
  };
  return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

export function chargedFee(shop: Pick<Restaurant, 'deliveryFeeEnabled' | 'deliveryFee'>) {
  return shop.deliveryFeeEnabled ? shop.deliveryFee : 0;
}

// Both preview and checkout read a single consistent snapshot. Never reuse a quote as input.
export async function priceCart(
  tx: Prisma.TransactionClient,
  input: PreviewInput,
  studentId: string,
) {
  const { restaurantId, pickupPointId } = input;
  const shop = await tx.restaurant.findUnique({
    where: { id: restaurantId },
    select: {
      id: true,
      name: true,
      isOpen: true,
      deliveryFeeEnabled: true,
      deliveryFee: true,
      owner: { select: { phone: true } },
    },
  });
  if (!shop) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy quán.' });
  if (!shop.isOpen || !shop.owner || !/^0[0-9]{9}$/.test(shop.owner.phone))
    throw new ConflictException({ code: 'SHOP_CLOSED', message: 'Quán đóng cửa' });

  const customer = await tx.user.findUnique({
    where: { id: studentId, role: 'STUDENT' },
    select: { name: true, phone: true },
  });
  if (!customer) throw forbidden();
  if (!customer.name.trim() || Array.from(customer.name).length > 200)
    throw invalidCheckout('customer.name', 'Kiểm tra tên trong hồ sơ.');
  if (!/^0[0-9]{9}$/.test(customer.phone))
    throw invalidCheckout('customer.phone', 'Kiểm tra số điện thoại trong hồ sơ.');
  const pickupPoint = await tx.pickupPoint.findUnique({
    where: { id: pickupPointId },
    select: { id: true, name: true },
  });
  if (!pickupPoint) throw invalidCheckout('pickupPointId', 'Chọn lại điểm nhận.');

  const ids = input.items.map(({ dishId }) => dishId.toLowerCase());
  const duplicate = ids.findIndex((id, i) => ids.indexOf(id) !== i);
  if (duplicate !== -1) throw invalidCheckout(`items.${duplicate}.dishId`, 'Trùng món.');
  const dishes = await tx.dish.findMany({
    where: { id: { in: ids }, restaurantId },
    select: { id: true, name: true, price: true, isAvailable: true, isHidden: true },
  });
  const unavailable: string[] = [];
  const items = input.items.map((line, i) => {
    const dish = dishes.find((d) => d.id === ids[i]);
    if (!dish) throw invalidCheckout(`items.${i}.dishId`, 'Món không thuộc quán.');
    if (!dish.isAvailable || dish.isHidden) unavailable.push(dish.id);
    return {
      dishId: dish.id,
      name: dish.name,
      unitPrice: dish.price,
      quantity: line.quantity,
      note: line.note?.trim() || undefined,
    };
  });
  if (unavailable.length)
    throw new ConflictException({
      code: 'DISH_UNAVAILABLE',
      message: 'Món vừa hết',
      dishIds: unavailable,
    });
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const deliveryFee = chargedFee(shop);
  const total = subtotal + deliveryFee;
  if (total > 2147483647) throw invalidCheckout('root', 'Tổng vượt giới hạn VND.');
  const quote: Quote = { restaurantId: shop.id, pickupPoint, items, subtotal, deliveryFee, total };
  return { quote, customer, restaurantName: shop.name, shopPhone: shop.owner.phone };
}
