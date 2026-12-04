export const DENOMINATIONS = Object.freeze([1, 5, 10, 20, 50, 100]);

const POOLS = {
  relaxed: {
    additionSizes: [2, 2, 2, 3, 3], additionCap: 75,
    quantityRanges: [[2, 3], [2, 3], [4, 5], [4, 5], [4, 5]],
    paymentCap: 100, changeCap: 50, preferredPieces: 4,
  },
  difficult: {
    additionSizes: [3, 3, 4, 4, 5], additionCap: 150,
    quantityRanges: [[2, 4], [2, 4], [5, 8], [5, 8], [5, 8]],
    paymentCap: 200, changeCap: 100, preferredPieces: 5, preferCarrying: true,
  },
};

export function shuffle(items, random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function additions(products, size, cap) {
  const candidates = [];
  function visit(start, items, total, expensive) {
    if (items.length === size) {
      candidates.push(items);
      return;
    }
    for (let index = start; index <= products.length - (size - items.length); index++) {
      const product = products[index];
      const nextTotal = total + product.price;
      const nextExpensive = expensive + Number(product.price > 20);
      if (nextTotal <= cap && (size !== 5 || nextExpensive <= 2)) {
        visit(index + 1, [...items, { product, quantity: 1 }], nextTotal, nextExpensive);
      }
    }
  }
  visit(0, [], 0, 0);
  return candidates;
}

function prioritizeCarrying(items, needsCarry, random) {
  if (random() >= 0.65) return items;
  return [...items.filter(needsCarry), ...items.filter(item => !needsCarry(item))];
}

function multiplicationOrders(products, slots, random) {
  const options = slots.map(({ range: [min, max], pool }) => {
    const choices = shuffle(products.flatMap(product => {
      const matches = [];
      for (let quantity = min; quantity <= max && quantity * product.price <= pool.paymentCap; quantity++) {
        matches.push({ product, quantity });
      }
      return matches;
    }), random);
    return pool.preferCarrying
      ? prioritizeCarrying(choices, item => item.product.price % 10 * item.quantity >= 10, random)
      : choices;
  });

  function assign(slot, used) {
    if (slot === options.length) return [];
    for (const item of options[slot]) {
      if (used.has(item.product.id)) continue;
      used.add(item.product.id);
      const rest = assign(slot + 1, used);
      if (rest) return [[item], ...rest];
      used.delete(item.product.id);
    }
    return null;
  }
  const orders = assign(0, new Set());
  if (!orders) throw new Error('Catalog cannot supply five distinct multiplication products.');
  return orders;
}

function needsBorrow(payment, total, desiredBorrows) {
  let borrow = 0;
  let count = 0;
  while (total > 0 || borrow) {
    borrow = Number(payment % 10 - borrow < total % 10);
    count += borrow;
    if (count >= desiredBorrows) return true;
    payment = Math.floor(payment / 10);
    total = Math.floor(total / 10);
  }
  return false;
}

export function customerPayments(total, source) {
  const pool = POOLS[source];
  const maxPayment = Math.min(pool.paymentCap, total + pool.changeCap);
  const payments = [];
  for (let amount = total; amount <= maxPayment; amount++) {
    let remaining = amount;
    const pieces = [];
    for (const piece of [...DENOMINATIONS].reverse()) {
      while (remaining >= piece) {
        pieces.push(piece);
        remaining -= piece;
      }
    }
    if (pieces.every(piece => amount - piece < total)) payments.push({ amount, pieces });
  }
  return payments;
}

function buildOrder(operation, items, source, random) {
  const pool = POOLS[source];
  const total = items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  const payments = customerPayments(total, source);
  // Cap and value are mandatory. Piece count and avoiding exact payment are preferences.
  const preferred = payments.filter(({ amount, pieces }) =>
    amount > total && pieces.length <= pool.preferredPieces);
  const usePreferred = preferred.length > 0 && random() < 0.9;
  let choices = usePreferred ? preferred : payments;
  if (usePreferred && random() < 0.65) {
    const subtractionPreference = choices.filter(({ amount }) => pool.preferCarrying
      ? needsBorrow(amount, total, 1) : !needsBorrow(amount, total, 2));
    if (subtractionPreference.length > 0) choices = subtractionPreference;
  }
  const { amount: payment, pieces: paymentPieces } = choices[Math.floor(random() * choices.length)];
  return { operation, source, items, total, payment, paymentPieces, change: payment - total };
}

export function generateOrders(products, mode, random = Math.random) {
  if (mode !== 'practice' && !Object.hasOwn(POOLS, mode)) throw new Error('An approved order pool is required.');
  // Make all ten independent source draws before generating or assigning items.
  const sources = Array.from({ length: 10 }, () =>
    mode === 'practice' ? (random() < 0.5 ? 'relaxed' : 'difficult') : mode);
  const additionPools = new Map();
  const usedCombinations = new Set();
  const additionOrders = sources.slice(0, 5).map((source, slot) => {
    const pool = POOLS[source];
    const size = pool.additionSizes[slot];
    const key = source + '/' + size;
    if (!additionPools.has(key)) {
      additionPools.set(key, shuffle(additions(products, size, pool.additionCap), random));
    }
    const combination = items => JSON.stringify(items.map(item => item.product.id).sort());
    const candidates = additionPools.get(key);
    const available = items => !usedCombinations.has(combination(items));
    const preferCarry = pool.preferCarrying && random() < 0.65;
    let index = preferCarry ? candidates.findLastIndex(items =>
      items.reduce((sum, item) => sum + item.product.price % 10, 0) >= 10 && available(items)) : -1;
    if (index < 0) index = candidates.findLastIndex(available);
    if (index < 0) throw new Error('Catalog cannot supply five unique addition orders.');
    const [items] = candidates.splice(index, 1);
    usedCombinations.add(combination(items));
    return buildOrder('addition', items, source, random);
  });
  const multiplicationSources = sources.slice(5);
  const slots = multiplicationSources.map((source, index) => ({
    pool: POOLS[source], range: POOLS[source].quantityRanges[index],
  }));
  const multiplication = multiplicationOrders(products, slots, random)
    .map((items, index) => buildOrder('multiplication', items, multiplicationSources[index], random));
  return shuffle([...additionOrders, ...multiplication], random);
}
