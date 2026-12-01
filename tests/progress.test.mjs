import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionStore } from '../js/data/sessionStore.js';
import { accuracy, createProgressTracker, trends } from '../js/logic/progressMetrics.js';

function record(mode = 'relaxed', firstCorrect = false) {
  return { id: 'session-test', mode, phase: 'complete', score: 100, completedAt: 100,
    encounters: Array.from({ length: 10 }, (_, index) => ({ served: false, questions: [
      { kind: index < 5 ? 'addition' : 'multiplication', attempts: firstCorrect ? 1 : 2,
        firstCorrect, correct: true, activeMs: 50 },
      { kind: 'subtraction', attempts: 0, firstCorrect: false, correct: false, activeMs: 50 },
    ] })),
  };
}

test('pooled accuracy excludes unanswered questions and separates manual money accuracy', () => {
  assert.deepEqual(accuracy([record()]), { attempted: 10, first: 0, eventual: 10 });
  assert.deepEqual(accuracy([record()], 'money'), { attempted: 0, first: 0, eventual: 0 });
});

test('trends compare the latest and previous completed groups in the same mode', () => {
  const records = [...Array.from({ length: 5 }, () => record('relaxed', true)),
    ...Array.from({ length: 5 }, () => record()), record('difficult')];
  assert.equal(trends(records, 'relaxed'), 'Improving');
  assert.equal(trends(records, 'difficult'), 'Not enough sessions yet');
  assert.equal(trends(records.slice(1), 'relaxed'), 'Not enough sessions yet');
});

test('scored records are saved once, Practice is excluded, and corrupt originals are preserved', () => {
  const data = new Map([['tinda_tindahan_session:corrupt', 'broken']]);
  let unavailable = true;
  const store = createSessionStore(() => {
    if (unavailable) throw new Error('Storage unavailable');
    return {
      get length() { return data.size; },
      key: index => [...data.keys()][index],
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    };
  });
  const tracker = createProgressTracker(store);
  tracker.finalize(record('practice'));
  assert.equal(tracker.hasPending(), false);
  tracker.finalize(record());
  assert.equal(tracker.hasPending(), true);
  unavailable = false;
  tracker.retry();
  tracker.retry();
  assert.equal(tracker.hasPending(), false);
  const progress = tracker.getProgress();
  assert.equal(progress.records.length, 1);
  assert.equal(progress.unreadable, true);
  assert.equal(data.get('tinda_tindahan_session:corrupt'), 'broken');
  assert.equal(store.save(progress.records[0]), true);
  assert.equal(data.size, 2);
});

test('duplicate finalization uses one stable record across trackers and retries', () => {
  const data = new Map();
  let writable = false;
  let writes = 0;
  const store = createSessionStore(() => ({
    get length() { return data.size; },
    key: index => [...data.keys()][index],
    getItem: key => data.get(key) ?? null,
    setItem(key, value) {
      if (!writable) throw new Error('Storage unavailable');
      writes++;
      data.set(key, value);
    },
  }));
  const tracker = createProgressTracker(store);
  const first = record();
  const second = { ...record('difficult'), id: 'second-session', completedAt: 200 };
  tracker.finalize({ ...first, phase: 'between' });
  assert.equal(tracker.hasPending(), false);
  tracker.finalize(first);
  tracker.finalize(structuredClone(first));
  tracker.finalize(second);
  assert.equal(tracker.getProgress().pending, 2);
  writable = true;
  tracker.retry();
  tracker.finalize(first);
  createProgressTracker(store).finalize(second);
  assert.equal(tracker.getProgress().pending, 0);
  assert.equal(writes, 2);
  assert.deepEqual(store.load().records.map(saved => saved.id), [second.id, first.id]);
});

test('invalid session semantics are rejected while existing records are preserved', () => {
  const data = new Map();
  const store = createSessionStore(() => ({
    get length() { return data.size; },
    key: index => [...data.keys()][index],
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }));
  const valid = record();
  delete valid.phase;
  assert.ok(store.save(valid));
  const mutations = [
    value => { value.score = 500; value.encounters.forEach(encounter => { encounter.served = true; }); },
    value => { value.score = 101; },
    value => { value.score = 99; },
    value => { value.encounters[0].questions.reverse(); },
    value => { value.encounters[0].questions[0].correct = false; },
    value => { value.encounters[0].questions[0].attempts = 1; },
    value => { value.encounters[0].questions[1].kind = 'money'; },
    value => { value.encounters[0].questions[1].correct = true; },
    value => { value.encounters[0].questions[0].kind = 'multiplication'; },
    value => { value.encounters.pop(); },
  ];
  mutations.forEach((mutate, index) => {
    const invalid = { ...structuredClone(valid), id: 'bad-' + index };
    mutate(invalid);
    assert.equal(store.save(invalid), false);
    data.set('tinda_tindahan_session:' + invalid.id, JSON.stringify(invalid));
  });
  const auditExample = { ...structuredClone(valid), id: 'impossible-500', score: 500 };
  for (const encounter of auditExample.encounters) {
    encounter.served = true;
    encounter.questions.splice(1);
    Object.assign(encounter.questions[0], { attempts: 0, firstCorrect: false, correct: false });
  }
  assert.equal(store.save(auditExample), false);
  assert.deepEqual(store.load(), { records: [valid], unreadable: true });
  assert.equal(data.size, 1 + mutations.length);
});

test('trend changes at exactly plus or minus two percentage points remain stable', () => {
  function group(successes) {
    let remaining = successes;
    return Array.from({ length: 5 }, () => {
      const session = record();
      for (const { questions: [question] } of session.encounters) {
        if (remaining-- > 0) Object.assign(question, { firstCorrect: true, attempts: 1 });
      }
      return session;
    });
  }
  for (const [latest, previous, expected] of [
    [26, 25, 'Stable'], [24, 25, 'Stable'], [27, 25, 'Improving'], [23, 25, 'Declining'],
  ]) {
    assert.equal(trends([...group(latest), ...group(previous)], 'relaxed'), expected);
  }
});

test('Session Details distinguishes unanswered, unreached, and automatic exact payment', async () => {
  const { describeCustomerTasks } = await import('../js/presentation/progressScreen.js');
  const total = { kind: 'addition', correct: true, firstCorrect: true, attempts: 1, activeMs: 500 };
  const change = { kind: 'subtraction', correct: false, firstCorrect: false, attempts: 0, activeMs: 2000 };
  const missed = describeCustomerTasks({ served: false, questions: [total, change] });
  assert.match(missed[1], /Change calculation: unanswered/);
  assert.equal(missed[2], 'Money selection: unreached');

  const encounter = { served: true, questions: [total, { ...change, correct: true, firstCorrect: true, attempts: 1 }] };
  assert.equal(describeCustomerTasks(encounter)[2], 'Money selection: completed automatically (exact payment)');
  assert.deepEqual(accuracy([{ encounters: [encounter] }], 'money'), { attempted: 0, first: 0, eventual: 0 });
});
