import { accuracy, dashboardTrend } from '../logic/progressMetrics.js';
import { createStarRow } from './starRow.js';

const TREND_ICONS = { Improving: '↑', Declining: '↓', Stable: '→' };
const TREND_MESSAGES = { Improving: 'Getting Better!', Declining: 'Keep Practicing!', Stable: 'Staying Steady!' };

const SKILLS = ['subtraction', 'addition', 'multiplication'];
const MODES = { relaxed: 'Relaxed Mode', difficult: 'Difficult Mode' };
const percentage = (counts, kind) => counts.attempted ? Math.round(counts[kind] * 100 / counts.attempted) : null;

export function describeCustomerTasks({ served, questions }) {
  const labels = ['Purchase total', 'Change calculation', 'Money selection'];
  return labels.map((label, index) => {
    const question = questions[index];
    if (!question) {
      const automatic = index === 2 && served && questions.length === 2;
      return label + ': ' + (automatic ? 'completed automatically (exact payment)' : 'unreached');
    }
    const result = question.correct ? 'correct' : question.attempts ? 'incorrect' : 'unanswered';
    const operation = index === 0 ? ' (' + question.kind + ')' : '';
    return label + operation + ': ' + result + ', ' + question.attempts
      + ' attempt(s), ' + (question.activeMs / 1000).toFixed(1) + 's';
  });
}

export function progressSelection(progress, record, mode = 'all') {
  if (!record && mode === 'all') return { arithmetic: progress.arithmetic, operations: progress.operations };
  const records = record ? [record] : progress.records.filter(entry => entry.mode === mode);
  return {
    arithmetic: accuracy(records),
    operations: Object.fromEntries(SKILLS.map(kind => [kind, accuracy(records, kind)])),
  };
}

export function createProgressScreen(root, tracker) {
  const field = name => root.querySelector('[data-progress="' + name + '"]');
  const filter = field('filter');
  const trigger = filter.querySelector('[aria-haspopup]');
  const list = filter.querySelector('[role="listbox"]');
  const options = [...list.querySelectorAll('[role="option"]')];
  let mode = 'all';
  const history = field('history');
  let recordId = null;
  let rows = [];

  function drawStatistics(progress, selected) {
    const { arithmetic, operations } = progressSelection(progress, selected?.record, mode);
    const title = { all: 'Overall Accuracy', relaxed: 'Relaxed Accuracy', difficult: 'Difficult Accuracy' };
    field('accuracy-title').textContent = selected ? 'Session Accuracy' : title[mode];
    field('games-label').textContent = selected ? 'Session' : 'Games Played:';
    field('games').textContent = String(selected ? selected.number : rows.length);
    for (const kind of ['first', 'eventual']) {
      const value = percentage(arithmetic, kind);
      field(kind).textContent = value === null ? '—' : value + '%';
      field(kind + '-ring').style.setProperty('--percentage', (value ?? 0) + '%');
    }
    for (const kind of SKILLS) {
      const value = percentage(operations[kind], 'eventual');
      const first = percentage(operations[kind], 'first');
      const meter = field(kind + '-meter');
      meter.hidden = false;
      meter.value = value ?? 0;
      meter.parentElement.style.setProperty('--skill-fill', meter.value + '%');
      meter.setAttribute('aria-hidden', String(value === null));
      field(kind).textContent = value === null ? '—' : value + '%';
      field(kind).title = first === null ? 'No data yet' : first + '% first-attempt · ' + value + '% eventual completion';
    }
    field('trends').hidden = Boolean(selected);
    if (selected) return;
    const { label, basis } = dashboardTrend(progress.records, mode);
    const arrow = field('trend-arrow');
    arrow.textContent = TREND_ICONS[label] ?? '';
    arrow.dataset.direction = label.toLowerCase();
    field('trend-message').textContent = TREND_MESSAGES[label] ?? 'Play More Games!';
    field('trend-note').textContent = basis ? 'Based on ' + MODES[basis] : '';
  }

  function render() {
    const progress = tracker.getProgress();
    const records = progress.records.map((record, index) => ({ record, number: progress.records.length - index }));
    const filtered = records.filter(({ record }) => mode === 'all' || record.mode === mode);
    if (!filtered.some(({ record }) => record.id === recordId)) recordId = null;
    const refreshSelection = () => {
      for (const { button, entry } of rows) button.setAttribute('aria-pressed', String(entry.record.id === recordId));
      drawStatistics(progress, filtered.find(({ record }) => record.id === recordId));
    };
    rows = filtered.map(entry => {
      const { record, number } = entry;
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      const trophy = document.createElement('img');
      trophy.src = './assets/ui/icon_trophy.png';
      trophy.alt = '';
      const identifier = document.createElement('span');
      identifier.textContent = 'Session ' + number + ' · ' + MODES[record.mode];
      const stars = document.createElement('span');
      stars.className = 'game-stars progress-row-stars';
      stars.setAttribute('role', 'img');
      createStarRow(stars)(record.encounters);
      const score = document.createElement('span');
      score.textContent = record.score + '/500';
      const identity = document.createElement('span');
      identity.className = 'progress-session-identity';
      identity.append(trophy, identifier);
      button.append(identity, stars, score);
      button.addEventListener('click', () => {
        recordId = recordId === record.id ? null : record.id;
        refreshSelection();
      });
      row.append(button);
      return { row, button, entry };
    });
    history.replaceChildren(...rows.map(({ row }) => row));
    history.hidden = rows.length === 0;
    field('empty').hidden = records.length !== 0;
    field('empty-filter').hidden = records.length === 0 || rows.length !== 0;
    field('warning').hidden = !progress.unreadable;
    refreshSelection();
  }

  function setMode(option) {
    mode = option.dataset.mode;
    field('filter-label').textContent = option.textContent;
    for (const item of options) item.setAttribute('aria-selected', String(item === option));
  }

  function open(index) {
    list.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    options[index].focus();
  }

  function close(restoreFocus = false) {
    list.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus();
  }

  function reset() {
    close();
    setMode(options[0]);
    recordId = null;
  }

  function selectedIndex() {
    return options.findIndex(option => option.dataset.mode === mode);
  }

  trigger.addEventListener('click', () => {
    if (list.hidden) open(selectedIndex());
    else close(true);
  });

  trigger.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    open(selectedIndex());
  });

  for (const option of options) {
    option.addEventListener('click', () => {
      if (mode !== option.dataset.mode) {
        setMode(option);
        recordId = null;
        render();
      }
      close(true);
    });
  }

  list.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      // Restore the normal tab sequence before the browser moves focus.
      close(true);
      return;
    }
    const index = options.indexOf(event.target);
    const next = { ArrowDown: (index + 1) % options.length,
      ArrowUp: (index - 1 + options.length) % options.length, Home: 0, End: options.length - 1 }[event.key];
    if (next === undefined && event.key !== 'Escape') return;
    event.preventDefault();
    if (event.key === 'Escape') {
      event.stopPropagation();
      close(true);
    } else {
      options[next].focus();
    }
  });

  filter.addEventListener('focusout', event => {
    if (!list.hidden && !filter.contains(event.relatedTarget)) close();
  });
  document.addEventListener('pointerdown', event => {
    if (!list.hidden && !filter.contains(event.target)) close();
  });
  return { render, reset };
}
