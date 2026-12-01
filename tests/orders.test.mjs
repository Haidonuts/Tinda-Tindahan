import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../js/data/productCatalog.js';
import { DENOMINATIONS, generateOrders } from '../js/logic/orderGenerator.js';

function seeded(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('approved catalog has one Candy identity and all 21 approved prices', () => {
  assert.deepEqual(PRODUCTS.map(product => product.price),
    [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 21, 23, 24, 25, 27, 30]);
  assert.equal(new Set(PRODUCTS.map(product => product.id)).size, 21);
  assert.equal(PRODUCTS[0].name, 'Candy');
});

for (const mode of ['relaxed', 'difficult']) {
  test(mode + ' order generation obeys the hard constraints across 64 seeds', () => {
    const relaxed = mode === 'relaxed';
    const seen = new Set();
    for (let seed = 0; seed < 64; seed++) {
      const orders = generateOrders(PRODUCTS, mode, seeded(seed));
      const additions = orders.filter(order => order.operation === 'addition');
      const multiplication = orders.filter(order => order.operation === 'multiplication');
      assert.deepEqual(additions.map(order => order.items.length).sort(),
        relaxed ? [2, 2, 2, 3, 3] : [3, 3, 4, 4, 5]);
      assert.equal(new Set(additions.map(order =>
        JSON.stringify(order.items.map(item => item.product.id).sort()))).size, 5);
      for (const order of additions) {
        assert.equal(new Set(order.items.map(item => item.product.id)).size, order.items.length);
        assert.ok(order.items.every(item => item.quantity === 1));
        assert.ok(order.total <= (relaxed ? 75 : 150));
        if (order.items.length === 5) {
          assert.ok(order.items.filter(item => item.product.price > 20).length <= 2);
        }
      }
      assert.equal(multiplication.length, 5);
      assert.ok(multiplication.every(order => order.items.length === 1));
      const items = multiplication.map(order => order.items[0]);
      assert.equal(new Set(items.map(item => item.product.id)).size, 5);
      assert.ok(items.every(item => item.quantity >= 2 && item.quantity <= (relaxed ? 5 : 8)));
      assert.equal(items.filter(item => item.quantity <= (relaxed ? 3 : 4)).length, 2);
      for (const order of orders) {
        assert.equal(order.total, order.items.reduce((sum, item) => sum + item.product.price * item.quantity, 0));
        assert.ok(order.payment >= order.total && order.payment <= (relaxed ? 100 : 200));
        assert.equal(order.change, order.payment - order.total);
        assert.ok(order.change <= (relaxed ? 50 : 100));
        assert.ok(order.paymentPieces.every(piece => DENOMINATIONS.includes(piece)));
        assert.equal(order.paymentPieces.reduce((sum, piece) => sum + piece, 0), order.payment);
        if (order.total === (relaxed ? 100 : 200)) assert.equal(order.change, 0);
        order.items.forEach(item => seen.add(item.product.id));
      }
    }
    assert.equal(seen.size, 21);
  });
}

test('unusable catalog or mode fails explicitly', () => {
  assert.throws(() => generateOrders([], 'relaxed'), /Catalog cannot supply/);
  assert.throws(() => generateOrders(PRODUCTS, 'other'), /order pool is required/);
});

test('Practice honors ten independent source draws and preserves session-wide uniqueness', () => {
  const mixes = [Array(10).fill(0), Array(10).fill(0.99), [0, .8, 0, 0, .8, .8, 0, .8, .8, .8]];
  mixes.forEach((draws, seed) => {
    const fallback = seeded(seed);
    const orders = generateOrders(PRODUCTS, 'practice', () => draws.length ? draws.shift() : fallback());
    const additions = orders.filter(order => order.operation === 'addition');
    const multiplication = orders.filter(order => order.operation === 'multiplication');
    assert.equal(additions.length, 5);
    assert.equal(multiplication.length, 5);
    assert.equal(new Set(additions.map(order => order.items.map(item => item.product.id).sort().join())).size, 5);
    assert.equal(new Set(multiplication.map(order => order.items[0].product.id)).size, 5);
    assert.equal(orders.filter(order => order.source === 'relaxed').length, [10, 0, 4][seed]);
    for (const order of orders) {
      const relaxed = order.source === 'relaxed';
      assert.ok(order.payment <= (relaxed ? 100 : 200));
      assert.ok(order.change <= (relaxed ? 50 : 100));
      if (order.operation === 'addition') {
        assert.ok(order.total <= (relaxed ? 75 : 150));
        assert.ok(order.items.length >= (relaxed ? 2 : 3) && order.items.length <= (relaxed ? 3 : 5));
      } else {
        assert.ok(order.items[0].quantity >= 2 && order.items[0].quantity <= (relaxed ? 5 : 8));
      }
    }
  });
});
