import test from 'node:test';
import assert from 'node:assert/strict';

import { createStorageManager, validateProfileData } from '../js/data/storageManager.js';
import { createNavigationEngine, SCREENS } from '../js/logic/navigationEngine.js';

test('profile age rejects coercible nonnumeric types before conversion', () => {
  const profile = { username: 'Juan', age: 10, gradeLevel: 'Grade 4' };
  for (const age of [true, [10], null, {}, 10n, Symbol('age'), '', ' ']) {
    assert.equal(validateProfileData({ ...profile, age }).valid, false);
  }
  for (const age of [10, '10']) {
    assert.equal(validateProfileData({ ...profile, age }).normalized.age, 10);
  }
  assert.equal(validateProfileData({ ...profile, username: ['Juan'] }).valid, false);
  assert.equal(validateProfileData({ ...profile, gradeLevel: [4] }).valid, false);
});

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  let throwOnSet = false;

  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (throwOnSet) {
        throw new Error('QuotaExceededError: Simulated storage failure');
      }
      store.set(key, String(value));
    },
    setThrowOnSet(val) {
      throwOnSet = val;
    },
    rawDump() {
      return Object.fromEntries(store.entries());
    },
  };
}

test('First-time flow plays the intro only after confirming a mode', () => {
  const storage = createMockStorage();
  const sm = createStorageManager(storage);
  const nav = createNavigationEngine(sm);

  let snap = nav.init();
  assert.equal(snap.currentScreen, SCREENS.WELCOME);

  snap = nav.goToProfileRegister();
  assert.equal(snap.currentScreen, SCREENS.PROFILE_REGISTER);

  const reg = nav.registerProfile({ username: 'Juan', age: '9', gradeLevel: 'Grade 4' });
  assert.equal(reg.ok, true);
  assert.equal(reg.state.currentScreen, SCREENS.MAIN_MENU);
  assert.equal(reg.state.profile.introductionViewed, false);
  assert.equal(nav.completeIntroduction().profile.introductionViewed, false);

  assert.equal(nav.openModeSelection().currentScreen, SCREENS.MODE_SELECTION);
  assert.equal(nav.selectMode('relaxed').currentScreen, SCREENS.MODE_CONFIRMATION);
  assert.equal(nav.backFromModeConfirmation().currentScreen, SCREENS.MODE_SELECTION);
  assert.equal(nav.startGameplayShell().currentScreen, SCREENS.MODE_SELECTION);
  assert.equal(sm.loadProfile().profile.introductionViewed, false);

  assert.equal(nav.selectMode('difficult').currentScreen, SCREENS.MODE_CONFIRMATION);
  assert.equal(nav.startGameplayShell().currentScreen, SCREENS.INTRO_VIDEO);
  assert.equal(sm.loadProfile().profile.introductionViewed, false);

  snap = nav.completeIntroduction();
  assert.equal(snap.currentScreen, SCREENS.GAMEPLAY);
  assert.equal(snap.selectedMode.id, 'difficult');
  assert.equal(snap.profile.introductionViewed, true);
  assert.equal(snap.pendingIntroSave, false);

  // Verify persisted
  const reloaded = sm.loadProfile();
  assert.equal(reloaded.status, 'ok');
  assert.equal(reloaded.profile.introductionViewed, true);
});

test('Intro interruption before Skip/completion replays intro on next visit without recreating profile', () => {
  const storage = createMockStorage();
  const sm = createStorageManager(storage);
  const nav1 = createNavigationEngine(sm);

  nav1.init();
  nav1.goToProfileRegister();
  nav1.registerProfile({ username: 'Maria', age: '10', gradeLevel: 'Grade 5' });
  nav1.openModeSelection();
  nav1.selectMode('relaxed');
  assert.equal(nav1.startGameplayShell().currentScreen, SCREENS.INTRO_VIDEO);
  // Simulate refresh/close before Skip or natural end

  const nav2 = createNavigationEngine(sm);
  const snap2 = nav2.init();
  assert.equal(snap2.currentScreen, SCREENS.MAIN_MENU);
  assert.equal(snap2.profile.username, 'Maria');
  assert.equal(snap2.profile.introductionViewed, false);
  nav2.openModeSelection();
  nav2.selectMode('practice');
  assert.equal(nav2.startGameplayShell().currentScreen, SCREENS.INTRO_VIDEO);
  const completed = nav2.completeIntroduction();
  assert.equal(completed.currentScreen, SCREENS.GAMEPLAY);
  assert.equal(completed.selectedMode.id, 'practice');
});

