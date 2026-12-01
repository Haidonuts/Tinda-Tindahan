import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudioPlayer } from '../js/presentation/audioPlayer.js';

test('audio waits for a gesture and applies independent category settings', () => {
  const clips = new Map();
  const player = createAudioPlayer({ background: 'music', ending: 'ending', click: 'click' }, path => {
    const clip = {
      paused: true, volume: 1, plays: 0,
      play() { this.paused = false; this.plays++; return Promise.resolve(); },
      pause() { this.paused = true; },
      addEventListener() {},
    };
    clips.set(path, clip);
    return clip;
  });
  const settings = { musicEnabled: true, musicVolume: 80, sfxEnabled: true, sfxVolume: 45 };
  player.update(settings);
  player.effect('click');
  assert.equal(clips.get('music').plays, 0);
  assert.equal(clips.get('click').plays, 0);
  player.unlock();
  player.effect('click');
  assert.equal(clips.get('music').volume, 0.8);
  assert.equal(clips.get('click').volume, 0.45);
  assert.equal(clips.get('click').plays, 1);
  player.update({ ...settings, sfxEnabled: false });
  player.effect('click');
  assert.equal(clips.get('click').plays, 1);
  assert.equal(clips.get('music').paused, false);
  player.playEnding();
  assert.equal(clips.get('music').paused, true);
  assert.equal(clips.get('ending').plays, 1);
  player.update({ ...settings, musicEnabled: false });
  assert.equal(clips.get('ending').paused, true);
  player.effect('click');
  assert.equal(clips.get('click').plays, 2);
});

function audioHarness() {
  let time = 0;
  let timer = null;
  const clock = {
    now: () => time,
    setInterval(callback) { timer = callback; return 0; },
    clearInterval() { timer = null; },
  };
  class FakeAudio extends EventTarget {
    paused = true;
    volume = 1;
    plays = 0;

    play() {
      this.plays++;
      if (this.rejectPlay) return Promise.reject(new Error('Playback blocked'));
      this.paused = false;
      return Promise.resolve();
    }

    pause() { this.paused = true; }
  }
  const music = new FakeAudio();
  const ending = new FakeAudio();
  const player = createAudioPlayer({ background: 'music', ending: 'ending' },
    path => path === 'music' ? music : ending, clock);
  const settings = { musicEnabled: true, musicVolume: 80, sfxEnabled: true, sfxVolume: 45 };
  player.update(settings);
  player.unlock();
  return { player, music, ending, settings,
    advance(ms) { time += ms; timer?.(); },
    isFading() { return timer !== null; } };
}

test('registered ending event fades in background and uses current volume throughout the fade', () => {
  const { player, music, ending, settings, advance, isFading } = audioHarness();
  player.playEnding();
  assert.equal(music.paused, true);
  ending.dispatchEvent(new Event('ended'));
  assert.equal(music.paused, false);
  assert.equal(music.volume, 0);
  advance(250);
  assert.equal(music.volume, 0.2);
  player.update({ ...settings, musicVolume: 40 });
  assert.equal(music.volume, 0.1);
  advance(250);
  assert.equal(music.volume, 0.2);
  advance(500);
  assert.equal(music.volume, 0.4);
  assert.equal(isFading(), false);
});

test('disabling music cancels an active fade and ignores a late ending event', () => {
  const { player, music, ending, settings, advance, isFading } = audioHarness();
  player.playEnding();
  ending.dispatchEvent(new Event('ended'));
  advance(300);
  player.update({ ...settings, musicEnabled: false });
  assert.equal(music.paused, true);
  assert.equal(isFading(), false);
  ending.dispatchEvent(new Event('ended'));
  assert.equal(isFading(), false);
  player.update(settings);
  assert.equal(music.paused, false);
  assert.equal(music.volume, 0.8);
  player.playEnding();
  player.update({ ...settings, musicEnabled: false });
  ending.dispatchEvent(new Event('ended'));
  assert.equal(music.paused, true);
  assert.equal(isFading(), false);
});

test('ending media errors and rejected playback recover background audio', async () => {
  const { player, music, ending, advance, isFading } = audioHarness();
  player.playEnding();
  ending.dispatchEvent(new Event('error'));
  assert.equal(ending.paused, true);
  assert.equal(music.paused, false);
  assert.equal(music.volume, 0);
  advance(1000);
  assert.equal(music.volume, 0.8);
  ending.rejectPlay = true;
  player.playEnding();
  await Promise.resolve();
  assert.equal(isFading(), true);
  assert.equal(music.paused, false);
  assert.equal(music.volume, 0);
  advance(1000);
  assert.equal(music.volume, 0.8);
});
