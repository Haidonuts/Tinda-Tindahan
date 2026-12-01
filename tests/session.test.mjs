import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgressTracker } from '../js/logic/progressMetrics.js';
import { PRODUCTS } from '../js/data/productCatalog.js';
import { generateOrders, DENOMINATIONS } from '../js/logic/orderGenerator.js';
import { createSession, scoredEnding } from '../js/logic/sessionEngine.js';

test('scored ending uses the 349 / 350 boundary', () => {
  assert.equal(scoredEnding(349), 'siesta');
  assert.equal(scoredEnding(350), 'playtime');
});

function game(mode = 'relaxed', change = 0) {
  const orders = Array.from({ length: 10 }, () =>
    ({ operation: 'addition', total: 10, change, payment: 10 + change }));
  return createSession(orders, mode, { now: 0, random: () => 0.5 });
}

function submit(session, value, time) {
  for (const digit of String(value)) session.act('digit', digit, time);
  session.act('enter', null, time);
}

test('exact payment submits zero, scores all three steps and excludes manual accuracy', () => {
  const session = game();
  submit(session, 10, 350);
  assert.equal(session.getSnapshot().task, 'change');
  submit(session, 0, 850);
  const state = session.getSnapshot();
  assert.equal(state.score, 50);
  assert.equal(state.encounters[0].served, true);
  assert.deepEqual(state.encounters[0].questions.map(question => question.kind), ['addition', 'subtraction']);
});

test('wrong valid attempts penalize, pause freezes, timeout preserves partial points', () => {
  const session = game('difficult', 5);
  session.act('enter', null, 350);
  assert.equal(session.getSnapshot().seconds, 60);
  submit(session, 1, 350);
  assert.equal(session.getSnapshot().seconds, 55);
  session.setPaused(true, 350);
  session.tick(100350);
  assert.equal(session.getSnapshot().seconds, 55);
  session.setPaused(false, 100350);
  session.act('clear', null, 100350);
  submit(session, 10, 100350);
  session.tick(155850);
  const state = session.getSnapshot();
  assert.equal(state.score, 10);
  assert.equal(state.encounters[0].served, false);
  assert.equal(state.encounters[0].questions[0].attempts, 2);
  assert.equal(state.encounters[0].questions[0].firstCorrect, false);
  assert.equal(state.encounters[0].questions[1].attempts, 0);
});

test('Practice has no clock or score and accepts alternate change combinations', () => {
  const session = game('practice', 5);
  submit(session, 10, 100000);
  submit(session, 5, 100500);
  for (let index = 0; index < 5; index++) session.act('piece', 1, 101000);
  session.act('piece', 5, 101000);
  session.act('undo', null, 101000);
  assert.deepEqual(session.getSnapshot().pieces, [1, 1, 1, 1, 1]);
  session.act('confirm', null, 101000);
  const state = session.getSnapshot();
  assert.equal(state.seconds, null);
  assert.equal(state.score, 0);
  assert.equal(state.encounters[0].served, true);
});

test('all ten customers resolve before completion, with a score cap at 500', () => {
  const session = game();
  for (let index = 0; index < 10; index++) {
    const start = index * 2850 + 350;
    submit(session, 10, start);
    submit(session, 0, start + 500);
  }
  session.tick(28500);
  assert.equal(session.getSnapshot().phase, 'complete');
  assert.equal(session.getSnapshot().encounters.length, 10);
  assert.equal(session.getSnapshot().score, 500);
});

test('wrong answer followed by timeout records a failed attempt and no points', () => {
  const session = game('difficult');
  submit(session, 1, 350);
  session.tick(55350);
  const { encounters, score } = session.getSnapshot();
  assert.equal(score, 0);
  assert.deepEqual(encounters[0], { served: false, questions: [
    { kind: 'addition', attempts: 1, firstCorrect: false, correct: false, activeMs: 55000 },
  ] });
});