test('Intro save failure allows Gameplay, retains pending flag, and supports retry', () => {
  const storage = createMockStorage();
  const sm = createStorageManager(storage);
  const nav = createNavigationEngine(sm);

  nav.init();
  nav.goToProfileRegister();
  nav.registerProfile({ username: 'Pedro', age: '8', gradeLevel: 'Grade 3' });

  nav.openModeSelection();
  nav.selectMode('relaxed');
  assert.equal(nav.startGameplayShell().currentScreen, SCREENS.INTRO_VIDEO);

  storage.setThrowOnSet(true);
  let snap = nav.completeIntroduction();
  assert.equal(snap.currentScreen, SCREENS.GAMEPLAY);
  assert.equal(snap.pendingIntroSave, true);
  assert.equal(snap.notice.canRetryIntroSave, true);

  assert.equal(sm.loadProfile().profile.introductionViewed, false);
  nav.pauseGame();
  nav.requestGameplayExit();
  nav.confirmGameplayExit();
  nav.openModeSelection();
  nav.selectMode('difficult');
  assert.equal(nav.startGameplayShell().currentScreen, SCREENS.GAMEPLAY);

  // Storage recovers, retry succeeds
  storage.setThrowOnSet(false);
  snap = nav.retryIntroSave();
  assert.equal(snap.pendingIntroSave, false);
  assert.equal(sm.loadProfile().profile.introductionViewed, true);
});

test('Returning player with introductionViewed=true opens Main Menu directly', () => {
  const storage = createMockStorage({
    tinda_tindahan_profile: JSON.stringify({
      username: 'Ana',
      age: 11,
      gradeLevel: 'Grade 6',
      introductionViewed: true,
    }),
  });
  const nav = createNavigationEngine(createStorageManager(storage));
  const snap = nav.init();
  assert.equal(snap.currentScreen, SCREENS.MAIN_MENU);
  assert.equal(snap.profile.username, 'Ana');
});

test('Corrupt localStorage profile does not crash and preserves raw corrupt data', () => {
  const corruptRaw = '{not-valid-json';
  const storage = createMockStorage({
    tinda_tindahan_profile: corruptRaw,
  });
  const nav = createNavigationEngine(createStorageManager(storage));
  const snap = nav.init();
  assert.equal(snap.currentScreen, SCREENS.WELCOME);
  assert.equal(snap.notice.type, 'warning');
  assert.equal(storage.getItem('tinda_tindahan_profile'), corruptRaw);
});

test('Main Menu Exit (R-2-B): Confirm -> Thanks for Playing -> Play Again preserves profile', () => {
  const storage = createMockStorage({
    tinda_tindahan_profile: JSON.stringify({
      username: 'Lito',
      age: 9,
      gradeLevel: 'Grade 4',
      introductionViewed: true,
    }),
  });
  const nav = createNavigationEngine(createStorageManager(storage));
  nav.init();

  let snap = nav.requestMainMenuExit();
  assert.equal(snap.modal, 'main-menu-exit');

  snap = nav.cancelMainMenuExit();
  assert.equal(snap.modal, null);
  assert.equal(snap.currentScreen, SCREENS.MAIN_MENU);

  nav.requestMainMenuExit();
  snap = nav.confirmMainMenuExit();
  assert.equal(snap.currentScreen, SCREENS.THANKS_FOR_PLAYING);
  assert.equal(snap.profile.username, 'Lito');

  snap = nav.playAgainFromThanks();
  assert.equal(snap.currentScreen, SCREENS.MAIN_MENU);
});

test('Mode selection, Pause Menu, How to Play origin return, and Gameplay Exit', () => {
  const storage = createMockStorage({
    tinda_tindahan_profile: JSON.stringify({
      username: 'Lito',
      age: 9,
      gradeLevel: 'Grade 4',
      introductionViewed: true,
    }),
  });
  const nav = createNavigationEngine(createStorageManager(storage));
  nav.init();

  // How to Play from Main Menu -> returns to Main Menu
  assert.equal(nav.openHowToPlay().currentScreen, SCREENS.HOW_TO_PLAY);
  assert.equal(nav.closeHowToPlay().currentScreen, SCREENS.MAIN_MENU);

  // Mode Selection -> Confirmation -> Gameplay -> Pause -> How to Play -> Pause -> Exit Game
  assert.equal(nav.openModeSelection().currentScreen, SCREENS.MODE_SELECTION);
  let snap = nav.selectMode('difficult');
  assert.equal(snap.currentScreen, SCREENS.MODE_CONFIRMATION);
  assert.equal(snap.selectedMode.name, 'Difficult Mode');

  assert.equal(nav.startGameplayShell().currentScreen, SCREENS.GAMEPLAY);
  assert.equal(nav.pauseGame().currentScreen, SCREENS.PAUSE_MENU);
  assert.equal(nav.openHowToPlay().currentScreen, SCREENS.HOW_TO_PLAY);
  assert.equal(nav.closeHowToPlay().currentScreen, SCREENS.PAUSE_MENU);

  snap = nav.requestGameplayExit();
  assert.equal(snap.modal, 'gameplay-exit');
  snap = nav.confirmGameplayExit();
  assert.equal(snap.currentScreen, SCREENS.MAIN_MENU);
});

