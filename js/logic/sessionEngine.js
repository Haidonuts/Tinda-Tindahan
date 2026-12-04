import { DENOMINATIONS, shuffle } from './orderGenerator.js';

export const INITIAL_CUSTOMER_DELAY_MS = 2000;

const PATIENCE = {
  relaxed: { patient: [3, 90], normal: [4, 75], impatient: [3, 60] },
  difficult: { patient: [2, 60], normal: [3, 45], impatient: [5, 30] },
  practice: { patient: [3, 0], normal: [4, 0], impatient: [3, 0] },
};

function hasLongImpatientRun(customers) {
  return customers.some((customer, index) => customer.temperament === 'impatient'
    && customers[index + 1]?.temperament === 'impatient'
    && customers[index + 2]?.temperament === 'impatient');
}

export function scoredEnding(score) {
  return score >= 350 ? 'playtime' : 'siesta';
}

export function createSession(orders, mode, { random = Math.random, now = performance.now() } = {}) {
  if (orders.length !== 10 || !Object.hasOwn(PATIENCE, mode)) {
    throw new Error('A session needs ten orders and a valid mode.');
  }
  const id = crypto.randomUUID();
  const practice = mode === 'practice';
  let completedAt = null;
  const queue = Object.entries(PATIENCE[mode]).flatMap(([temperament, [count, seconds]]) =>
    Array.from({ length: count }, () => ({ temperament, patience: seconds * 1000 })));
  let rest = shuffle(queue.slice(1), random);
  if (hasLongImpatientRun(rest)) {
    // One alternative shuffle keeps the preference bounded and optional.
    const alternative = shuffle(queue.slice(1), random);
    if (!hasLongImpatientRun(alternative)) rest = alternative;
  }
  const customers = [queue[0], ...rest];
  const encounters = [];
  let task = 'total';
  let phase = 'arrival';
  let delay = INITIAL_CUSTOMER_DELAY_MS;
  let deductionMs = 0;
  let lastTime = now;
  let remaining = customers[0].patience;
  let input = '';
  let pieces = [];
  let feedback = '';
  let incorrect = 0;
  let score = 0;
  let paused = false;
  let waitingForArtwork = false;
  let questions = [newQuestion(orders[0].operation)];

  function newQuestion(kind) {
    return { kind, attempts: 0, firstCorrect: false, correct: false, activeMs: 0 };
  }

  function getSnapshot() {
    return {
      id, completedAt, mode, phase, task, feedback, input, pieces: [...pieces], score,
      ending: phase === 'complete' && !practice ? scoredEnding(score) : null,
      index: Math.min(encounters.length, 9),
      order: orders[encounters.length], customer: customers[encounters.length],
      remainingMs: practice ? null : remaining,
      deductionMs,
      reminder: phase === 'active' && incorrect >= 2 ? questions.at(-1).kind : null,
      seconds: practice ? null : Math.ceil(remaining / 1000),
      encounters: encounters.map(encounter => ({
        ...encounter, questions: encounter.questions.map(question => ({ ...question })),
      })),
    };
  }

  function finishCustomer(served) {
    if (served && !practice) {
      score += 10 + Math.min(10, Math.floor(10 * remaining / customers[encounters.length].patience));
    }
    encounters.push({ served, questions: practice ? [] : questions });
    feedback = served ? 'Customer served!' : 'The customer ran out of patience.';
    phase = 'between';
    delay = 2000;
  }

  function tick(time, customerReady = () => true) {
    if (time <= lastTime) return;
    let elapsed = time - lastTime;
    lastTime = time;
    while (!paused && elapsed > 0 && phase !== 'complete') {
      if (phase === 'active') {
        const activeTime = practice ? elapsed : Math.min(elapsed, remaining);
        if (!practice) questions.at(-1).activeMs += activeTime;
        elapsed -= activeTime;
        if (!practice) {
          remaining -= activeTime;
          if (remaining <= 0) finishCustomer(false);
        }
        continue;
      }
      const spent = Math.min(elapsed, delay);
      elapsed -= spent;
      delay -= spent;
      if (delay > 0) continue;
      if (phase === 'between') {
        if (encounters.length === orders.length) {
          phase = 'complete';
          completedAt = Date.now();
          continue;
        }
        remaining = customers[encounters.length].patience;
        task = 'total';
        questions = [];
        phase = 'arrival';
        delay = 350;
        continue;
      }
      if (phase === 'arrival') {
        if (!customerReady(encounters.length)) {
          waitingForArtwork = true;
          return;
        }
        // Charge no elapsed time before a delayed customer becomes playable.
        if (waitingForArtwork || encounters.length === 0) elapsed = 0;
        waitingForArtwork = false;
      }
      if (questions.length === 0 || phase === 'transition') {
        const kind = task === 'total' ? orders[encounters.length].operation
          : task === 'change' ? 'subtraction' : 'money';
        questions.push(newQuestion(kind));
      }
      input = '';
      pieces = [];
      feedback = '';
      incorrect = 0;
      phase = 'active';
    }
  }

  function setPaused(value, time) {
    tick(time);
    paused = value;
  }

  function act(action, value, time) {
    deductionMs = 0;
    tick(time);
    if (phase !== 'active' || paused) return;
    if (task === 'money') {
      if (action === 'piece' && DENOMINATIONS.includes(value)) pieces.push(value);
      if (action === 'undo') pieces.pop();
      if (action === 'reset') pieces = [];
      if (action !== 'confirm' || pieces.length === 0) return;
    } else {
      if (action === 'digit' && typeof value === 'string' && /^[0-9]$/.test(value)) input += value;
      if (action === 'backspace') input = input.slice(0, -1);
      if (action === 'clear') input = '';
      if (action !== 'enter' || input === '' || !Number.isSafeInteger(Number(input))) return;
    }

    const order = orders[encounters.length];
    const answer = task === 'money' ? pieces.reduce((sum, piece) => sum + piece, 0) : Number(input);
    const correct = answer === (task === 'total' ? order.total : order.change);
    const question = questions.at(-1);
    if (!practice) {
      question.attempts++;
      if (question.attempts === 1) question.firstCorrect = correct;
      question.correct = correct;
    }

    if (!correct) {
      incorrect++;
      feedback = 'Try again.';
      if (!practice) {
        deductionMs = Math.min(remaining, mode === 'relaxed' ? 2000 : 5000);
        remaining -= deductionMs;
        if (remaining === 0) {
          finishCustomer(false);
          return;
        }
      }
      return 'wrongAnswer';
    }

    if (!practice) score += 10;
    if (task === 'money' || (task === 'change' && order.change === 0)) {
      if (!practice && task === 'change') score += 10;
      finishCustomer(true);
      return 'correctAnswer';
    }
    task = task === 'total' ? 'change' : 'money';
    input = '';
    feedback = 'Correct!';
    phase = 'transition';
    delay = 500;
    return 'correctAnswer';
  }

  function getCustomerPreview(index) {
    if (!orders[index] || !customers[index]) return null;
    return { order: orders[index], temperament: customers[index].temperament };
  }

  return { getSnapshot, getCustomerPreview, tick, setPaused, act };
}
