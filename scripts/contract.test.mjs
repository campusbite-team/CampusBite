import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';

const spec = parse(readFileSync(new URL('../docs/api/openapi.yaml', import.meta.url), 'utf8'));
const { examples } = spec.components;
const shopUpdates = spec.paths['/shops/me/orders/{orderId}'].patch;
const actions = shopUpdates.requestBody.content['application/json'].examples;

for (const method of ['COD', 'QR']) {
  test(`${method}: receipt, delivery history and checkout agree`, () => {
    const input =
      spec.paths['/orders'].post.requestBody.content['application/json'].examples[method].value;
    const history = [];
    const initial = examples[`${method}_PENDING`].value;
    for (const status of ['PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'COMPLETED']) {
      const order = examples[`${method}_${status}`].value;
      history.push(status);
      assert.equal(order.id, initial.id);
      assert.equal(order.paymentMethod, method);
      assert.equal(order.pickupPoint.id, input.pickupPointId);
      assert.deepEqual(
        order.history.map((e) => e.status),
        history,
      );
      assert.equal(order.status, status);
      assert.deepEqual(
        order.items.map(({ dishId, quantity }) => ({ dishId, quantity })),
        input.items.map(({ dishId, quantity }) => ({ dishId, quantity })),
      );
      assert.equal(
        order.items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
        order.subtotal,
      );
      assert.equal(order.subtotal + order.deliveryFee, input.expectedTotal);
      assert.equal(order.total, input.expectedTotal);
      if (history.length > 1) {
        assert.equal(
          Date.parse(order.etaAt) - Date.parse(order.history[1].at),
          actions.accept.value.etaMinutes * 60000,
        );
      }
    }
    assert.equal(examples[`${method}_COMPLETED`].value.paymentStatus, 'PAID');
  });
}

test('reporting a trial QR transfer is not confirmation or a delivery step', () => {
  const payment =
    spec.paths['/orders/{orderId}/payment'].get.responses['200'].content['application/json']
      .examples.trial.value;
  assert.equal(payment.testOnly, true);
  assert.match(payment.qrPayload, /^CAMPUSBITE-TEST:/);
  for (const [key, status] of [
    ['QR_PREPARING', 'UNPAID'],
    ['QR_REPORTED', 'REPORTED'],
    ['QR_PAID', 'PAID'],
  ]) {
    const { value: order } = examples[key];
    assert.equal(order.id, payment.orderId);
    assert.equal(order.code, payment.reference);
    assert.equal(order.total, payment.amount);
    assert.equal(order.status, 'PREPARING');
    assert.equal(order.paymentStatus, status);
  }
});
