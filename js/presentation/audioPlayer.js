import { createShortEffects, SHORT_EFFECT_OFFSETS } from './shortEffects.js';

function createMedia(path) {
  const audio = new Audio();
  audio.preload = 'none';
  audio.src = path;
  return audio;
}

export function createAudioPlayer(paths, makeAudio = createMedia, clock = {
  now: () => performance.now(),
  setInterval: (callback, delay) => setInterval(callback, delay),
  clearInterval: handle => clearInterval(handle),
}, shortEffects = makeAudio === createMedia ? createShortEffects(paths) : null) {
  const clips = Object.fromEntries(Object.entries(paths).map(([name, path]) => [name, makeAudio(path)]));
  if (!shortEffects && makeAudio === createMedia) {
    for (const name of Object.keys(SHORT_EFFECT_OFFSETS)) {
      if (clips[name]) clips[name].preload = 'auto';
    }
  }
  const music = clips.background;
  const prepared = new Set();
  if (music) music.loop = true;
  let settings;
  let unlocked = false;
  let foreground = null;
  let holdingStory = false;
  let introActive = false;
  let animatedIntroActive = false;
  let introGain = 1;
  let introRamp = null;
  let fade = null;
  let finishFade;
  let gain = 1;

  function play(clip) {
    clip?.play()?.catch(() => {});
  }

  function cancelFade() {
    if (fade !== null) clock.clearInterval(fade);
    fade = null;
    const done = finishFade;
    finishFade = undefined;
    done?.();
  }

  function applyMusicVolume() {
    if (music && settings) music.volume = gain * introGain * settings.musicVolume / 100;
  }

  function syncMusic() {
    if (!music || !settings) return;
    applyMusicVolume();
    if (!settings.musicEnabled || foreground || holdingStory) music.pause();
    else if (unlocked && music.paused) play(music);
  }

  function update(next) {
    settings = next;
    shortEffects?.setVolume(settings.sfxVolume / 100, settings.sfxEnabled);
    if (!settings.musicEnabled) {
      cancelFade();
      gain = 1;
    }
    for (const [key, clip] of Object.entries(clips)) {
      if (key === 'background') continue;
      clip.volume = (key === 'ending' ? settings.musicVolume : settings.sfxVolume) / 100;
      if (key !== 'ending' && !settings.sfxEnabled && clip !== foreground?.clip) clip.pause();
    }
    if (foreground && !(foreground.name === 'ending' ? settings.musicEnabled : settings.sfxEnabled)) {
      foreground.finish();
    }
    syncMusic();
  }

  function unlock() {
    unlocked = true;
    shortEffects?.resume();
    syncMusic();
  }

  function effect(name) {
    if (!introActive) playEffect(name);
  }

  function playIntroBubble() {
    if (animatedIntroActive) playEffect('click');
  }

  function stopIntroBubble() {
    if (!animatedIntroActive) return;
    shortEffects?.stop('click');
    clips.click?.pause();
  }

  function playEffect(name) {
    const clip = clips[name];
    if (!clip || !settings?.sfxEnabled || !unlocked) return;
    if (shortEffects?.play(name)) {
      if (!clip.paused) clip.pause();
      return;
    }
    clip.currentTime = SHORT_EFFECT_OFFSETS[name] ?? 0;
    play(clip);
  }

  function resumeWithFade(duration, initialGain = 0) {
    cancelFade();
    if (!settings?.musicEnabled || !music || !unlocked) {
      syncMusic();
      return Promise.resolve();
    }
    gain = initialGain;
    syncMusic();
    const start = clock.now();
    return new Promise(resolve => {
      finishFade = resolve;
      fade = clock.setInterval(() => {
        gain = Math.min(1, initialGain + (1 - initialGain) * (clock.now() - start) / duration);
        applyMusicVolume();
        if (gain === 1) cancelFade();
      }, 30);
    });
  }

  function playForeground(name, deferFade = false) {
    const isEnding = name === 'ending';
    const clip = clips[name];
    if (foreground?.name === name) return foreground.done;
    foreground?.finish(false);
    holdingStory = deferFade;
    if (!clip || !unlocked || !(isEnding ? settings?.musicEnabled : settings?.sfxEnabled)) {
      return isEnding && !deferFade ? resumeWithFade(1500) : Promise.resolve();
    }
    cancelFade();
    let resolve;
    const done = new Promise(finish => { resolve = finish; });
    let watchdog;
    function finish(resume = true) {
      if (foreground?.done !== done) return;
      foreground = null;
      clearTimeout(watchdog);
      clip.removeEventListener('ended', onTerminal);
      clip.removeEventListener('error', onTerminal);
      clip.pause();
      resolve(resume && !deferFade ? resumeWithFade(isEnding ? 1500 : 1000) : undefined);
    }
    const onTerminal = () => finish();
    foreground = { name, clip, finish, done };
    syncMusic();
    clip.addEventListener('ended', onTerminal);
    clip.addEventListener('error', onTerminal);
    // A stalled media request may produce neither a rejection nor a terminal event.
    watchdog = setTimeout(onTerminal, 20000);
    watchdog?.unref?.();
    try {
      clip.currentTime = 0;
      clip.play()?.catch(onTerminal);
    } catch {
      onTerminal();
    }
    return done;
  }

  function prepare(name) {
    const clip = clips[name];
    if (!clip || prepared.has(name) || !clip.paused || !settings) return;
    if (!(name === 'ending' ? settings.musicEnabled : settings.sfxEnabled)) return;
    prepared.add(name);
    clip.preload = 'auto';
    clip.load?.();
  }

  function prepareEnding() {
    holdingStory = true;
    cancelFade();
    foreground?.finish(false);
    syncMusic();
  }

  function playEnding({ deferFade = false } = {}) {
    if (foreground?.name === 'ending') return foreground.done;
    prepareEnding();
    clips.success?.pause();
    clips.failure?.pause();
    return playForeground('ending', deferFade);
  }

  function finishEnding() {
    holdingStory = false;
    return resumeWithFade(1500);
  }

  function skipEnding() {
    const initialGain = fade === null ? 0 : gain;
    holdingStory = false;
    foreground?.finish(false);
    return resumeWithFade(500, initialGain);
  }

  function stopEnding() {
    const waiting = holdingStory;
    holdingStory = false;
    if (foreground?.name === 'ending') {
      foreground.finish(false);
      resumeWithFade(1500);
    }
    else if (waiting) resumeWithFade(1500);
  }

  function stopOutcome() {
    if (foreground && foreground.name !== 'ending') foreground.finish();
  }

  function setIntro(active) {
    if (introActive === active) return;
    introActive = active;
    if (active) {
      if (settings) {
        const volume = settings.sfxVolume / 100;
        shortEffects?.setVolume(volume, false);
        shortEffects?.setVolume(volume, settings.sfxEnabled);
      }
      for (const name of Object.keys(SHORT_EFFECT_OFFSETS)) clips[name]?.pause();
    }
  }

  function setAnimatedIntro(active) {
    if (animatedIntroActive === active) return;
    animatedIntroActive = active;
    if (introRamp !== null) clock.clearInterval(introRamp);
    const from = introGain;
    const target = active ? .4 : 1;
    const duration = active ? 150 : 1500;
    const started = clock.now();
    introRamp = clock.setInterval(() => {
      const progress = Math.min(1, (clock.now() - started) / duration);
      introGain = from + (target - from) * progress;
      applyMusicVolume();
      if (progress === 1) {
        clock.clearInterval(introRamp);
        introRamp = null;
      }
    }, 25);
  }

  return {
    unlock, update, effect, playOutcome: playForeground, stopOutcome,
    prepare, prepareEnding, playEnding, finishEnding, skipEnding, stopEnding, setIntro, setAnimatedIntro, playIntroBubble, stopIntroBubble,
  };
}
