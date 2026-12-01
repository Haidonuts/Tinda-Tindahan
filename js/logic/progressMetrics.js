const KINDS = ['addition', 'multiplication', 'subtraction', 'money'];

export function accuracy(records, kind = 'arithmetic') {
  const counts = { attempted: 0, first: 0, eventual: 0 };
  for (const record of records) {
    for (const { questions } of record.encounters) {
      for (const question of questions) {
        if (!question.attempts || (kind === 'arithmetic' ? question.kind === 'money' : question.kind !== kind)) continue;
        counts.attempted++;
        counts.first += Number(question.firstCorrect);
        counts.eventual += Number(question.correct);
      }
    }
  }
  return counts;
}

export function trends(records, mode) {
  const recent = records.filter(record => record.mode === mode).slice(0, 10);
  if (recent.length === 0) return 'No data yet';
  if (recent.length < 10) return 'Not enough sessions yet';
  const latest = accuracy(recent.slice(0, 5));
  const previous = accuracy(recent.slice(5));
  if (!latest.attempted || !previous.attempted) return 'No data yet';
  const difference = 100 * (latest.first * previous.attempted - previous.first * latest.attempted);
  const boundary = 2 * latest.attempted * previous.attempted;
  return difference > boundary ? 'Improving' : difference < -boundary ? 'Declining' : 'Stable';
}

export function createProgressTracker(store) {
  const pending = new Map();

  function finalize({ id, mode, phase, score, encounters, completedAt }) {
    if (phase !== 'complete' || !['relaxed', 'difficult'].includes(mode)
      || typeof id !== 'string' || !id || !Number.isFinite(completedAt)
      || completedAt <= 0 || encounters.length !== 10 || pending.has(id)) return;
    const record = { id, mode, score, encounters, completedAt };
    if (!store.save(record)) pending.set(id, record);
  }

  function retry() {
    for (const [id, record] of pending) {
      if (store.save(record)) pending.delete(id);
    }
  }

  function getProgress() {
    const { records, unreadable } = store.load();
    const operations = Object.fromEntries(KINDS.map(kind => [kind, accuracy(records, kind)]));
    return {
      records, unreadable, pending: pending.size, operations, arithmetic: accuracy(records),
      relaxedTrend: trends(records, 'relaxed'), difficultTrend: trends(records, 'difficult'),
    };
  }

  return { finalize, retry, getProgress, hasPending: () => pending.size > 0 };
}
