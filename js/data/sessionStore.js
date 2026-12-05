const PREFIX = 'tinda_tindahan_session:';
function validQuestion(question) {
  return question
    && Number.isSafeInteger(question.attempts) && question.attempts >= 0
    && typeof question.firstCorrect === 'boolean' && typeof question.correct === 'boolean'
    && Number.isFinite(question.activeMs) && question.activeMs >= 0
    && question.firstCorrect === (question.correct && question.attempts === 1)
    && (!question.correct || question.attempts > 0);
}

function validEncounter(encounter) {
  if (!encounter || typeof encounter.served !== 'boolean' || !Array.isArray(encounter.questions)) return false;
  const { questions, served } = encounter;
  if (questions.length < 1 || questions.length > 3 || !questions.every(validQuestion)) return false;
  const [total, change, money] = questions;
  if (!['addition', 'multiplication'].includes(total.kind)) return false;
  if (change && (change.kind !== 'subtraction' || !total.correct)) return false;
  if (money && (money.kind !== 'money' || !change.correct)) return false;
  // A served encounter with two questions is exact payment. The automatic
  // money step earns points without adding a manual accuracy entry.
  return served ? questions.length >= 2 && questions.at(-1).correct : !questions.at(-1).correct;
}

function validRecord(record, id) {
  if (!record || typeof id !== 'string' || !id || record.id !== id
    || !['relaxed', 'difficult'].includes(record.mode)
    || !Number.isFinite(record.completedAt) || record.completedAt <= 0
    || !Number.isInteger(record.score) || record.score < 0 || record.score > 500
    || !Array.isArray(record.encounters) || record.encounters.length !== 10
    || !record.encounters.every(validEncounter)) return false;

  let additions = 0;
  let baseScore = 0;
  let servedCount = 0;
  for (const encounter of record.encounters) {
    additions += Number(encounter.questions[0].kind === 'addition');
    baseScore += 10 * encounter.questions.filter(question => question.correct).length;
    if (encounter.served) {
      servedCount++;
      baseScore += encounter.questions.length === 2 ? 20 : 10;
    }
  }
  // Older records do not identify customer temperament or store the speed bonus.
  return additions === 5 && record.score >= baseScore && record.score <= baseScore + 10 * servedCount;
}

export function createSessionStore(getStorage = () => window.localStorage) {
  function save(record) {
    if (!validRecord(record, record?.id)) return false;
    try {
      const storage = getStorage();
      const key = PREFIX + record.id;
      const existing = storage.getItem(key);
      const encoded = JSON.stringify(record);
      if (existing === null) storage.setItem(key, encoded);
      return existing === null || existing === encoded;
    } catch {
      return false;
    }
  }

  function load() {
    const records = [];
    let unreadable = false;
    try {
      const storage = getStorage();
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (!key?.startsWith(PREFIX)) continue;
        try {
          const record = JSON.parse(storage.getItem(key));
          if (validRecord(record, key.slice(PREFIX.length))) records.push(record);
          else unreadable = true;
        } catch {
          unreadable = true;
        }
      }
    } catch {
      unreadable = true;
    }
    records.sort((a, b) => b.completedAt - a.completedAt || a.id.localeCompare(b.id));
    return { records, unreadable };
  }
// Manages the game session state throughout gameplay.
  return { save, load };
}
