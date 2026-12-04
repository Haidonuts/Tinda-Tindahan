async function decode(path, priority, signal) {
  const image = new Image();
  image.fetchPriority = priority === 0 ? 'high' : priority === 2 ? 'low' : 'auto';
  const cancel = () => image.removeAttribute('src');
  signal.addEventListener('abort', cancel, { once: true });
  try {
    image.src = path;
    await image.decode();
    return image;
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}

export function createAssetPreparation({ load = decode, limit = 3, timeout = 8000 } = {}) {
  const entries = new Map();
  const retained = new Map();
  let running = 0;
  let speculative = 0;

  function pump() {
    while (running < limit) {
      const next = [...entries.values()]
        .filter(entry => entry.state === 'queued' && (entry.priority < 2 || speculative === 0))
        .sort((a, b) => a.priority - b.priority)[0];
      if (!next) break;
      running++;
      const isSpeculative = next.priority === 2;
      if (isSpeculative) speculative++;
      const controller = new AbortController();
      next.state = 'loading';
      let timer;
      const boundary = new Promise(resolve => {
        timer = setTimeout(() => {
          controller.abort();
          resolve(null);
        }, timeout);
      });
      const loading = Promise.resolve().then(() => load(next.path, next.priority, controller.signal)).catch(() => null);
      Promise.race([boundary, loading])
        .then(image => {
          clearTimeout(timer);
          if (image) {
            retained.set(next.path, image);
            if (retained.size > 24) {
              const oldest = retained.keys().next().value;
              retained.delete(oldest);
              entries.delete(oldest);
            }
          }
          next.available = Boolean(image);
          next.state = 'settled';
          next.finish();
          running--;
          if (isSpeculative) speculative--;
          pump();
        });
    }
  }

  function request(paths, priority = 1) {
    const requested = [...new Set(paths.filter(Boolean))].map(path => {
      const recent = entries.get(path);
      if (recent) {
        if (recent.state === 'queued') recent.priority = Math.min(priority, recent.priority);
        return recent;
      }
      const entry = { path, priority, state: 'queued' };
      entry.done = new Promise(resolve => { entry.finish = resolve; });
      entries.set(path, entry);
      return entry;
    });
    pump();
    return {
      available: path => requested.some(entry => entry.path === path && entry.available),
      ready: () => requested.every(entry => entry.state === 'settled'),
      done: Promise.all(requested.map(entry => entry.done)),
    };
  }

  return { request };
}
