/**
 * Presentation Layer — screenManager.js
 * Renders screens, modals, notices, and form values using safe DOM APIs (textContent).
 * Never accesses localStorage or embeds business/navigation rules.
 */

import { createProgressScreen } from './progressScreen.js';
import { createGameplayScreen } from './gameplayScreen.js';
import { SCREEN_ART } from '../data/assetPaths.js';
import { SCREENS, validateProfileData } from '../logic/navigationEngine.js';

export function createScreenManager({ navigationEngine, introPlayer, tracker, startSession, audio, assets }) {
  // Keep programmatic dialog focus from carrying keyboard styling across a pointer action.
  const page = document.documentElement;
  document.addEventListener('pointerdown', () => page.setAttribute('data-pointer-input', ''), true);
  document.addEventListener('keydown', () => page.removeAttribute('data-pointer-input'), true);

  const screenEls = new Map();
  document.querySelectorAll('[data-screen]').forEach((el) => {
    screenEls.set(el.dataset.screen, el);
  });

  // Notice banner elements
  const noticeOverlay = document.getElementById('game-notifications');
  const noticeEl = document.getElementById('global-notice');
  const noticeTextEl = document.getElementById('global-notice-text');
  const retryIntroSaveBtn = document.getElementById('btn-retry-intro-save');
  const dismissNoticeBtn = document.getElementById('btn-dismiss-notice');

  // Modals
  const dialogs = {
    'mode-confirmation': {
      element: document.getElementById('modal-mode-confirmation'),
      cancel: document.getElementById('btn-mode-confirm-back'),
    },
    'main-menu-exit': {
      element: document.getElementById('modal-main-menu-exit'),
      opener: document.getElementById('btn-menu-exit'),
      cancel: document.getElementById('btn-main-exit-cancel'),
    },
    'pause-menu': {
      element: document.getElementById('pause-dialog'),
      opener: document.getElementById('btn-gameplay-pause'),
      cancel: document.getElementById('btn-pause-resume'),
    },
    'profile-edit': {
      element: document.getElementById('profile-edit-dialog'),
      opener: document.getElementById('btn-open-profile-edit'),
      cancel: document.getElementById('btn-edit-profile-cancel'),
      initial: document.getElementById('edit-username'),
    },
    settings: {
      element: document.getElementById('settings-dialog'),
      opener: document.getElementById('btn-menu-settings'),
      cancel: document.getElementById('btn-settings-back'),
      initial: document.getElementById('setting-bgm-toggle-status'),
    },
    'gameplay-exit': {
      element: document.getElementById('modal-gameplay-exit'),
      opener: document.getElementById('btn-pause-exit-game'),
      cancel: document.getElementById('btn-gameplay-exit-cancel'),
    },
  };
  let currentDialog = null;
  for (const { element, cancel } of Object.values(dialogs)) {
    element.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel.click();
      }
      if (event.key !== 'Tab') return;
      const controls = [...element.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
        .filter(control => !control.closest('[hidden]') && (control.type !== 'radio' || control.checked));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    });
  }

  // Forms & dynamic labels
  const registerForm = document.getElementById('form-profile-register');
  const registerErrorEl = document.getElementById('register-error');

  const editForm = document.getElementById('form-profile-edit');
  const editErrorEl = document.getElementById('edit-error');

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
  const introToggle = document.getElementById('setting-intro-toggle');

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
    assets,
    onComplete: state => {
      tracker.finalize(state);
      showPending();
    },
    onMenu: () => render(navigationEngine.confirmGameplayExit()),
    onProgress: () => render(navigationEngine.openMyProgress()),
  });
  const tutorialPages = [...document.querySelectorAll('[data-tutorial-page]')];
  const tutorialPrevious = document.getElementById('tutorial-previous');
  const tutorialNext = document.getElementById('tutorial-next');
  const tutorialPageNumber = document.getElementById('tutorial-page-number');
  let tutorialIndex = 0;
  function showTutorialPage(index) {
    tutorialIndex = Math.max(0, Math.min(index, tutorialPages.length - 1));
    tutorialPages.forEach((page, position) => { page.hidden = position !== tutorialIndex; });
    tutorialPageNumber.textContent = (tutorialIndex + 1) + ' / ' + tutorialPages.length;
    tutorialPrevious.disabled = tutorialIndex === 0;
    tutorialNext.disabled = tutorialIndex === tutorialPages.length - 1;
    if (tutorialPages[tutorialIndex + 1]) assets?.request(imagePaths(tutorialPages[tutorialIndex + 1]), 2);
  }

  function imagePaths(element) {
    return [...element.querySelectorAll('img[src]')].map(image => image.getAttribute('src'));
  }

  function prepareNextScreen(screen, hasProfile) {
    if (!assets) return;
    if (screen === SCREENS.WELCOME) {
      const next = hasProfile ? SCREENS.MAIN_MENU : SCREENS.PROFILE_REGISTER;
      assets.request([hasProfile ? SCREEN_ART.menu : SCREEN_ART.registration, ...imagePaths(screenEls.get(next))]);
      assets.request(imagePaths(tutorialPages[0]), 2);
    } else if (screen === SCREENS.MAIN_MENU) {
      assets.request([SCREEN_ART.modes, ...imagePaths(screenEls.get(SCREENS.MODE_SELECTION))]);
    } else if (screen === SCREENS.MODE_SELECTION || screen === SCREENS.MODE_CONFIRMATION) {
      assets.request([SCREEN_ART.gameplay, './assets/ui/empty_stars.png'], 0);
    }
  }

  const modalBackdrops = {
    [SCREENS.PAUSE_MENU]: SCREENS.GAMEPLAY,
    [SCREENS.PROFILE_EDIT]: SCREENS.MY_PROGRESS,
    [SCREENS.SETTINGS]: SCREENS.MAIN_MENU,
  };
  let lastScreen = null;
  let noticeKey = '';
  let noticeTimeout;

  function render(snapshot) {
    // 1. Toggle screen visibility
    const confirmingMode = snapshot.currentScreen === SCREENS.MODE_CONFIRMATION;
    const visibleScreen = confirmingMode ? SCREENS.MODE_SELECTION
      : modalBackdrops[snapshot.currentScreen] ?? snapshot.currentScreen;
    screenEls.forEach((el, screenId) => {
      if (Object.hasOwn(modalBackdrops, screenId)) return;
      el.hidden = screenId !== visibleScreen;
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
    const previousScreen = lastScreen;
    const screenChanged = previousScreen !== snapshot.currentScreen;
    lastScreen = snapshot.currentScreen;
    if (screenChanged) prepareNextScreen(lastScreen, Boolean(snapshot.profile));
    if (lastScreen === SCREENS.MY_PROGRESS) {
      if (screenChanged && previousScreen !== SCREENS.PROFILE_EDIT) progress.reset();
      progress.render();
    }
    if (screenChanged && lastScreen === SCREENS.HOW_TO_PLAY) showTutorialPage(0);

    // 3. Modals
    const dialogName = confirmingMode ? 'mode-confirmation' : snapshot.modal
      ?? (Object.hasOwn(modalBackdrops, snapshot.currentScreen) ? snapshot.currentScreen : null);
    const nextDialog = dialogs[dialogName] ?? null;
    if (confirmingMode) nextDialog.opener = document.getElementById(snapshot.selectedMode.id + '-play');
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
        let focusTarget = currentDialog.initial ?? currentDialog.cancel;
        if (currentDialog === dialogs['pause-menu']) {
          if (previousDialog === dialogs['gameplay-exit']) focusTarget = previousDialog.opener;
          if (previousScreen === SCREENS.HOW_TO_PLAY) focusTarget = document.getElementById('btn-pause-how-to-play');
        }
        focusTarget.focus();
      } else if (!previousDialog.opener.closest('[hidden]')) {
        previousDialog.opener.focus();
      } else {
        const heading = screenEls.get(snapshot.currentScreen)?.querySelector('h1, h2');
        if (heading) {
          heading.tabIndex = -1;
          heading.focus();
        }
      }
    } else if (screenChanged && screenEls.get(visibleScreen)?.classList.contains('scene')) {
      const heading = screenEls.get(visibleScreen).querySelector('h1, h2');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus();
      }
    }

    const noticeParent = currentDialog?.element.firstElementChild ?? screenEls.get(visibleScreen);
    if (noticeParent && noticeOverlay.parentElement !== noticeParent) noticeParent.append(noticeOverlay);
    const notice = snapshot.notice;
    const nextNoticeKey = notice ? JSON.stringify(notice) : '';
    if (nextNoticeKey !== noticeKey) {
      clearTimeout(noticeTimeout);
      noticeKey = nextNoticeKey;
      const actionable = Boolean(notice && (notice.canRetryIntroSave || ['warning', 'error'].includes(notice.type)));
      noticeEl.hidden = !notice;
      noticeTextEl.textContent = notice?.message ?? '';
      noticeEl.dataset.type = notice?.type ?? 'info';
      noticeEl.classList.toggle('notice-transient', Boolean(notice && !actionable));
      retryIntroSaveBtn.hidden = !notice?.canRetryIntroSave;
      dismissNoticeBtn.hidden = !actionable;
      if (notice && !actionable) {
        noticeTimeout = setTimeout(() => {
          navigationEngine.clearNotice();
          noticeKey = '';
          noticeEl.hidden = true;
        }, 3200);
      }
    }

    // Mode confirmation and gameplay labels
    if (snapshot.selectedMode) {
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
      if (bgmVolumeInput) {
        bgmVolumeInput.disabled = !snapshot.settings.musicEnabled;
        bgmVolumeInput.value = String(snapshot.settings.musicVolume);
        bgmVolumeInput.style.setProperty('--volume', bgmVolumeInput.value + '%');
      }
      if (bgmVolumeValue) bgmVolumeValue.textContent = `${snapshot.settings.musicVolume}%`;
      if (sfxVolumeInput) {
        sfxVolumeInput.disabled = !snapshot.settings.sfxEnabled;
        sfxVolumeInput.value = String(snapshot.settings.sfxVolume);
        sfxVolumeInput.style.setProperty('--volume', sfxVolumeInput.value + '%');
      }
      if (sfxVolumeValue) sfxVolumeValue.textContent = `${snapshot.settings.sfxVolume}%`;
      for (const [control, enabled] of [[bgmToggleStatus, snapshot.settings.musicEnabled],
        [sfxToggleStatus, snapshot.settings.sfxEnabled],
        [introToggle, snapshot.settings.introPlayback === 'every-game']]) {
        control.textContent = enabled ? 'ON' : 'OFF';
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
  bindClick('btn-welcome-start', () => render(navigationEngine.continueFromWelcome()));
  bindClick('btn-register-back', () => render(navigationEngine.openWelcome()));
  bindClick('btn-welcome-how-to-play', () => render(navigationEngine.openHowToPlay()));

  function bindProfileForm(form, warnings, save) {
    let submitted = false;
    const values = () => ({
      username: form.elements.namedItem('username').value,
      age: form.elements.namedItem('age').value,
      gradeLevel: Number(form.querySelector('[name=gradeLevel]:checked')?.value),
    });
    function showWarnings(errors = []) {
      if (errors.length === warnings.children.length
        && errors.every((message, index) => warnings.children[index].textContent === message)) return;
      warnings.replaceChildren(...errors.map(message => {
        const line = document.createElement('p');
        line.textContent = message;
        return line;
      }));
    }
    form.addEventListener('input', () => {
      if (submitted) showWarnings(validateProfileData(values()).errors);
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const result = save(values());
      submitted = Boolean(result.errors?.length);
      showWarnings(result.errors);
      render(result.state);
    });
    return () => {
      submitted = false;
      showWarnings();
    };
  }

  const resetRegistrationWarnings = bindProfileForm(registerForm, registerErrorEl, navigationEngine.registerProfile);
  const resetEditWarnings = bindProfileForm(editForm, editErrorEl, navigationEngine.saveProfileEdit);
  bindClick('btn-register-back', resetRegistrationWarnings);

  // Main Menu
  bindClick('btn-menu-play', () => render(navigationEngine.openModeSelection()));
  bindClick('btn-menu-how-to-play', () => render(navigationEngine.openHowToPlay()));
  const progressButton = document.getElementById('btn-menu-my-progress');
  for (const event of ['pointerenter', 'focusin', 'pointerdown']) {
    progressButton.addEventListener(event, () => assets?.request([SCREEN_ART.progress], 1));
  }
  bindClick('btn-menu-my-progress', () => render(navigationEngine.openMyProgress()));
  bindClick('btn-menu-settings', () => render(navigationEngine.openSettings()));
  bindClick('btn-menu-exit', () => render(navigationEngine.requestMainMenuExit()));

  // Main Menu exit confirmation
  bindClick('btn-main-exit-cancel', () => render(navigationEngine.cancelMainMenuExit()));
  bindClick('btn-main-exit-confirm', () => render(navigationEngine.confirmMainMenuExit()));
  bindClick('btn-thanks-play-again', () => render(navigationEngine.playAgainFromThanks()));

  // Mode Selection & Confirmation
  document.querySelectorAll('[data-select-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      render(navigationEngine.selectMode(btn.dataset.selectMode));
    });
  });
  bindClick('btn-mode-selection-back', () => render(navigationEngine.goToMainMenu()));
  bindClick('btn-mode-confirm-back', () => render(navigationEngine.backFromModeConfirmation()));
  bindClick('btn-mode-confirm-start', () => render(navigationEngine.startGameplayShell()));

  // Gameplay and Pause Menu controls
  bindClick('btn-gameplay-pause', () => render(navigationEngine.pauseGame()));
  bindClick('btn-pause-resume', () => render(navigationEngine.resumeGame()));
  bindClick('btn-pause-how-to-play', () => render(navigationEngine.openHowToPlay()));
  bindClick('btn-pause-exit-game', () => render(navigationEngine.requestGameplayExit()));
  bindClick('btn-gameplay-exit-cancel', () => render(navigationEngine.cancelGameplayExit()));
  bindClick('btn-gameplay-exit-confirm', () => render(navigationEngine.confirmGameplayExit()));

  // How to Play (returns to origin)
  bindClick('btn-how-to-play-back', () => render(navigationEngine.closeHowToPlay()));
  bindClick('tutorial-previous', () => {
    showTutorialPage(tutorialIndex - 1);
    if (tutorialPrevious.disabled) tutorialNext.focus();
  });
  bindClick('tutorial-next', () => {
    showTutorialPage(tutorialIndex + 1);
    if (tutorialNext.disabled) tutorialPrevious.focus();
  });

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
    resetEditWarnings();
    render(snap);
  });

  bindClick('btn-edit-profile-cancel', () => render(navigationEngine.cancelProfileEdit()));

  // Settings
  bindClick('setting-bgm-toggle-status', () =>
    render(navigationEngine.updateSettings({ musicEnabled: !navigationEngine.getSnapshot().settings.musicEnabled })));
  bindClick('setting-sfx-toggle-status', () =>
    render(navigationEngine.updateSettings({ sfxEnabled: !navigationEngine.getSnapshot().settings.sfxEnabled })));
  bindClick('btn-settings-back', () => render(navigationEngine.goToMainMenu()));
  bindClick('setting-intro-toggle', () => {
    const { introPlayback } = navigationEngine.getSnapshot().settings;
    render(navigationEngine.updateSettings({ introPlayback: introPlayback === 'every-game' ? 'first-game' : 'every-game' }));
  });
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
