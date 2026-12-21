import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, Prisma, Restaurant } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from './prisma.service';
import type { CreateOrderDto, QueryRestaurantsDto } from './customer/customer.dto';
import type { CreateDishDto, UpdateDishDto, UpdateShopOrderStatusDto } from './shop/shop.dto';

type OrderActor = { studentId: string } | { shopId: string };

function orderConflict(
  currentStatus: OrderStatus,
  message = 'Không thể chuyển trạng thái. Tải lại đơn.',
) {
  return new ConflictException({ code: 'INVALID_TRANSITION', message, currentStatus });
}

const transitions: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['PREPARING', 'REJECTED', 'CANCELLED'],
  PREPARING: ['DELIVERING'],
  DELIVERING: ['ARRIVED'],
  ARRIVED: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

function paymentConflict() {
  return new ConflictException({
    code: 'PAYMENT_CONFLICT',
    message: 'Phương thức hoặc trạng thái không cho phép thao tác này.',
  });
}

function staleOrder(currentVersion: number) {
  return new HttpException(
    {
      code: 'STALE_ORDER',
      message: 'Đơn đã thay đổi. Tải lại trước khi tiếp tục.',
      currentVersion,
    },
    HttpStatus.PRECONDITION_FAILED,
  );
}

export function checkTransition(from: OrderStatus, to: OrderStatus, shop: boolean) {
  if (shop ? to === 'CANCELLED' : to !== 'CANCELLED') throw new ForbiddenException();
  if (!transitions[from].includes(to)) throw orderConflict(from);
}

export const receipt = {
  items: {
    orderBy: { position: 'asc' },
    select: { dishId: true, name: true, quantity: true, unitPrice: true, note: true },
  },
  history: { orderBy: { version: 'asc' }, select: { status: true, at: true, reason: true } },
} satisfies Prisma.OrderInclude;

export function present(row: Prisma.OrderGetPayload<{ include: typeof receipt }>) {
  const {
    customerName,
    customerPhone,
    pickupPointId,
    pickupName,
    items,
    history,
    note,
    etaAt,
    paymentRejectionReason,
    ...order
  } = row;
  return {
    id: order.id,
    code: order.code,
    restaurantId: order.restaurantId,
    restaurantName: order.restaurantName,
    shopPhone: order.shopPhone,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    status: order.status,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    version: order.version,
    customer: { name: customerName, phone: customerPhone },
    pickupPoint: { id: pickupPointId, name: pickupName },
    items: items.map((i) => ({ ...i, note: i.note ?? undefined })),
    history: history.map((e) => ({ ...e, reason: e.reason ?? undefined })),
    note: note ?? undefined,
    etaAt: etaAt ?? undefined,
    paymentRejectionReason: paymentRejectionReason ?? undefined,
  };
}
function restaurantView(r: Restaurant) {
  return {
    id: r.id,
    name: r.name,
    address: r.address,
    imageUrl: r.imageUrl,
    isOpen: r.isOpen,
    deliveryFee: r.deliveryFeeEnabled ? r.deliveryFee : 0,
  };
}

const dishFields = {
  id: true,
  name: true,
  price: true,
  imageUrl: true,
  description: true,
  isAvailable: true,
  isHidden: true,
} satisfies Prisma.DishSelect;

@Injectable()
export class Store {
  constructor(private readonly db: PrismaService) {}

  async listRestaurants({ q, area, openOnly, limit = 20, cursor }: QueryRestaurantsDto) {
    const keyword = q?.trim();
    const where: Prisma.RestaurantWhereInput = {
      area,
      isOpen: openOnly || undefined,
      OR: keyword
        ? [
            { name: { contains: keyword, mode: 'insensitive' } },
            { address: { contains: keyword, mode: 'insensitive' } },
          ]
        : undefined,
    };
    if (cursor && !(await this.db.restaurant.findFirst({ where: { ...where, id: cursor } })))
      throw new BadRequestException('Cursor không hợp lệ');
    const rows = await this.db.restaurant.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    return {
      items: rows.slice(0, limit).map(restaurantView),
      nextCursor: rows.length > limit ? rows[limit - 1].id : null,
    };
  }

  async findRestaurant(id: string) {
    const row = await this.db.restaurant.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Không tìm thấy quán');
    return restaurantView(row);
  }

  async listDishes(restaurantId: string, shop = false) {
    await this.findRestaurant(restaurantId);
    return this.db.dish.findMany({
      select: dishFields,
      where: { restaurantId, isHidden: shop ? undefined : false },
      orderBy: { id: 'asc' },
    });
  }

