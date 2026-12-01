export function createAudioPlayer(paths, makeAudio = path => new Audio(path), clock = {
  now: () => performance.now(),
  setInterval: (callback, delay) => setInterval(callback, delay),
  clearInterval: handle => clearInterval(handle),
}) {
  const clips = Object.fromEntries(Object.entries(paths).map(([name, path]) => [name, makeAudio(path)]));
  const music = clips.background;
  const ending = clips.ending;
  if (music) music.loop = true;
  let settings;
  let unlocked = false;
  let endingActive = false;
  let endingAttempt = 0;
  let introActive = false;
  let fade = null;
  let gain = 1;

  function play(clip) {
    clip?.play()?.catch(() => {});
  }

  function cancelFade() {
    if (fade !== null) clock.clearInterval(fade);
    fade = null;
  }

  function update(next) {
    settings = next;
    if (!settings.musicEnabled) {
      cancelFade();
      gain = 1;
    }
    for (const [key, clip] of Object.entries(clips)) {
      if (key !== 'background' && key !== 'ending') {
        clip.volume = settings.sfxVolume / 100;
        if (!settings.sfxEnabled) clip.pause();
      }
    }
    if (ending) {
      ending.volume = settings.musicVolume / 100;
      if (endingActive && !settings.musicEnabled) {
        ending.pause();
        endingActive = false;
        endingAttempt++;
      }
    }
    if (music) {
      music.volume = gain * settings.musicVolume / 100;
      if (!settings.musicEnabled || endingActive || introActive) music.pause();
      else if (unlocked && music.paused) play(music);
    }
  }

  function unlock() {
    unlocked = true;
    if (settings) update(settings);
  }

  function effect(name) {
    const clip = clips[name];
    if (!clip || !settings?.sfxEnabled || !unlocked) return;
    clip.currentTime = 0;
    play(clip);
  }

  function resumeWithFade() {
    if (!endingActive) return;
    endingActive = false;
    ending.pause();
    if (!settings?.musicEnabled || !music) return;
    cancelFade();
    gain = 0;
    update(settings);
    const start = clock.now();
    fade = clock.setInterval(() => {
      gain = Math.min(1, (clock.now() - start) / 1000);
      music.volume = gain * settings.musicVolume / 100;
      if (gain === 1) cancelFade();
    }, 30);
  }

  ending?.addEventListener('ended', resumeWithFade);
  ending?.addEventListener('error', resumeWithFade);

  function playEnding() {
    clips.success?.pause();
    clips.failure?.pause();
    if (!ending || !settings?.musicEnabled || !unlocked) return;
    cancelFade();
    endingActive = true;
    const attempt = ++endingAttempt;
    update(settings);
    ending.currentTime = 0;
    ending.play()?.catch(() => {
      if (attempt === endingAttempt) resumeWithFade();
    });
  }

  function setIntro(active) {
    introActive = active;
    if (settings) update(settings);
  }

  return { unlock, update, effect, playEnding, setIntro };
}
