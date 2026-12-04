export const SHORT_EFFECT_OFFSETS = Object.freeze({
  click: 0.515,
  correctAnswer: 0.890,
  wrongAnswer: 0.125,
  timeUp: 0.855,
  arrival: 0.405,
});

function createContext() {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  try {
    return Context ? new Context({ latencyHint: 'interactive' }) : null;
  } catch {
    return null;
  }
}

async function readAudio(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Audio unavailable');
  return response.arrayBuffer();
}

export function createShortEffects(paths, { context = createContext(), load = readAudio } = {}) {
  if (!context) return null;
  const gain = context.createGain();
  gain.connect(context.destination);
  const buffers = new Map();
  const playing = new Map();
  let resumeRequested = false;

  function prepare(name) {
    if (!paths[name]) return Promise.resolve();
    return Promise.resolve()
      .then(() => load(paths[name]))
      .then(data => context.decodeAudioData(data))
      .then(buffer => buffers.set(name, buffer))
      .catch(() => {});
  }

  Promise.all([prepare('click'), prepare('arrival')]).then(() =>
    Promise.all(['correctAnswer', 'wrongAnswer', 'timeUp'].map(prepare)));

  function stop(name) {
    const previous = playing.get(name);
    if (!previous) return;
    playing.delete(name);
    previous.stop();
  }

  return {
    stop,
    resume() {
      if (resumeRequested || context.state === 'running' || context.state === 'closed') return;
      resumeRequested = true;
      context.resume().catch(() => {}).finally(() => { resumeRequested = false; });
    },
    setVolume(volume, enabled) {
      gain.gain.value = enabled ? volume : 0;
      if (!enabled) for (const name of playing.keys()) stop(name);
    },
    play(name) {
      const buffer = buffers.get(name);
      if (!buffer || (context.state !== 'running' && !resumeRequested)) return false;
      stop(name);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.onended = () => {
        source.disconnect();
        if (playing.get(name) === source) playing.delete(name);
      };
      playing.set(name, source);
      source.start(0, Math.min(SHORT_EFFECT_OFFSETS[name], Math.max(0, buffer.duration - .001)));
      return true;
    },
  };
}