test('Profile Edit preserves introductionViewed and approved audio defaults', () => {
  const storage = createMockStorage({
    tinda_tindahan_profile: JSON.stringify({
      username: 'Rosa',
      age: 10,
      gradeLevel: 'Grade 5',
      introductionViewed: true,
    }),
  });
  const nav = createNavigationEngine(createStorageManager(storage));
  let snap = nav.init();

  // Audio defaults: 100% volumes (B-4), On toggles (approved update)
  assert.equal(snap.settings.musicVolume, 100);
  assert.equal(snap.settings.sfxVolume, 100);
  assert.equal(snap.settings.musicEnabled, true);
  assert.equal(snap.settings.sfxEnabled, true);

  nav.openMyProgress();
  nav.openProfileEdit();
  const editRes = nav.saveProfileEdit({ username: 'Rosa M.', age: '11', gradeLevel: 'Grade 6' });
  assert.equal(editRes.ok, true);
  assert.equal(editRes.state.currentScreen, SCREENS.MY_PROGRESS);
  assert.equal(editRes.state.profile.username, 'Rosa M.');
  assert.equal(editRes.state.profile.introductionViewed, true);
});

test('approved profile boundaries, bilingual filtering and compatible legacy grades', () => {
  const base = { username: '  José P. #2  ', age: '1', gradeLevel: 'Grade 4' };
  assert.deepEqual(validateProfileData(base).normalized,
    { username: 'José P. #2', age: 1, gradeLevel: 4, introductionViewed: false });
  assert.ok(validateProfileData({ ...base, age: 100, gradeLevel: 6 }).valid);
  for (const age of [0, 101, -1, 1.5, '1.5', '1e1']) {
    assert.equal(validateProfileData({ ...base, age }).valid, false);
  }
  for (const gradeLevel of [0, 7, 2.5, '', 'Grade 7', undefined]) {
    assert.equal(validateProfileData({ ...base, gradeLevel }).valid, false);
  }
  for (const username of ['F U C K', 'sh!t', 'G4G0', 'p u t @ n g i n a', ' ', 'x'.repeat(31)]) {
    assert.equal(validateProfileData({ ...base, username }).valid, false, username);
  }
  for (const username of ['Dickson', 'Cassidy', 'Bobbovan', 'x'.repeat(30)]) {
    assert.ok(validateProfileData({ ...base, username }).valid, username);
  }
});

test('audio categories persist independently and toggling off retains volume', () => {
  const backend = createMockStorage();
  const nav = createNavigationEngine(createStorageManager(backend));
  nav.init();
  nav.updateSettings({ musicVolume: 37, sfxVolume: 49 });
  nav.updateSettings({ musicEnabled: false });
  const reloaded = createNavigationEngine(createStorageManager(backend)).init();
  assert.deepEqual(reloaded.settings, { musicEnabled: false, musicVolume: 37, sfxEnabled: true, sfxVolume: 49 });
});

test('username filtering detects numeric decorations and invisible-only names without rejecting legitimate names', () => {
  const profile = { age: 10, gradeLevel: 4 };
  for (const username of ['fuck123', '123FUCK', '42g4g0123', 'gago123', 'D0ucheb4g9', 'tarantado123',
    '123buwisit', '\u200b\u200d\u2060', '\u0000\t\u00a0', '\u115f\u034f\ufe0f']) {
    assert.equal(validateProfileData({ ...profile, username }).valid, false, JSON.stringify(username));
  }
  for (const username of ['Dickson', 'Cassidy', '123Dickson', 'Cassidy123', 'José #2', '🌟']) {
    assert.equal(validateProfileData({ ...profile, username }).valid, true, username);
  }
});