test('sessions keep their creation ID and set a completion timestamp only once', () => {
  const session = game();
  const start = session.getSnapshot();
  assert.notEqual(start.id, game().getSnapshot().id);
  assert.equal(start.completedAt, null);
  session.tick(1_000_000);
  const complete = session.getSnapshot();
  assert.equal(complete.phase, 'complete');
  assert.equal(complete.id, start.id);
  assert.ok(complete.completedAt > 0);
  session.tick(2_000_000);
  assert.equal(session.getSnapshot().completedAt, complete.completedAt);
});

test('all modes preserve temperament distributions with a Patient first customer', () => {
  const expected = {
    relaxed: { patient: 3, normal: 4, impatient: 3 },
    difficult: { patient: 2, normal: 3, impatient: 5 },
    practice: { patient: 3, normal: 4, impatient: 3 },
  };
  for (const [mode, counts] of Object.entries(expected)) {
    for (let seed = 1; seed <= 30; seed++) {
      let state = seed;
      const random = () => {
        state = (1664525 * state + 1013904223) >>> 0;
        return state / 2 ** 32;
      };
      const orders = Array.from({ length: 10 }, () => ({ operation: 'addition', total: 10, change: 0 }));
      const session = createSession(orders, mode, { now: 0, random });
      const seen = { patient: 0, normal: 0, impatient: 0 };
      assert.equal(session.getSnapshot().customer.temperament, 'patient');
      for (let index = 0; index < 10; index++) {
        const start = index * 2850 + 350;
        seen[session.getSnapshot().customer.temperament]++;
        submit(session, 10, start);
        submit(session, 0, start + 500);
        session.tick(start + 2500);
      }
      assert.deepEqual(seen, counts);
    }
  }
});

test('early exits and interruptions cannot add unfinished play to history', () => {
  const writes = [];
  const tracker = createProgressTracker({ save(record) { writes.push(record); return true; } });
  const abandoned = game();
  submit(abandoned, 10, 350);
  abandoned.setPaused(true, 400);
  tracker.finalize(abandoned.getSnapshot());
  assert.equal(writes.length, 0);
  assert.equal(tracker.hasPending(), false);

  const restarted = game();
  assert.notEqual(abandoned.getSnapshot().id, restarted.getSnapshot().id);
  for (let index = 0; index < 10; index++) {
    const start = index * 2850 + 350;
    submit(restarted, 10, start);
    submit(restarted, 0, start + 500);
  }
  const duringTransition = restarted.getSnapshot();
  assert.equal(duringTransition.encounters.length, 10);
  assert.equal(duringTransition.phase, 'between');
  tracker.finalize(duringTransition);
  assert.equal(writes.length, 0);
  assert.equal(tracker.hasPending(), false);

  restarted.tick(28500);
  tracker.finalize(restarted.getSnapshot());
  assert.deepEqual(writes.map(record => record.id), [duringTransition.id]);
});

test('ten generated Practice customers complete without evaluation or history', () => {
  const orders = generateOrders(PRODUCTS, 'practice');
  const session = createSession(orders, 'practice', { now: 0 });
  let time = 350;
  for (const order of orders) {
    submit(session, order.total, time);
    time += 500;
    submit(session, order.change, time);
    if (order.change) {
      time += 500;
      let change = order.change;
      for (const denomination of [...DENOMINATIONS].reverse()) {
        while (change >= denomination) {
          session.act('piece', denomination, time);
          change -= denomination;
        }
      }
      session.act('confirm', null, time);
    }
    time += 2350;
  }
  session.tick(time);
  const state = session.getSnapshot();
  assert.equal(state.phase, 'complete');
  assert.equal(state.score, 0);
  assert.equal(state.seconds, null);
  assert.equal(state.ending, null);
  assert.equal(state.encounters.length, 10);
  assert.ok(state.encounters.every(encounter => encounter.served && encounter.questions.length === 0));
  const tracker = createProgressTracker({ save() { assert.fail('Practice must not be persisted'); } });
  tracker.finalize(state);
  assert.equal(tracker.hasPending(), false);
});
