import assert from 'node:assert/strict';
import { Store } from '../dist/store.js';

/** Tìm quán không dấu, theo trang và theo bộ lọc. Tự xoá quán thử khi xong. */
export async function checkRestaurantSearch(db) {
  const store = new Store(db);
  const imageUrl = 'https://example.invalid/a.png';
  const ids = [];
  const add = async (name, data = {}) => {
    const row = await db.restaurant.create({
      data: { name, address: 'Đường số 1', area: 'Khu thử', imageUrl, ...data },
    });
    ids.push(row.id);
    await db.dish.create({
      data: { restaurantId: row.id, name: 'Món thử', price: 1000, imageUrl },
    });
  };
  const names = async (query) => (await store.listRestaurants(query)).items.map((r) => r.name);
  try {
    for (let i = 10; i < 32; i++) await add(`Quán thử ${i}`);
    await add('Trà sữa Đậm Đà', { address: 'Cổng C', isOpen: false });
    await add('Giảm 50% _ngon_');
    // Tên gõ bằng dấu tổ hợp (NFD) phải tìm được như tên dựng sẵn (NFC).
    await add('Phở Gà'.normalize('NFD'));

    for (const q of ['com', 'CƠM', 'cơm tấm', ' com tam ', 'cơm'.normalize('NFD')])
      assert.deepEqual(await names({ q }), ['Cơm tấm Cô Ba'], q);
    assert.deepEqual(await names({ q: 'dam da' }), ['Trà sữa Đậm Đà']);
    assert.deepEqual(await names({ q: 'ĐẬM ĐÀ' }), ['Trà sữa Đậm Đà']);
    assert.deepEqual(await names({ q: 'cong c' }), ['Trà sữa Đậm Đà'], 'theo địa chỉ');
    assert.equal((await names({ q: 'phở gà' })).length, 1);
    assert.deepEqual(await names({ q: '%' }), ['Giảm 50% _ngon_'], '% là ký tự thường');
    assert.deepEqual(await names({ q: '_ngon_' }), ['Giảm 50% _ngon_']);
    assert.deepEqual(await names({ q: 'khong co quan nay' }), []);
    assert.deepEqual(await names({ q: 'dam da', openOnly: true }), []);

    // Quán ở trang sau tìm được ngay; phân trang giữ nguyên bộ lọc.
    const all = await store.listRestaurants({});
    assert.ok(all.nextCursor && !all.items.some((r) => r.name === 'Trà sữa Đậm Đà'));
    const first = await store.listRestaurants({ q: 'quan thu' });
    assert.equal(first.items.length, 20);
    const second = await store.listRestaurants({ q: 'quan thu', cursor: first.nextCursor });
    assert.deepEqual(
      second.items.map((r) => r.name),
      ['Quán thử 30', 'Quán thử 31'],
    );
    assert.equal(second.nextCursor, null);
    await assert.rejects(store.listRestaurants({ q: 'com', cursor: first.nextCursor }), {
      status: 400,
    });

    // Quán chưa có món nào đang hiện thì chưa xuất hiện với sinh viên.
    await db.dish.updateMany({ where: { restaurantId: ids[1] }, data: { isHidden: true } });
    assert.deepEqual(await names({ q: 'quan thu 11' }), []);

    // Quán đổi tên thì cột tìm kiếm tự cập nhật.
    await db.restaurant.update({ where: { id: ids[0] }, data: { name: 'Bánh mì Sáu' } });
    assert.deepEqual(await names({ q: 'banh mi' }), ['Bánh mì Sáu']);
  } finally {
    await db.dish.deleteMany({ where: { restaurantId: { in: ids } } });
    await db.restaurant.deleteMany({ where: { id: { in: ids } } });
  }
  console.log('PASS restaurant search: accents, wildcards, filters, pages and renamed shop');
}
