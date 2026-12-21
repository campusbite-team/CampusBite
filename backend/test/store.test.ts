import assert from 'node:assert/strict';
import test from 'node:test';
import { checkTransition } from '../src/store';
import { ORDER_STATUSES } from '../src/models';

test('student may cancel only pending orders', () => {
  checkTransition('PENDING', 'CANCELLED', false);
  assert.throws(() => checkTransition('PREPARING', 'CANCELLED', false), { status: 409 });
  assert.throws(() => checkTransition('PENDING', 'PREPARING', false), { status: 403 });
  assert.throws(() => checkTransition('PENDING', 'CANCELLED', true), { status: 403 });
});
test('terminal states cannot change', () => {
  for (const state of ['REJECTED', 'CANCELLED', 'COMPLETED'] as const)
    for (const target of ORDER_STATUSES)
      assert.throws(() => checkTransition(state, target, target !== 'CANCELLED'), { status: 409 });
});

test('OpenAPI order examples preserve totals and status history', async () => {
  const { readFileSync } = await import('node:fs');
  const { parse } = await import('yaml');
  const { components } = parse(readFileSync('../docs/api/openapi.yaml', 'utf8'));
  assert.deepEqual(components.schemas.Order.properties.status.enum, ORDER_STATUSES);
  for (const { value: o } of Object.values(components.examples) as {
    value: {
      items: { unitPrice: number; quantity: number }[];
      subtotal: number;
      deliveryFee: number;
      total: number;
      history: { status: string; at: string }[];
      status: string;
    };
  }[]) {
    assert.equal(
      o.subtotal,
      o.items.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
    );
    assert.equal(o.total, o.subtotal + o.deliveryFee);
    assert.equal(o.history.at(-1)?.status, o.status);
    assert.ok(
      o.history.every((e, i) => i === 0 || Date.parse(e.at) >= Date.parse(o.history[i - 1].at)),
    );
  }
});
