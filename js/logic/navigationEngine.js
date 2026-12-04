/**
 * Logic Layer — navigationEngine.js
 * Owns navigation routes, profile/intro state transitions,
 * mode confirmation metadata, and Main Menu vs Gameplay exit flows.
 * Never directly accesses DOM or localStorage.
 */

export { validateProfileData } from '../data/storageManager.js';

export const SCREENS = Object.freeze({
  WELCOME: 'welcome',
  PROFILE_REGISTER: 'profile-register',
  INTRO_VIDEO: 'intro-video',
  MAIN_MENU: 'main-menu',
  THANKS_FOR_PLAYING: 'thanks-for-playing',
  MODE_SELECTION: 'mode-selection',
  MODE_CONFIRMATION: 'mode-confirmation',
  GAMEPLAY: 'gameplay',
  PAUSE_MENU: 'pause-menu',
  MY_PROGRESS: 'my-progress',
  PROFILE_EDIT: 'profile-edit',
  SETTINGS: 'settings',
  HOW_TO_PLAY: 'how-to-play',
});

export const MODES = Object.freeze({
  relaxed: Object.freeze({
    id: 'relaxed',
    name: 'Relaxed Mode',
    description:
      'Gentle pace with longer customer patience timers (90s / 75s / 60s), -2s penalty on wrong answers, and smaller totals up to ₱100.',
  }),
  difficult: Object.freeze({
    id: 'difficult',
    name: 'Difficult Mode',
    description:
      'Fast-paced challenge with shorter patience timers (60s / 45s / 30s), -5s penalty on wrong answers, and larger totals up to ₱200.',
  }),
  practice: Object.freeze({
    id: 'practice',
    name: 'Practice Mode',
    description:
      'Untimed, scoreless practice with no patience penalties. Ideal for learning at your own pace. Practice sessions are not saved to Session History.',
  }),
});

