// Self-check: exercises every endpoint of CampusBite API v1 (RESTful routes).
// Usage: node test/api.smoke.js [baseUrl]
const BASE = process.argv[2] || 'http://localhost:3000/api/v1';

let pass = 0;
let fail = 0;
const failures = [];

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = text;
  }
  return { status: res.status, body: json };
}

function check(name, cond, detail) {
  if (cond) {
    pass += 1;
    console.log(`PASS  ${name}`);
  } else {
    fail += 1;
    failures.push(`${name} :: ${detail}`);
    console.log(`FAIL  ${name} :: ${detail}`);
  }
}

const newOrder = {
  restaurantId: 'R01',
  customerName: 'Nguyễn Văn A',
  phone: '0901234567',
  address: 'Ký túc xá B2, phòng 305',
  note: 'Ít đá',
  items: [
    { dishId: 'D01', quantity: 2 },
    { dishId: 'D02', quantity: 1 },
  ],
};

(async () => {
  console.log(`BASE = ${BASE}\n`);

  // ---------- Khách hàng: danh mục ----------
  let r = await call('GET', '/restaurants');
  check(
    'GET /restaurants -> 200 array',
    r.status === 200 && Array.isArray(r.body) && r.body.length >= 3,
    JSON.stringify(r).slice(0, 160),
  );

  r = await call('GET', '/restaurants?openOnly=true');
  check(
    'GET /restaurants?openOnly=true',
    r.status === 200 && r.body.every((x) => x.isOpen),
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('GET', '/restaurants?area=' + encodeURIComponent('Ký túc xá khu A'));
  check(
    'GET /restaurants?area=',
    r.status === 200 && r.body.length > 0 && r.body.every((x) => x.area === 'Ký túc xá khu A'),
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('GET', '/restaurants?q=' + encodeURIComponent('cơm'));
  check(
    'GET /restaurants?q=',
    r.status === 200 && r.body.length > 0,
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('GET', '/restaurants/R01');
  check(
    'GET /restaurants/R01 có dishes',
    r.status === 200 && r.body.dishes.length === 3,
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('GET', '/restaurants/R01/dishes');
  check(
    'GET /restaurants/R01/dishes',
    r.status === 200 && r.body.length === 3,
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('GET', '/restaurants/R99');
  check('GET /restaurants/R99 -> 404', r.status === 404, JSON.stringify(r));

  // ---------- Khách hàng: đơn ----------
  r = await call('POST', '/orders', newOrder);
  const order = r.body;
  check(
    'POST /orders -> 201 PENDING',
    r.status === 201 && order.status === 'PENDING',
    JSON.stringify(r).slice(0, 200),
  );
  check('POST /orders total đúng', order.total === 35000 * 2 + 32000, `total=${order.total}`);
  check(
    'POST /orders statusHistory 1 bước',
    order.statusHistory.length === 1,
    JSON.stringify(order.statusHistory),
  );

  const id = order.id;
  r = await call('GET', `/demo/orders/${id}`);
  check(
    'GET /demo/orders/:id -> 200',
    r.status === 200 && r.body.id === id,
    JSON.stringify(r).slice(0, 160),
  );

  r = await call('GET', '/demo/orders/CB20990101-999');
  check('GET /demo/orders/:id lạ -> 404', r.status === 404, JSON.stringify(r));

  // ---------- Validation ----------
  r = await call('POST', '/orders', { ...newOrder, phone: '123' });
  check('POST /orders phone sai -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  r = await call('POST', '/orders', { ...newOrder, items: [] });
  check('POST /orders items rỗng -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  r = await call('POST', '/orders', { ...newOrder, restaurantId: 'R03' });
  check('POST /orders quán đóng -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  r = await call('POST', '/orders', { ...newOrder, items: [{ dishId: 'D04', quantity: 1 }] });
  check('POST /orders món quán khác -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  r = await call('POST', '/orders', { ...newOrder, items: [{ dishId: 'D03', quantity: 1 }] });
  check('POST /orders món tạm hết -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  r = await call('POST', '/orders', { ...newOrder, items: [{ dishId: 'D01', quantity: 99 }] });
  check('POST /orders qty > 20 -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  // ---------- Cửa hàng: resource ----------
  r = await call('GET', '/shops/R01');
  check(
    'GET /shops/R01 -> 200',
    r.status === 200 && r.body.id === 'R01',
    JSON.stringify(r).slice(0, 160),
  );

  r = await call('PATCH', '/shops/R02', { isOpen: false });
  check(
    'PATCH /shops/R02 {isOpen:false}',
    r.status === 200 && r.body.isOpen === false,
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('POST', '/orders', {
    ...newOrder,
    restaurantId: 'R02',
    items: [{ dishId: 'D04', quantity: 1 }],
  });
  check('POST /orders vào quán vừa đóng -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  r = await call('PATCH', '/shops/R02', { isOpen: true });
  check(
    'PATCH /shops/R02 mở lại',
    r.status === 200 && r.body.isOpen === true,
    JSON.stringify(r.body).slice(0, 160),
  );

  // ---------- Cửa hàng: cô lập dữ liệu ----------
  r = await call('GET', '/shops/R02/orders');
  check(
    'GET /shops/R02/orders không lẫn đơn R01',
    r.status === 200 && r.body.every((o) => o.restaurantId === 'R02'),
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('PATCH', `/shops/R02/orders/${id}`, { status: 'ACCEPTED' });
  check('PATCH đơn quán khác -> 403', r.status === 403, JSON.stringify(r));

  r = await call('GET', '/shops/R99/summary');
  check('GET /shops/R99/summary -> 404', r.status === 404, JSON.stringify(r));

  // ---------- Cửa hàng: lifecycle RESTful ----------
  r = await call('GET', '/shops/R01/orders?status=PENDING');
  check(
    'GET /shops/R01/orders?status=PENDING',
    r.status === 200 && r.body.some((o) => o.id === id),
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('PATCH', `/shops/R01/orders/${id}`, { status: 'READY' });
  check('PATCH PENDING->READY -> 409', r.status === 409, JSON.stringify(r));

  r = await call('PATCH', `/shops/R01/orders/${id}`, { status: 'COMPLETED' });
  check('PATCH PENDING->COMPLETED -> 409', r.status === 409, JSON.stringify(r));

  r = await call('PATCH', `/shops/R01/orders/${id}`, { status: 'DONE' });
  check('PATCH status không hợp lệ -> 400', r.status === 400, JSON.stringify(r));

  r = await call('PATCH', `/shops/R01/orders/${id}`, { status: 'ACCEPTED' });
  check(
    'PATCH PENDING->ACCEPTED -> 200',
    r.status === 200 && r.body.status === 'ACCEPTED',
    JSON.stringify(r).slice(0, 160),
  );

  r = await call('PATCH', `/shops/R01/orders/${id}`, { status: 'ACCEPTED' });
  check('PATCH ACCEPTED->ACCEPTED -> 409', r.status === 409, JSON.stringify(r));

  r = await call('PATCH', `/shops/R01/orders/${id}`, { status: 'READY' });
  check(
    'PATCH ACCEPTED->READY -> 200',
    r.status === 200 && r.body.status === 'READY',
    JSON.stringify(r).slice(0, 160),
  );

  r = await call('PATCH', `/shops/R01/orders/${id}`, { status: 'COMPLETED' });
  check(
    'PATCH READY->COMPLETED -> 200',
    r.status === 200 && r.body.status === 'COMPLETED',
    JSON.stringify(r).slice(0, 160),
  );

  r = await call('GET', `/demo/orders/${id}`);
  check(
    'GET /demo/orders/:id lịch sử 4 bước',
    r.body.statusHistory.length === 4,
    JSON.stringify(r.body.statusHistory),
  );

  r = await call('PATCH', `/orders/${id}`, { status: 'CANCELLED' });
  check('PATCH khách huỷ đơn COMPLETED -> 409', r.status === 409, JSON.stringify(r));

  r = await call('PATCH', `/orders/${id}`, { status: 'ACCEPTED' });
  check('PATCH khách đặt ACCEPTED -> 403', r.status === 403, JSON.stringify(r));

  // reject flow
  r = await call('POST', '/orders', newOrder);
  const rejectId = r.body.id;
  r = await call('PATCH', `/shops/R01/orders/${rejectId}`, { status: 'REJECTED' });
  check('PATCH REJECTED thiếu reason -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  r = await call('PATCH', `/shops/R01/orders/${rejectId}`, {
    status: 'REJECTED',
    reason: 'Hết nguyên liệu sườn',
  });
  check(
    'PATCH REJECTED kèm reason -> 200',
    r.status === 200 &&
      r.body.status === 'REJECTED' &&
      r.body.statusHistory.at(-1).note === 'Hết nguyên liệu sườn',
    JSON.stringify(r.body.statusHistory),
  );

  r = await call('PATCH', `/shops/R01/orders/${rejectId}`, { status: 'ACCEPTED' });
  check('PATCH REJECTED->ACCEPTED -> 409', r.status === 409, JSON.stringify(r));

  // cancel flow
  r = await call('POST', '/orders', newOrder);
  const cancelId = r.body.id;
  r = await call('PATCH', `/orders/${cancelId}`, { status: 'CANCELLED' });
  check(
    'PATCH khách huỷ PENDING -> 200',
    r.status === 200 && r.body.status === 'CANCELLED',
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('PATCH', `/shops/R01/orders/${cancelId}`, { status: 'ACCEPTED' });
  check('PATCH CANCELLED->ACCEPTED -> 409', r.status === 409, JSON.stringify(r));

  // ---------- Cửa hàng: thực đơn ----------
  r = await call('GET', '/shops/R01/dishes');
  check(
    'GET /shops/R01/dishes -> 200',
    r.status === 200 && r.body.length === 3,
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('POST', '/shops/R01/dishes', {
    name: 'Cơm tấm gà nướng',
    price: 38000,
    description: 'Gà nướng mật ong',
  });
  const dish = r.body;
  check(
    'POST /shops/R01/dishes -> 201',
    r.status === 201 && dish.restaurantId === 'R01',
    JSON.stringify(r).slice(0, 160),
  );

  r = await call('POST', '/shops/R01/dishes', { name: 'X', price: 10 });
  check('POST dish giá < 1000 -> 400', r.status === 400, JSON.stringify(r).slice(0, 160));

  r = await call('PATCH', `/shops/R01/dishes/${dish.id}`, { price: 39000, isAvailable: false });
  check(
    'PATCH dish sửa giá + isAvailable',
    r.status === 200 && r.body.price === 39000 && r.body.isAvailable === false,
    JSON.stringify(r.body).slice(0, 160),
  );

  r = await call('PATCH', '/shops/R01/dishes/D04', { price: 40000 });
  check('PATCH dish quán khác -> 404', r.status === 404, JSON.stringify(r));

  r = await call('PATCH', '/shops/R01/dishes/D99', { price: 40000 });
  check('PATCH dish không tồn tại -> 404', r.status === 404, JSON.stringify(r));

  r = await call('GET', '/shops/R01/summary');
  check(
    'GET /shops/R01/summary',
    r.status === 200 && r.body.ordersToday > 0 && r.body.revenueToday > 0,
    JSON.stringify(r.body),
  );

  r = await call('GET', '/nope');
  check('route lạ -> 404', r.status === 404, JSON.stringify(r));

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log('\nFailures:');
    failures.forEach((f) => console.log('  - ' + f));
    process.exit(1);
  }
})();
