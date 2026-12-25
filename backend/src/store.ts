import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, Prisma, Restaurant } from '@prisma/client';
import { isCodeTaken, orderCode } from './order-code';
import { DEFAULT_IMAGE } from './common/images';
import { searchPattern } from './common/search';
import { forbidden } from './common/access.errors';
import { PrismaService } from './prisma.service';
import type { CreateOrderDto, PreviewInput, QueryRestaurantsDto } from './customer/customer.dto';
import { chargedFee, checkoutHash, priceCart } from './modules/orders/checkout';
import { addNotifications } from './modules/notifications/queue';
import type { CreateDishDto, UpdateDishDto, ShopOrdersQuery } from './shop/shop.dto';
import { afterShopCursor, shopCursor } from './modules/orders/shop-page';
import {
  actionDetails,
  checkTransition,
  orderConflict,
  vietnamDay,
  type OrderAction,
} from './modules/orders/transitions';
import {
  assertCanReadQr,
  buildQrPaymentData,
  normalizeRejectionReason,
  presentPayment,
  resolvePaymentAction,
  staleOrder,
  type PaymentAction,
} from './modules/payments/payment.rules';

export { checkTransition };

type OrderActor = { studentId: string } | { shopId: string };

function completedOn(
  restaurantId: string,
  day: ReturnType<typeof vietnamDay>,
): Prisma.OrderWhereInput {
  return {
    restaurantId,
    status: 'COMPLETED',
    history: { some: { status: 'COMPLETED', at: day } },
  };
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
    deliveryFee: chargedFee(r),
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

/** 30^6 mã nên hiếm khi trùng; giới hạn để lỗi khác không lặp mãi. */
const MAX_CODE_ATTEMPTS = 5;

@Injectable()
export class Store {
  constructor(private readonly db: PrismaService) {}

  async listRestaurants({ q, area, openOnly, limit = 20, cursor }: QueryRestaurantsDto) {
    const keyword = q && searchPattern(q);
    const where: Prisma.RestaurantWhereInput = {
      area,
      isOpen: openOnly || undefined,
      searchText: keyword ? { contains: keyword } : undefined,
      // Quán mới đăng ký chưa có món thì sinh viên chưa đặt được gì.
      dishes: { some: { isHidden: false } },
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
        imageUrl: input.imageUrl ?? DEFAULT_IMAGE,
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
    if (!changed)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy món.' });
    return changed;
  }

  previewOrder(input: PreviewInput, studentId: string) {
    return this.db.$transaction(async (tx) => (await priceCart(tx, input, studentId)).quote, {
      isolationLevel: 'RepeatableRead',
    });
  }

  /** Overridden in tests to force a collision. */
  nextCode = orderCode;

  async createOrder(input: CreateOrderDto, studentId: string, idempotencyKey: string) {
    const requestHash = checkoutHash(input);
    const previousOrder = async (tx: Prisma.TransactionClient) => {
      const row = await tx.order.findUnique({
        where: { studentId_idempotencyKey: { studentId, idempotencyKey } },
        include: receipt,
      });
      if (!row) return null;
      if (row.requestHash !== requestHash)
        throw new ConflictException({
          code: 'KEY_REUSED',
          message: 'Khóa đã dùng cho nội dung khác',
        });
      return present(row);
    };

    // A code collision rolls back everything, so the whole transaction runs again with a new code.
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.db.$transaction(
          async (tx) => {
            // A retry must still work after the menu, fees, profile or order status changed.
            const existing = await previousOrder(tx);
            if (existing) return existing;
            const { quote, customer, restaurantName, shopPhone } = await priceCart(
              tx,
              input,
              studentId,
            );
            const { restaurantId, pickupPoint, items, subtotal, deliveryFee, total } = quote;
            if (total !== input.expectedTotal)
              throw new ConflictException({
                code: 'TOTAL_CHANGED',
                message: 'Xác nhận lại tổng mới',
                currentTotal: total,
              });
            const at = new Date();
            return present(
              await tx.order.create({
                data: {
                  code: this.nextCode(),
                  studentId,
                  idempotencyKey,
                  requestHash,
                  restaurantId,
                  restaurantName,
                  shopPhone,
                  pickupPointId: pickupPoint.id,
                  pickupName: pickupPoint.name,
                  customerName: customer.name,
                  customerPhone: customer.phone,
                  note: input.note?.trim() || undefined,
                  subtotal,
                  deliveryFee,
                  total,
                  paymentMethod: input.paymentMethod,
                  createdAt: at,
                  updatedAt: at,
                  items: { create: items.map((line, position) => ({ ...line, position })) },
                  history: { create: { version: 1, status: 'PENDING', at } },
                },
                include: receipt,
              }),
            );
          },
          { isolationLevel: 'RepeatableRead' },
        );
      } catch (error) {
        // The unique index resolves concurrent inserts. Only a new snapshot can see the winner.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === 'P2002' || error.code === 'P2034')
        ) {
          const winner = await previousOrder(this.db);
          if (winner) return winner;
        }
        if (attempt < MAX_CODE_ATTEMPTS && isCodeTaken(error)) continue;
        throw error;
      }
    }
  }

  async findOrder(id: string, studentId: string) {
    const row = await this.db.order.findUnique({ where: { id, studentId }, include: receipt });
    if (!row)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' });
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

  async shopOrderPage(
    restaurantId: string,
    userId: string,
    { status, limit = 20, cursor }: ShopOrdersQuery,
  ) {
    const scope = { restaurantId, userId, status };
    const rows = await this.db.order.findMany({
      where: { restaurantId, status, ...afterShopCursor(scope, cursor) },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: limit + 1,
      include: receipt,
    });
    return {
      items: rows.slice(0, limit).map(present),
      nextCursor: rows.length > limit ? shopCursor(scope, rows[limit - 1]) : null,
    };
  }

  async findShopOrder(id: string, restaurantId: string) {
    const row = await this.db.order.findUnique({ where: { id, restaurantId }, include: receipt });
    if (!row)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' });
    return present(row);
  }

  transitionOrder(id: string, action: OrderAction, actor: OrderActor) {
    return this.db.$transaction(async (tx) => {
      const shop = 'shopId' in actor;
      const owner = shop
        ? { restaurantId: actor.shopId.toLowerCase() }
        : { studentId: actor.studentId };
      const row = await tx.order.findUnique({ where: { id } });
      if (!row || (!shop && row.studentId !== actor.studentId))
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' });
      if (shop && row.restaurantId !== owner.restaurantId) throw forbidden();
      const { status } = action;
      const at = new Date();
      const { etaAt, reason } = actionDetails(action, at);
      checkTransition(row.status, status, shop);
      if (status === 'COMPLETED' && row.paymentMethod === 'QR' && row.paymentStatus !== 'PAID')
        throw orderConflict(row.status, 'QR chưa đối soát');
      const version = row.version + 1;
      const result = await tx.order.updateMany({
        where: { id, ...owner, status: row.status, version: row.version },
        data: {
          status,
          version,
          updatedAt: at,
          etaAt,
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
      // NotificationWorker (#30) reads this durable event only after the order commits.
      await tx.orderEvent.create({ data: { orderId: row.id, status, at, version, reason } });
      if (status === 'PREPARING' && row.paymentMethod === 'QR') {
        await tx.payment.upsert({
          where: { orderId: row.id },
          update: {},
          create: buildQrPaymentData(row),
        });
      }
      return present(await tx.order.findUniqueOrThrow({ where: { id }, include: receipt }));
    });
  }

  async getOrderPayment(id: string, studentId: string) {
    const row = await this.db.order.findUnique({ where: { id }, include: { payment: true } });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy đơn.' });
    if (row.studentId !== studentId) throw forbidden('Không có quyền với đơn này.');
    assertCanReadQr(row);
    // An older order can derive the same QR from its saved code and total on every read.
    return row.payment ? presentPayment(row.payment) : buildQrPaymentData(row);
  }

  changePayment(
    id: string,
    action: PaymentAction,
    actorId: string,
    expectedVersion: number,
    reason?: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const reporting = action === 'report';
      const confirming = action === 'confirm';
      const rejecting = action === 'reject';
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
        throw forbidden('Không có quyền với đơn này.');

      if (row.version !== expectedVersion) throw staleOrder(row.version);
      const outcome = resolvePaymentAction(row, action);
      if (!('nextStatus' in outcome)) return present(row);
      const rejectionReason = rejecting ? normalizeRejectionReason(reason) : null;

      const at = new Date();
      const result = await tx.order.updateMany({
        where: { id, version: expectedVersion },
        data: {
          paymentStatus: outcome.nextStatus,
          version: { increment: 1 },
          updatedAt: at,
          paymentRejectionReason: rejectionReason,
        },
      });
      if (!result.count) {
        const latest = await tx.order.findUniqueOrThrow({
          where: { id },
          select: { version: true },
        });
        throw staleOrder(latest.version);
      }
      // Confirmation also records the audit for older accepted orders without a Payment row.
      if (confirming) {
        const audit = { confirmedAt: at, confirmedById: actorId };
        await tx.payment.upsert({
          where: { orderId: id },
          update: audit,
          create: {
            ...buildQrPaymentData(row),
            ...audit,
          },
        });
      }
      if (!reporting)
        await addNotifications(tx, [
          {
            orderId: id,
            paymentVersion: expectedVersion + 1,
            type: confirming ? 'PAYMENT_CONFIRMED' : 'PAYMENT_REJECTED',
            recipient: 'student:' + row.studentId,
            createdAt: at,
          },
        ]);
      return present(await tx.order.findUniqueOrThrow({ where: { id }, include: receipt }));
    });
  }

  async shopProfile(restaurantId: string) {
    const restaurant = await this.findRestaurant(restaurantId);
    const completedToday = await this.db.order.count({
      where: completedOn(restaurantId, vietnamDay()),
    });
    return { restaurant, completedToday };
  }

  async shopSummary(restaurantId: string) {
    const { isOpen } = await this.findRestaurant(restaurantId);
    const day = vietnamDay();
    const [ordersToday, pending, completed, dishes] = await this.db.$transaction([
      this.db.order.count({ where: { restaurantId, createdAt: day } }),
      this.db.order.count({ where: { restaurantId, status: 'PENDING' } }),
      this.db.order.aggregate({
        where: completedOn(restaurantId, day),
        _sum: { total: true },
        _count: true,
      }),
      this.db.dish.count({ where: { restaurantId } }),
    ]);
    return {
      ordersToday,
      pending,
      completedToday: completed._count,
      revenueToday: completed._sum.total ?? 0,
      dishes,
      isOpen,
    };
  }
}