export function createNavigationEngine(storageManager) {
  const state = {
    currentScreen: SCREENS.WELCOME,
    profile: null,
    settings: null,
    selectedMode: null,
    howToPlayOrigin: null,
    pendingIntroSave: false,
    modal: null, // 'main-menu-exit' | 'gameplay-exit' | null
    notice: null, // { type: 'error' | 'warning' | 'info', message: string, canRetryIntroSave?: boolean }
  };

  function getSnapshot() {
    return {
      currentScreen: state.currentScreen,
      profile: state.profile ? { ...state.profile } : null,
      settings: state.settings ? { ...state.settings } : null,
      selectedMode: state.selectedMode ? { ...state.selectedMode } : null,
      howToPlayOrigin: state.howToPlayOrigin,
      pendingIntroSave: state.pendingIntroSave,
      modal: state.modal,
      notice: state.notice ? { ...state.notice } : null,
    };
  }

  function clearNotice() {
    state.notice = null;
  }

  function init({ showWelcome = false } = {}) {
    const settingsResult = storageManager.loadSettings();
    state.settings = settingsResult.settings;

    const profileResult = storageManager.loadProfile();
    if (profileResult.status === 'ok' && profileResult.profile) {
      state.profile = profileResult.profile;
      state.currentScreen = showWelcome ? SCREENS.WELCOME : SCREENS.MAIN_MENU;
      state.notice = null;
    } else if (profileResult.status === 'missing') {
      state.profile = null;
      state.currentScreen = SCREENS.WELCOME;
      state.notice = null;
    } else {
      // Corrupt or unavailable storage: do not crash, do not delete corrupt data
      state.profile = null;
      state.currentScreen = SCREENS.WELCOME;
      state.notice = {
        type: 'warning',
        message: profileResult.error || 'Could not load saved profile.',
      };
    }

    return getSnapshot();
  }

  function openWelcome() {
    state.currentScreen = SCREENS.WELCOME;
    return getSnapshot();
  }

  function continueFromWelcome() {
    return state.profile ? goToMainMenu() : goToProfileRegister();
  }

  function goToProfileRegister() {
    state.notice = null;
    state.currentScreen = SCREENS.PROFILE_REGISTER;
    return getSnapshot();
  }

  function registerProfile({ username, age, gradeLevel }) {
    const candidate = {
      username,
      age,
      gradeLevel,
      introductionViewed: false,
    };
    const result = storageManager.saveProfile(candidate);
    if (!result.ok) {
      state.notice = result.errors?.length ? null : {
        type: 'error',
        message: result.error || 'Could not save your profile.',
      };
      return { ok: false, errors: result.errors, state: getSnapshot() };
    }

    state.profile = result.profile;
    state.pendingIntroSave = false;
    state.notice = null;
    state.currentScreen = SCREENS.MAIN_MENU;
    return { ok: true, errors: [], state: getSnapshot() };
  }

  /**
   * Called when the intro finishes naturally or the player skips it.
   * Never called merely because autoplay was blocked.
   * Proceeds directly to Gameplay in the previously selected mode.
   */
  function completeIntroduction() {
    if (state.currentScreen !== SCREENS.INTRO_VIDEO || !state.profile || !state.selectedMode) {
      return getSnapshot();
    }

    if (state.profile.introductionViewed && !state.pendingIntroSave) {
      state.currentScreen = SCREENS.GAMEPLAY;
      return getSnapshot();
    }

    const updated = {
      ...state.profile,
      introductionViewed: true,
    };
    state.profile = updated;

    const saveResult = storageManager.saveProfile(updated, { introductionOnly: true });
    if (saveResult.ok) {
      state.profile = saveResult.profile;
      state.pendingIntroSave = false;
      state.notice = null;
    } else {
      // Non-blocking: allow Gameplay immediately, retain pending flag, offer retry
      state.pendingIntroSave = true;
      state.notice = {
        type: 'warning',
        message: 'Could not save introduction status to browser storage. You can still play and retry saving.',
        canRetryIntroSave: true,
      };
    }

    state.currentScreen = SCREENS.GAMEPLAY;
    return getSnapshot();
  }

  function retryIntroSave() {
    if (!state.profile || !state.pendingIntroSave) {
      return getSnapshot();
    }
    const saveResult = storageManager.saveProfile({
      ...state.profile,
      introductionViewed: true,
    }, { introductionOnly: true });
    if (saveResult.ok) {
      state.profile = saveResult.profile;
      state.pendingIntroSave = false;
      state.notice = {
        type: 'info',
        message: 'Introduction status saved.',
      };
    } else {
      state.notice = {
        type: 'warning',
        message: saveResult.error || 'Retry failed. Storage is still unavailable.',
        canRetryIntroSave: true,
      };
    }
    return getSnapshot();
  }

  function goToMainMenu() {
    state.modal = null;
    state.currentScreen = SCREENS.MAIN_MENU;
    return getSnapshot();
  }

  // --- How to Play (returns to exact origin: Welcome, Main Menu, or Pause Menu) ---
  function openHowToPlay() {
    state.howToPlayOrigin = state.currentScreen;
    state.currentScreen = SCREENS.HOW_TO_PLAY;
    return getSnapshot();
  }

  function closeHowToPlay() {
    const origin = state.howToPlayOrigin || SCREENS.MAIN_MENU;
    state.howToPlayOrigin = null;
    state.currentScreen = origin;
    return getSnapshot();
  }

  // --- Play / Mode Selection / Mode Confirmation ---
  function openModeSelection() {
    state.currentScreen = SCREENS.MODE_SELECTION;
    return getSnapshot();
  }

  function selectMode(modeId) {
    const mode = MODES[modeId];
    if (!mode) {
      return getSnapshot();
    }
    state.selectedMode = mode;
    state.currentScreen = SCREENS.MODE_CONFIRMATION;
    return getSnapshot();
  }

  function backFromModeConfirmation() {
    state.currentScreen = SCREENS.MODE_SELECTION;
    return getSnapshot();
  }

  function startGameplayShell() {
    if (state.currentScreen !== SCREENS.MODE_CONFIRMATION || !state.profile || !state.selectedMode) {
      return getSnapshot();
    }
    state.modal = null;
    const needsIntro = state.settings?.introPlayback === 'every-game'
      || (!state.profile.introductionViewed && !state.pendingIntroSave);
    state.currentScreen = needsIntro ? SCREENS.INTRO_VIDEO : SCREENS.GAMEPLAY;
    return getSnapshot();
  }

  // --- In-Game Pause Menu & Gameplay Exit (separate from Main Menu Exit) ---
  function pauseGame() {
    if (state.currentScreen !== SCREENS.GAMEPLAY) return getSnapshot();
    state.modal = null;
    state.currentScreen = SCREENS.PAUSE_MENU;
    return getSnapshot();
  }

  function resumeGame() {
    if (state.currentScreen !== SCREENS.PAUSE_MENU) return getSnapshot();
    state.modal = null;
    state.currentScreen = SCREENS.GAMEPLAY;
    return getSnapshot();
  }

  function requestGameplayExit() {
    if (state.currentScreen !== SCREENS.PAUSE_MENU) return getSnapshot();
    state.modal = 'gameplay-exit';
    return getSnapshot();
  }

  function cancelGameplayExit() {
    state.modal = null;
    return getSnapshot();
  }

  function confirmGameplayExit() {
    state.modal = null;
    state.selectedMode = null;
    state.currentScreen = SCREENS.MAIN_MENU;
    return getSnapshot();
  }

  // Main Menu exit leads to Thanks for Playing and the close-tab advisory.
  function requestMainMenuExit() {
    if (state.currentScreen !== SCREENS.MAIN_MENU) return getSnapshot();
    state.modal = 'main-menu-exit';
    return getSnapshot();
  }

  function cancelMainMenuExit() {
    state.modal = null;
    return getSnapshot();
  }

  function confirmMainMenuExit() {
    state.modal = null;
    state.currentScreen = SCREENS.THANKS_FOR_PLAYING;
    return getSnapshot();
  }

  function playAgainFromThanks() {
    state.modal = null;
    state.currentScreen = SCREENS.WELCOME;
    return getSnapshot();
  }

  // --- My Progress & Profile Edit (Profile Edit ONLY from My Progress) ---
  function openMyProgress() {
    state.currentScreen = SCREENS.MY_PROGRESS;
    return getSnapshot();
  }

  function openProfileEdit() {
    if (state.currentScreen !== SCREENS.MY_PROGRESS || !state.profile) {
      return getSnapshot();
    }
    state.notice = null;
    state.currentScreen = SCREENS.PROFILE_EDIT;
    return getSnapshot();
  }

  function saveProfileEdit({ username, age, gradeLevel }) {
    if (!state.profile) return { ok: false, state: getSnapshot() };
    const updated = {
      username,
      age,
      gradeLevel,
      // Preserve introductionViewed status on profile edit
      introductionViewed: state.profile.introductionViewed,
    };
    const result = storageManager.saveProfile(updated);
    if (!result.ok) {
      state.notice = result.errors?.length ? null : {
        type: 'error',
        message: result.error || 'Could not save profile changes.',
      };
      return { ok: false, errors: result.errors, state: getSnapshot() };
    }
    state.profile = result.profile;
    state.notice = {
      type: 'success',
      message: 'Profile updated successfully!',
    };
    state.currentScreen = SCREENS.MY_PROGRESS;
    return { ok: true, errors: [], state: getSnapshot() };
  }

  function cancelProfileEdit() {
    state.notice = null;
    state.currentScreen = SCREENS.MY_PROGRESS;
    return getSnapshot();
  }

  // --- Audio settings ---
  function openSettings() {
    state.notice = null;
    state.currentScreen = SCREENS.SETTINGS;
    return getSnapshot();
  }

  function updateSettings(partial) {
    const next = {
      ...state.settings,
      ...partial,
    };
    const result = storageManager.saveSettings(next);
    state.settings = result.settings;
    if (!result.ok) {
      state.notice = {
        type: 'warning',
        message: result.error || 'Could not save settings.',
      };
    }
    return getSnapshot();
  }

  return {
    init,
    getSnapshot,
    clearNotice,
    openWelcome,
    continueFromWelcome,
    goToProfileRegister,
    registerProfile,
    completeIntroduction,
    retryIntroSave,
    goToMainMenu,
    openHowToPlay,
    closeHowToPlay,
    openModeSelection,
    selectMode,
    backFromModeConfirmation,
    startGameplayShell,
    pauseGame,
    resumeGame,
    requestGameplayExit,
    cancelGameplayExit,
    confirmGameplayExit,
    requestMainMenuExit,
    cancelMainMenuExit,
    confirmMainMenuExit,
    playAgainFromThanks,
    openMyProgress,
    openProfileEdit,
    saveProfileEdit,
    cancelProfileEdit,
    openSettings,
    updateSettings,
  };
}
