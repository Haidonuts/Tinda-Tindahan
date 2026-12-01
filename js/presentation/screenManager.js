/**
 * Presentation Layer — screenManager.js
 * Renders screens, modals, notices, and form values using safe DOM APIs (textContent).
 * Never accesses localStorage or embeds business/navigation rules.
 */

import { createProgressScreen } from './progressScreen.js';
import { createGameplayScreen } from './gameplayScreen.js';
import { SCREENS } from '../logic/navigationEngine.js';

export function createScreenManager({ navigationEngine, introPlayer, tracker, startSession, audio }) {
  const screenEls = new Map();
  document.querySelectorAll('[data-screen]').forEach((el) => {
    screenEls.set(el.dataset.screen, el);
  });

  // Notice banner elements
  const noticeEl = document.getElementById('global-notice');
  const noticeTextEl = document.getElementById('global-notice-text');
  const retryIntroSaveBtn = document.getElementById('btn-retry-intro-save');
  const dismissNoticeBtn = document.getElementById('btn-dismiss-notice');

  // Modals
  const exitDialogs = {
    'main-menu-exit': {
      element: document.getElementById('modal-main-menu-exit'),
      opener: document.getElementById('btn-menu-exit'),
      cancel: document.getElementById('btn-main-exit-cancel'),
    },
    'gameplay-exit': {
      element: document.getElementById('modal-gameplay-exit'),
      opener: document.getElementById('btn-pause-exit-game'),
      cancel: document.getElementById('btn-gameplay-exit-cancel'),
    },
  };
  let currentDialog = null;
  for (const { element, cancel } of Object.values(exitDialogs)) {
    element.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel.click();
      }
      if (event.key !== 'Tab') return;
      const controls = element.querySelectorAll('button:not(:disabled)');
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    });
  }

  // Thanks for Playing advisory
  const closeTabAdvisoryEl = document.getElementById('thanks-close-advisory');

  // Forms & dynamic labels
  const registerForm = document.getElementById('form-profile-register');
  const registerErrorEl = document.getElementById('register-error');

  const editForm = document.getElementById('form-profile-edit');
  const editErrorEl = document.getElementById('edit-error');

  const modeNameEl = document.getElementById('confirm-mode-name');
  const modeDescEl = document.getElementById('confirm-mode-description');
  const gameplayModeLabelEl = document.getElementById('gameplay-mode-label');

  // My Progress profile fields
  const progressUsernameEl = document.getElementById('progress-username');
  const progressAgeEl = document.getElementById('progress-age');
  const progressGradeEl = document.getElementById('progress-grade');

  // Settings controls
  const bgmVolumeInput = document.getElementById('setting-bgm-volume');
  const bgmVolumeValue = document.getElementById('setting-bgm-volume-value');
  const sfxVolumeInput = document.getElementById('setting-sfx-volume');
  const sfxVolumeValue = document.getElementById('setting-sfx-volume-value');
  const bgmToggleStatus = document.getElementById('setting-bgm-toggle-status');
  const sfxToggleStatus = document.getElementById('setting-sfx-toggle-status');

  const progress = createProgressScreen(screenEls.get(SCREENS.MY_PROGRESS), tracker);
  const retrySession = document.getElementById('retry-session-save');
  const pendingSession = document.getElementById('pending-session-save');
  function showPending() {
    pendingSession.hidden = !tracker.hasPending();
  }
  retrySession.addEventListener('click', () => {
    tracker.retry();
    showPending();
    if (lastScreen === SCREENS.MY_PROGRESS) progress.render();
  });
  const gameplay = createGameplayScreen(screenEls.get(SCREENS.GAMEPLAY), {
    startSession,
    audio,
    onComplete: state => {
      tracker.finalize(state);
      showPending();
    },
    onMenu: () => render(navigationEngine.confirmGameplayExit()),
    onProgress: () => render(navigationEngine.openMyProgress()),
  });
  let lastScreen = null;

  function render(snapshot) {
    // 1. Toggle screen visibility
    screenEls.forEach((el, screenId) => {
      el.hidden = screenId !== snapshot.currentScreen;
    });

    audio.setIntro(snapshot.currentScreen === SCREENS.INTRO_VIDEO);

    // 2. Manage intro video lifecycle on screen transitions
    if (snapshot.currentScreen === SCREENS.INTRO_VIDEO && lastScreen !== SCREENS.INTRO_VIDEO) {
      introPlayer.start();
    } else if (snapshot.currentScreen !== SCREENS.INTRO_VIDEO && lastScreen === SCREENS.INTRO_VIDEO) {
      introPlayer.stop();
    }
    if (lastScreen !== snapshot.currentScreen) {
      gameplay.sync(snapshot.currentScreen, snapshot.selectedMode?.id);
    }
    lastScreen = snapshot.currentScreen;
    if (lastScreen === SCREENS.MY_PROGRESS) progress.render();

    // 3. Modals
    const nextDialog = exitDialogs[snapshot.modal] ?? null;
    if (nextDialog !== currentDialog) {
      const previousDialog = currentDialog;
      if (previousDialog) previousDialog.element.hidden = true;
      currentDialog = nextDialog;
      const shell = (currentDialog ?? previousDialog).element.parentElement;
      for (const child of shell.children) {
        child.inert = Boolean(currentDialog && child !== currentDialog.element);
      }
      if (currentDialog) {
        currentDialog.element.hidden = false;
        currentDialog.cancel.focus();
      } else if (!previousDialog.opener.closest('[hidden]')) {
        previousDialog.opener.focus();
      } else {
        const heading = screenEls.get(snapshot.currentScreen)?.querySelector('h1, h2');
        if (heading) {
          heading.tabIndex = -1;
          heading.focus();
        }
      }
    }

    // 4. Notice banner
    if (noticeEl && noticeTextEl) {
      if (snapshot.notice && snapshot.notice.message) {
        noticeEl.hidden = false;
        noticeEl.dataset.type = snapshot.notice.type || 'info';
        noticeTextEl.textContent = snapshot.notice.message;
        if (retryIntroSaveBtn) {
          retryIntroSaveBtn.hidden = !snapshot.notice.canRetryIntroSave;
        }
      } else {
        noticeEl.hidden = true;
        noticeTextEl.textContent = '';
        if (retryIntroSaveBtn) retryIntroSaveBtn.hidden = true;
      }
    }

    // 5. Mode Confirmation & Gameplay Placeholder labels
    if (snapshot.selectedMode) {
      if (modeNameEl) modeNameEl.textContent = snapshot.selectedMode.name;
      if (modeDescEl) modeDescEl.textContent = snapshot.selectedMode.description;
      if (gameplayModeLabelEl) gameplayModeLabelEl.textContent = snapshot.selectedMode.name;
    }

    // 6. My Progress profile display (safe textContent only)
    if (snapshot.profile) {
      if (progressUsernameEl) progressUsernameEl.textContent = snapshot.profile.username;
      if (progressAgeEl) progressAgeEl.textContent = String(snapshot.profile.age);
      if (progressGradeEl) progressGradeEl.textContent = snapshot.profile.gradeLevel;
    }

    // 7. Settings display
    if (snapshot.settings) {
      audio.update(snapshot.settings);
      if (bgmVolumeInput) bgmVolumeInput.value = String(snapshot.settings.musicVolume);
      if (bgmVolumeValue) bgmVolumeValue.textContent = `${snapshot.settings.musicVolume}%`;
      if (sfxVolumeInput) sfxVolumeInput.value = String(snapshot.settings.sfxVolume);
      if (sfxVolumeValue) sfxVolumeValue.textContent = `${snapshot.settings.sfxVolume}%`;
      for (const [control, enabled] of [[bgmToggleStatus, snapshot.settings.musicEnabled],
        [sfxToggleStatus, snapshot.settings.sfxEnabled]]) {
        control.textContent = enabled ? 'On' : 'Off';
        control.setAttribute('aria-pressed', String(enabled));
      }
    }
  }

  function bindClick(id, handler) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('click', handler);
    }
  }

  // Welcome
  bindClick('btn-welcome-start', () => render(navigationEngine.goToProfileRegister()));
  bindClick('btn-welcome-how-to-play', () => render(navigationEngine.openHowToPlay()));

  // Profile Registration
  if (registerForm) {
    registerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (registerErrorEl) registerErrorEl.textContent = '';
      const username = document.getElementById('reg-username')?.value ?? '';
      const age = document.getElementById('reg-age')?.value ?? '';
      const gradeLevel = Number(registerForm.querySelector('[name=gradeLevel]:checked')?.value);
      const res = navigationEngine.registerProfile({ username, age, gradeLevel });
      if (!res.ok && registerErrorEl) {
        registerErrorEl.textContent = res.errors.join(' ');
      }
      render(res.state);
    });
  }

  // Main Menu
  bindClick('btn-menu-play', () => render(navigationEngine.openModeSelection()));
  bindClick('btn-menu-how-to-play', () => render(navigationEngine.openHowToPlay()));
  bindClick('btn-menu-my-progress', () => render(navigationEngine.openMyProgress()));
  bindClick('btn-menu-settings', () => render(navigationEngine.openSettings()));
  bindClick('btn-menu-exit', () => render(navigationEngine.requestMainMenuExit()));

  // Main Menu Exit Modal (R-2-B)
  bindClick('btn-main-exit-cancel', () => render(navigationEngine.cancelMainMenuExit()));
  bindClick('btn-main-exit-confirm', () => {
    if (closeTabAdvisoryEl) closeTabAdvisoryEl.hidden = true;
    render(navigationEngine.confirmMainMenuExit());
  });

  // Thanks for Playing (R-2-B)
  bindClick('btn-thanks-play-again', () => render(navigationEngine.playAgainFromThanks()));
  bindClick('btn-thanks-close-tab', () => {
    if (closeTabAdvisoryEl) {
      closeTabAdvisoryEl.hidden = false;
    }
  });

  // Mode Selection & Confirmation
  document.querySelectorAll('[data-select-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      render(navigationEngine.selectMode(btn.dataset.selectMode));
    });
  });
  bindClick('btn-mode-selection-back', () => render(navigationEngine.goToMainMenu()));
  bindClick('btn-mode-confirm-back', () => render(navigationEngine.backFromModeConfirmation()));
  bindClick('btn-mode-confirm-start', () => render(navigationEngine.startGameplayShell()));

  // Gameplay Shell & Pause Menu (separate from Main Menu Exit)
  bindClick('btn-gameplay-pause', () => render(navigationEngine.pauseGame()));
  bindClick('btn-pause-resume', () => render(navigationEngine.resumeGame()));
  bindClick('btn-pause-how-to-play', () => render(navigationEngine.openHowToPlay()));
  bindClick('btn-pause-exit-game', () => render(navigationEngine.requestGameplayExit()));
  bindClick('btn-gameplay-exit-cancel', () => render(navigationEngine.cancelGameplayExit()));
  bindClick('btn-gameplay-exit-confirm', () => render(navigationEngine.confirmGameplayExit()));

  // How to Play (returns to origin)
  bindClick('btn-how-to-play-back', () => render(navigationEngine.closeHowToPlay()));

  // My Progress & Profile Edit
  bindClick('btn-my-progress-back', () => render(navigationEngine.goToMainMenu()));
  bindClick('btn-open-profile-edit', () => {
    const snap = navigationEngine.openProfileEdit();
    if (snap.profile) {
      const u = document.getElementById('edit-username');
      const a = document.getElementById('edit-age');
      if (u) u.value = snap.profile.username;
      if (a) a.value = String(snap.profile.age);
      for (const option of editForm.querySelectorAll('[name=gradeLevel]')) {
        option.checked = Number(option.value) === snap.profile.gradeLevel;
      }
    }
    if (editErrorEl) editErrorEl.textContent = '';
    render(snap);
  });

  if (editForm) {
    editForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (editErrorEl) editErrorEl.textContent = '';
      const username = document.getElementById('edit-username')?.value ?? '';
      const age = document.getElementById('edit-age')?.value ?? '';
      const gradeLevel = Number(editForm.querySelector('[name=gradeLevel]:checked')?.value);
      const res = navigationEngine.saveProfileEdit({ username, age, gradeLevel });
      if (!res.ok && editErrorEl) {
        editErrorEl.textContent = (res.errors || []).join(' ');
      }
      render(res.state);
    });
  }
  bindClick('btn-edit-profile-cancel', () => render(navigationEngine.cancelProfileEdit()));

  // Settings
  bindClick('setting-bgm-toggle-status', () =>
    render(navigationEngine.updateSettings({ musicEnabled: !navigationEngine.getSnapshot().settings.musicEnabled })));
  bindClick('setting-sfx-toggle-status', () =>
    render(navigationEngine.updateSettings({ sfxEnabled: !navigationEngine.getSnapshot().settings.sfxEnabled })));
  bindClick('btn-settings-back', () => render(navigationEngine.goToMainMenu()));
  if (bgmVolumeInput) {
    bgmVolumeInput.addEventListener('input', (e) => {
      render(navigationEngine.updateSettings({ musicVolume: Number(e.target.value) }));
    });
  }
  if (sfxVolumeInput) {
    sfxVolumeInput.addEventListener('input', (e) => {
      render(navigationEngine.updateSettings({ sfxVolume: Number(e.target.value) }));
    });
  }

  // Notice actions
  bindClick('btn-retry-intro-save', () => render(navigationEngine.retryIntroSave()));
  bindClick('btn-dismiss-notice', () => {
    navigationEngine.clearNotice();
    render(navigationEngine.getSnapshot());
  });

  return {
    render,
  };
}