  async patchShop(id: string, patch: { isOpen?: boolean }) {
    await this.findRestaurant(id);
    return restaurantView(
      await this.db.restaurant.update({ where: { id }, data: { isOpen: patch.isOpen } }),
    );
  }

  async addDish(restaurantId: string, input: CreateDishDto) {
    await this.findRestaurant(restaurantId);
    return this.db.dish.create({
      select: dishFields,
      data: {
        ...input,
        restaurantId,
        name: input.name.trim(),
        imageUrl: input.imageUrl ?? 'https://placehold.co/300x200?text=CampusBite',
      },
    });
  }

  async updateDish(restaurantId: string, id: string, patch: UpdateDishDto) {
    if (!Object.values(patch).some((v) => v !== undefined)) throw new BadRequestException();
    const [changed] = await this.db.dish.updateManyAndReturn({
      select: dishFields,
      where: { id, restaurantId },
      data: { ...patch, name: patch.name?.trim() },
    });
    if (!changed) throw new NotFoundException('Không tìm thấy món');
    return changed;
  }

  createOrder(input: CreateOrderDto, studentId: string) {
    return this.db.$transaction(
      async (tx) => {
        const { restaurantId, pickupPointId, paymentMethod } = input;
        const restaurant = await tx.restaurant.findUnique({
          where: { id: restaurantId },
          include: { owner: { select: { phone: true } } },
        });
        if (!restaurant) throw new NotFoundException();
        if (!restaurant.isOpen || !restaurant.owner)
          throw new ConflictException('Quán chưa nhận đơn');
        const student = await tx.user.findUnique({
          where: { id: studentId, role: 'STUDENT' },
        });
        if (!student)
          throw new ForbiddenException({
            code: 'FORBIDDEN',
            message: 'Tài khoản sinh viên không hợp lệ.',
          });
        const point = await tx.pickupPoint.findUnique({ where: { id: pickupPointId } });
        if (!point) throw new BadRequestException('Điểm nhận không hợp lệ');
        const ids = input.items.map((i) => i.dishId.toLowerCase());
        if (new Set(ids).size !== ids.length) throw new BadRequestException('Trùng món');
        const dishes = await tx.dish.findMany({ where: { id: { in: ids }, restaurantId } });
        const items = input.items.map((line, position) => {
          const dish = dishes.find((d) => d.id === ids[position]);
          if (!dish) throw new BadRequestException('Món không thuộc quán');
          if (!dish.isAvailable || dish.isHidden) throw new ConflictException('Món không còn bán');
          return {
            position,
            dishId: dish.id,
            name: dish.name,
            unitPrice: dish.price,
            quantity: line.quantity,
            note: line.note?.trim() || undefined,
          };
        });
        const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
        const deliveryFee = restaurantView(restaurant).deliveryFee;
        const total = subtotal + deliveryFee;
        if (total > 2147483647) throw new BadRequestException('Tổng vượt giới hạn VND');
        if (total !== input.expectedTotal)
          throw new ConflictException({
            code: 'TOTAL_CHANGED',
            message: 'Tổng tiền đã thay đổi',
            currentTotal: total,
          });
        const code = 'CB' + randomUUID().replaceAll('-', '').toUpperCase();
        const at = new Date();
        return present(
          await tx.order.create({
            data: {
              code,
              studentId,
              restaurantId,
              pickupPointId,
              pickupName: point.name,
              customerName: student.name,
              customerPhone: student.phone,
              restaurantName: restaurant.name,
              shopPhone: restaurant.owner.phone,
              note: input.note?.trim() || undefined,
              subtotal,
              deliveryFee,
              total,
              paymentMethod,
              createdAt: at,
              updatedAt: at,
              items: { create: items },
              history: { create: { version: 1, status: 'PENDING', at } },
            },
            include: receipt,
          }),
        );
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async findOrder(id: string, studentId: string) {
    const row = await this.db.order.findUnique({ where: { id, studentId }, include: receipt });
    if (!row) throw new NotFoundException();
    return present(row);
  }

  async listShopOrders(restaurantId: string, status?: OrderStatus) {
    await this.findRestaurant(restaurantId);
    const rows = await this.db.order.findMany({
      where: { restaurantId, status },
      include: receipt,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map(present);
  }

  transitionOrder(id: string, action: UpdateShopOrderStatusDto, actor: OrderActor) {
    return this.db.$transaction(async (tx) => {
      const shop = 'shopId' in actor;
      const owner = shop
        ? { restaurantId: actor.shopId.toLowerCase() }
        : { studentId: actor.studentId };
      const row = await tx.order.findUnique({ where: { id } });
      if (!row || (!shop && row.studentId !== actor.studentId))
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' });
      if (shop && row.restaurantId !== owner.restaurantId) throw new ForbiddenException();
      const { status, etaMinutes, reason } = action;
      checkTransition(row.status, status, shop);
      if (status === 'COMPLETED' && row.paymentMethod === 'QR' && row.paymentStatus !== 'PAID')
        throw orderConflict(row.status, 'QR chưa đối soát');
      const at = new Date();
      const version = row.version + 1;
      const result = await tx.order.updateMany({
        where: { id, ...owner, status: row.status, version: row.version },
        data: {
          status,
          version,
          updatedAt: at,
          etaAt: status === 'PREPARING' ? new Date(at.getTime() + etaMinutes * 60000) : undefined,
          paymentStatus: status === 'COMPLETED' && row.paymentMethod === 'COD' ? 'PAID' : undefined,
        },
      });
      if (!result.count) {
        const latest = await tx.order.findUnique({
          where: { id, ...owner },
          select: { status: true },
        });
        if (!latest)
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' });
        throw orderConflict(latest.status);
      }
      await tx.orderEvent.create({
        data: {
          orderId: id,
          status,
          at,
          version,
          reason: status === 'REJECTED' ? reason.trim() : undefined,
        },
      });
      return present(await tx.order.findUniqueOrThrow({ where: { id }, include: receipt }));
    });
  }

  changePayment(
    id: string,
    action: 'report' | 'confirm',
    actorId: string,
    expectedVersion: number,
  ) {
    return this.db.$transaction(async (tx) => {
      const reporting = action === 'report';
      const actor = await tx.user.findUnique({
        where: { id: actorId },
        select: { role: true, shopId: true },
      });
      const row = await tx.order.findUnique({ where: { id }, include: receipt });
      if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn.' });
      if (
        !actor ||
        (reporting
          ? actor.role !== 'STUDENT' || row.studentId !== actorId
          : actor.role !== 'SHOP' || row.restaurantId !== actor.shopId)
      )
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Không có quyền với đơn này.' });

      if (row.version !== expectedVersion) throw staleOrder(row.version);
      const target = reporting ? 'REPORTED' : 'PAID';
      if (row.paymentMethod !== 'QR') throw paymentConflict();
      if (row.paymentStatus === target) return present(row);
      if (
        !['PREPARING', 'DELIVERING', 'ARRIVED'].includes(row.status) ||
        row.paymentStatus !== (reporting ? 'UNPAID' : 'REPORTED')
      )
        throw paymentConflict();

      const at = new Date();
      const result = await tx.order.updateMany({
        where: { id, version: expectedVersion },
        data: {
          paymentStatus: target,
          version: { increment: 1 },
          updatedAt: at,
          paymentRejectionReason: null,
        },
      });
      if (!result.count) {
        const latest = await tx.order.findUniqueOrThrow({
          where: { id },
          select: { version: true },
        });
        throw staleOrder(latest.version);
      }
      // Also support QR orders created before this migration, without a Payment row.
      if (!reporting) {
        const audit = { confirmedAt: at, confirmedById: actorId };
        await tx.payment.upsert({
          where: { orderId: id },
          update: audit,
          create: {
            orderId: id,
            amount: row.total,
            reference: row.code,
            qrPayload: 'CAMPUSBITE-TEST:' + row.code + ':' + row.total,
            ...audit,
          },
        });
      }
      return present(await tx.order.findUniqueOrThrow({ where: { id }, include: receipt }));
    });
  }

  async shopSummary(restaurantId: string) {
    const { isOpen } = await this.findRestaurant(restaurantId);
    // Daily summary uses Vietnam local midnight (UTC+7).
    const offset = 7 * 3600000;
    const start = Math.floor((Date.now() + offset) / 86400000) * 86400000 - offset;
    const today = {
      restaurantId,
      createdAt: { gte: new Date(start), lt: new Date(start + 86400000) },
    };
    const [ordersToday, pending, revenue, dishes] = await this.db.$transaction([
      this.db.order.count({ where: today }),
      this.db.order.count({ where: { restaurantId, status: 'PENDING' } }),
      this.db.order.aggregate({ where: { ...today, status: 'COMPLETED' }, _sum: { total: true } }),
      this.db.dish.count({ where: { restaurantId } }),
    ]);
    return { ordersToday, pending, revenueToday: revenue._sum.total ?? 0, dishes, isOpen };
  }
}
