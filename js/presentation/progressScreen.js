import { accuracy } from '../logic/progressMetrics.js';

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

export function createProgressScreen(root, tracker) {
  const field = name => root.querySelector('[data-progress="' + name + '"]');
  const filter = field('filter');
  const history = field('history');
  const detail = field('detail');
  let recordId = null;

  function percentage(correct, attempted) {
    return attempted ? Math.round(correct * 100 / attempted) + '%' : 'No data yet';
  }

  function pair(counts) {
    return percentage(counts.first, counts.attempted) + ' first attempt · '
      + percentage(counts.eventual, counts.attempted) + ' eventual';
  }

  function render() {
    const progress = tracker.getProgress();
    field('first').textContent = percentage(progress.arithmetic.first, progress.arithmetic.attempted);
    field('eventual').textContent = percentage(progress.arithmetic.eventual, progress.arithmetic.attempted);
    field('games').textContent = String(progress.records.length);
    for (const [kind, counts] of Object.entries(progress.operations)) field(kind).textContent = pair(counts);
    field('relaxed-trend').textContent = progress.relaxedTrend;
    field('difficult-trend').textContent = progress.difficultTrend;
    field('warning').hidden = !progress.unreadable;
    const selected = progress.records.find(record => record.id === recordId);
    detail.hidden = !selected;
    field('overview').hidden = Boolean(selected);
    if (selected) {
      field('detail-score').textContent = 'Score ' + selected.score + ' / 500';
      field('detail-accuracy').textContent = 'Arithmetic: ' + pair(accuracy([selected]))
        + ' · Money selection: ' + pair(accuracy([selected], 'money'));
      field('detail-customers').replaceChildren(...selected.encounters.map((encounter, index) => {
        const row = document.createElement('li');
        row.textContent = 'Customer ' + (index + 1) + (encounter.served ? ' · Served' : ' · Missed')
          + ' · ' + describeCustomerTasks(encounter).join(' · ');
        return row;
      }));
      return;
    }
    const records = progress.records.filter(record => filter.value === 'all' || record.mode === filter.value);
    history.replaceChildren(...records.map(record => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-secondary';
      button.textContent = new Date(record.completedAt).toLocaleString() + ' · '
        + (record.mode === 'relaxed' ? 'Relaxed' : 'Difficult') + ' · ' + record.score + ' / 500';
      button.addEventListener('click', () => { recordId = record.id; render(); });
      row.append(button);
      return row;
    }));
    field('empty').hidden = records.length > 0;
  }

  filter.addEventListener('change', render);
  field('detail-back').addEventListener('click', () => { recordId = null; render(); });
  return { render };
}
