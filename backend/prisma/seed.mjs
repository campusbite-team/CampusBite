import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const imageUrl = 'https://placehold.co/600x400?text=CampusBite';

// Stable keys and insert-only seeds preserve edits and existing receipts.
try {
  await db.$transaction(async (tx) => {
    const points = [];
    for (const [i, name] of ['Cổng B2 · KTX khu B', 'Cổng A · KTX khu A'].entries()) {
      points.push(
        await tx.pickupPoint.upsert({
          where: { name },
          update: {},
          create: { id: id(i ? 12 : 2), name },
        }),
      );
    }
    const shops = ['Bún bò O Xuân', 'Cơm tấm Cô Ba'];
    for (const [i, name] of shops.entries()) {
      const shopId = id(i ? 11 : 1);
      const area = 'Ký túc xá khu ' + (i ? 'A' : 'B');
      await tx.restaurant.upsert({
        where: { id: shopId },
        update: {},
        create: {
          id: shopId,
          name,
          area,
          address: 'Cổng ' + (i ? 'A' : 'B2') + ', ' + area,
          imageUrl,
          deliveryFeeEnabled: !i,
          deliveryFee: i ? 0 : 5000,
        },
      });
      for (const role of ['STUDENT', 'SHOP']) {
        const student = role === 'STUDENT';
        const userId = id(20 + 2 * i + Number(!student));
        await tx.user.upsert({
          where: { id: userId },
          update: {},
          create: {
            id: userId,
            email: role.toLowerCase() + (i + 1) + '@example.invalid',
            name: student ? (i ? 'Sinh viên thử 2' : 'Sinh viên thử') : name,
            phone: String(2 * i + Number(!student)).padStart(10, '0'),
            role,
            shopId: student ? null : shopId,
            defaultPickupPointId: student ? points[i].id : null,
          },
        });
      }
    }
    await tx.dish.createMany({
      skipDuplicates: true,
      data: [
        { id: id(3), restaurantId: id(1), name: 'Bún bò đặc biệt', price: 55000, imageUrl },
        { id: id(4), restaurantId: id(1), name: 'Bún bò', price: 49000, imageUrl },
        {
          id: id(7),
          restaurantId: id(1),
          name: 'Bún giò',
          price: 45000,
          imageUrl,
          isAvailable: false,
        },
        { id: id(13), restaurantId: id(11), name: 'Cơm tấm', price: 35000, imageUrl },
        {
          id: id(14),
          restaurantId: id(11),
          name: 'Cơm bì',
          price: 30000,
          imageUrl,
          isAvailable: false,
        },
      ],
    });
    const at = new Date('2026-12-10T04:00:00Z');
    const accepted = new Date('2026-12-10T04:01:00Z');
    await tx.order.upsert({
      where: { id: id(6) },
      update: {},
      create: {
        id: id(6),
        code: 'CB8843',
        studentId: id(20),
        restaurantId: id(1),
        restaurantName: shops[0],
        shopPhone: '0000000001',
        customerName: 'Sinh viên thử',
        customerPhone: '0000000000',
        pickupPointId: points[0].id,
        pickupName: points[0].name,
        subtotal: 104000,
        deliveryFee: 5000,
        total: 109000,
        paymentMethod: 'QR',
        status: 'PREPARING',
        version: 2,
        createdAt: at,
        updatedAt: accepted,
        etaAt: new Date('2026-12-10T04:21:00Z'),
        items: {
          create: [
            {
              position: 0,
              dishId: id(3),
              name: 'Bún bò đặc biệt',
              quantity: 1,
              unitPrice: 55000,
              note: 'Không hành',
            },
            { position: 1, dishId: id(4), name: 'Bún bò', quantity: 1, unitPrice: 49000 },
          ],
        },
        history: {
          create: [
            {
              version: 1,
              status: 'PENDING',
              at,
              notification: {
                create: {
                  recipient: 'shop:' + id(1),
                  type: 'NEW_ORDER',
                  createdAt: at,
                  isRead: true,
                },
              },
            },
            {
              version: 2,
              status: 'PREPARING',
              at: accepted,
              notification: {
                create: {
                  recipient: 'student:' + id(20),
                  type: 'PREPARING',
                  createdAt: accepted,
                  isRead: true,
                },
              },
            },
          ],
        },
        payment: {
          create: {
            amount: 109000,
            reference: 'CB8843',
            qrPayload: 'CAMPUSBITE-TEST:CB8843:109000',
          },
        },
      },
    });
  });
  console.log('CampusBite demo seed OK');
} finally {
  await db.$disconnect();
}
