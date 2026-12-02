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

function modeTrend(records, mode) {
  const recent = records.filter(record => record.mode === mode).slice(0, 10);
  if (recent.length === 0) return { label: 'No data yet', delta: null };
  if (recent.length < 10) return { label: 'Not enough sessions yet', delta: null };
  const latest = accuracy(recent.slice(0, 5));
  const previous = accuracy(recent.slice(5));
  if (!latest.attempted || !previous.attempted) return { label: 'No data yet', delta: null };
  const difference = 100 * (latest.first * previous.attempted - previous.first * latest.attempted);
  const denominator = latest.attempted * previous.attempted;
  return describeTrend(difference, denominator);
}

function describeTrend(difference, denominator) {
  const boundary = 2 * denominator;
  const label = difference > boundary ? 'Improving' : difference < -boundary ? 'Declining' : 'Stable';
  return { label, delta: difference / denominator, difference, denominator };
}

export function trendDetails(records, mode) {
  const { label, delta } = modeTrend(records, mode);
  return { label, delta };
}

export function dashboardTrend(records, mode) {
  if (mode !== 'all') return trendDetails(records, mode);
  const relaxed = modeTrend(records, 'relaxed');
  const difficult = modeTrend(records, 'difficult');
  if (relaxed.delta === null && difficult.delta === null) return { label: 'Not enough sessions yet', delta: null };
  if (relaxed.delta === null) return { ...trendDetails(records, 'difficult'), basis: 'difficult' };
  if (difficult.delta === null) return { ...trendDetails(records, 'relaxed'), basis: 'relaxed' };

  // Combine the fractions before division to preserve exact threshold comparisons.
  const difference = relaxed.difference * difficult.denominator + difficult.difference * relaxed.denominator;
  const denominator = 2 * relaxed.denominator * difficult.denominator;
  const { label, delta } = describeTrend(difference, denominator);
  return { label, delta };
}

export function trends(records, mode) {
  return trendDetails(records, mode).label;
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
    const relaxed = trendDetails(records, 'relaxed');
    const difficult = trendDetails(records, 'difficult');
    return {
      records, unreadable, pending: pending.size, operations, arithmetic: accuracy(records),
      relaxedTrend: relaxed.label, difficultTrend: difficult.label,
      trendChanges: { relaxed: relaxed.delta, difficult: difficult.delta },
    };
  }

  return { finalize, retry, getProgress, hasPending: () => pending.size > 0 };
}
