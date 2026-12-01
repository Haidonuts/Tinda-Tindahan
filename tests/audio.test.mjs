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
