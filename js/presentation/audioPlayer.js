export function createAudioPlayer(paths, makeAudio = path => new Audio(path)) {
  const clips = Object.fromEntries(Object.entries(paths).map(([name, path]) => [name, makeAudio(path)]));
  const music = clips.background;
  const ending = clips.ending;
  if (music) music.loop = true;
  let settings;
  let unlocked = false;
  let endingActive = false;
  let introActive = false;
  let fade = null;
  let gain = 1;

  function play(clip) {
    clip?.play()?.catch(() => {});
  }

  function update(next) {
    settings = next;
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
    endingActive = false;
    if (!settings?.musicEnabled || !music) return;
    clearInterval(fade);
    gain = 0;
    update(settings);
    const start = performance.now();
    fade = setInterval(() => {
      gain = Math.min(1, (performance.now() - start) / 1000);
      music.volume = gain * settings.musicVolume / 100;
      if (gain === 1) clearInterval(fade);
    }, 30);
  }

  ending?.addEventListener('ended', resumeWithFade);
  ending?.addEventListener('error', () => { if (endingActive) resumeWithFade(); });

  function playEnding() {
    if (!ending || !settings?.musicEnabled || !unlocked) return;
    endingActive = true;
    update(settings);
    ending.currentTime = 0;
    ending.play()?.catch(resumeWithFade);
  }

  function setIntro(active) {
    introActive = active;
    if (settings) update(settings);
  }

  return { unlock, update, effect, playEnding, setIntro };
}
