import assert from 'node:assert/strict';
import test from 'node:test';
import { formatVnd } from '../src/shared/format';
import { matchRestaurant, restaurantPage } from '../src/features/restaurants/model';

// Ví dụ `lastPage` của GET /restaurants trong docs/api/openapi.yaml.
const contractExample = {
  items: [
    {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Bún bò O Xuân',
      address: 'Khu B',
      isOpen: true,
      deliveryFee: 5000,
      imageUrl: 'https://example.org/shop.webp',
    },
  ],
  nextCursor: null,
};

test('the contract example parses and a bare array is rejected', () => {
  assert.equal(restaurantPage.parse(contractExample).items[0]?.name, 'Bún bò O Xuân');
  assert.equal(restaurantPage.safeParse(contractExample.items).success, false);
  const negativeFee = { ...contractExample.items[0], deliveryFee: -1 };
  assert.equal(restaurantPage.safeParse({ items: [negativeFee], nextCursor: null }).success, false);
});

test('search ignores Vietnamese accents and case', () => {
  const shop = restaurantPage.parse(contractExample).items[0]!;
  assert.equal(matchRestaurant(shop, 'bun bo'), true);
  assert.equal(matchRestaurant(shop, 'KHU b'), true);
  assert.equal(matchRestaurant(shop, 'trà sữa'), false);
});

test('fees render as whole VND with dot separators', () => {
  assert.equal(formatVnd(5000), '5.000đ');
  assert.equal(formatVnd(1845000), '1.845.000đ');
  assert.equal(formatVnd(0), '0đ');
});
