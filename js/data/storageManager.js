/**
 * Data Layer — storageManager.js
 * Owns localStorage read/write/validation for profile and settings.
 * Never touches DOM or makes gameplay/navigation decisions.
 */

import { hasInappropriateLanguage } from './usernameFilter.js';

const STORAGE_KEYS = Object.freeze({
  PROFILE: 'tinda_tindahan_profile',
  SETTINGS: 'tinda_tindahan_settings',
});

/**
 * Resolve the storage backend safely (supports injection for unit testing).
 * @param {Storage} [customStorage]
 * @returns {Storage|null}
 */
function resolveStorage(customStorage) {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Validate a player profile object.
 * @param {unknown} raw
 * @returns {{ valid: boolean, errors: string[], normalized: object|null }}
 */
export function validateProfileData(raw) {
  return validateProfile(raw, true);
}

function validateProfile(raw, checkLanguage) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Profile data must be an object.'], normalized: null };
  }

  const username = typeof raw.username === 'string' ? raw.username.trim() : '';
  if (!username || /^[\p{White_Space}\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]*$/u.test(username)) {
    errors.push('Please enter your username.');
  } else if (username.length > 30) {
    errors.push('Choose a username with 30 characters or fewer.');
  } else if (checkLanguage && hasInappropriateLanguage(username)) {
    errors.push('Please choose a kinder username.');
  }

  const ageIsNumeric = typeof raw.age === 'number'
    || (typeof raw.age === 'string' && /^\d+$/.test(raw.age.trim()));
  const ageNum = ageIsNumeric ? Number(raw.age) : NaN;
  if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 100) {
    errors.push('Please enter a whole-number age from 1 to 100.');
  }

  const legacyGrade = typeof raw.gradeLevel === 'string'
    ? raw.gradeLevel.trim().match(/^(?:grade\s+)?([1-6])$/i)
    : null;
  const gradeLevel = legacyGrade ? Number(legacyGrade[1]) : raw.gradeLevel;
  if (!Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 6) {
    errors.push('Please choose a grade from 1 to 6.');
  }

  const introductionViewed = typeof raw.introductionViewed === 'boolean'
    ? raw.introductionViewed
    : false;

  if (errors.length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      username,
      age: ageNum,
      gradeLevel,
      introductionViewed,
    },
  };
}

/**
 * Validate settings object.
 * Both categories default to On at 100%.
 * @param {unknown} raw
 * @returns {{ valid: boolean, normalized: object }}
 */
export function validateSettingsData(raw) {
  const defaults = {
    musicEnabled: true,
    musicVolume: 100,
    sfxEnabled: true,
    sfxVolume: 100,
    introPlayback: 'first-game',
  };

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, normalized: defaults };
  }

  const clampVol = (v, fallback) => {
    const n = typeof v === 'number' ? v : NaN;
    return Number.isInteger(n) && n >= 0 && n <= 100 ? n : fallback;
  };

  return {
    valid: true,
    normalized: {
      musicEnabled: typeof raw.musicEnabled === 'boolean' ? raw.musicEnabled : defaults.musicEnabled,
      musicVolume: clampVol(raw.musicVolume, 100),
      sfxEnabled: typeof raw.sfxEnabled === 'boolean' ? raw.sfxEnabled : defaults.sfxEnabled,
      sfxVolume: clampVol(raw.sfxVolume, 100),
      introPlayback: raw.introPlayback === 'every-game' ? 'every-game' : defaults.introPlayback,
    },
  };
}

/**
 * Create a StorageManager bound to a Storage interface.
 * @param {Storage} [customStorage]
 */
export function createStorageManager(customStorage) {
  function getBackend() {
    return resolveStorage(customStorage);
  }

  function loadProfile() {
    const backend = getBackend();
    if (!backend) {
      return { status: 'unavailable', profile: null, error: 'localStorage is unavailable.' };
    }

    let rawText;
    try {
      rawText = backend.getItem(STORAGE_KEYS.PROFILE);
    } catch (err) {
      return { status: 'error', profile: null, error: err?.message || 'Failed to read profile.' };
    }

    if (rawText === null || rawText === undefined) {
      return { status: 'missing', profile: null, error: null };
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      // Preserve corrupt original in localStorage; do not silently delete.
      return { status: 'corrupt', profile: null, error: 'Stored profile data is corrupted.' };
    }

    // A stricter username filter does not invalidate an existing player's profile.
    const validation = validateProfile(parsed, false);
    if (!validation.valid) {
      return {
        status: 'corrupt',
        profile: null,
        error: `Stored profile data is invalid: ${validation.errors.join(' ')}`,
      };
    }

    return { status: 'ok', profile: validation.normalized, error: null };
  }

  function saveProfile(profileInput, { introductionOnly = false } = {}) {
    let candidate = profileInput;
    if (introductionOnly) {
      const saved = loadProfile();
      if (saved.status !== 'ok') {
        return { ok: false, profile: null, errors: [], error: saved.error || 'No saved profile was found.' };
      }
      // Update only the intro flag on the stored profile, even if its username predates the filter.
      candidate = { ...saved.profile, introductionViewed: true };
    }
    const validation = validateProfile(candidate, !introductionOnly);
    if (!validation.valid) {
      return { ok: false, profile: null, errors: validation.errors, error: validation.errors.join(' ') };
    }

    const backend = getBackend();
    if (!backend) {
      return { ok: false, profile: null, errors: [], error: 'localStorage is unavailable.' };
    }

    try {
      backend.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(validation.normalized));
      return { ok: true, profile: validation.normalized, errors: [], error: null };
    } catch (err) {
      return { ok: false, profile: null, errors: [], error: err?.message || 'Failed to save profile.' };
    }
  }

  function loadSettings() {
    const backend = getBackend();
    const fallback = validateSettingsData(null).normalized;
    if (!backend) {
      return { status: 'unavailable', settings: fallback, error: 'localStorage is unavailable.' };
    }

    try {
      const rawText = backend.getItem(STORAGE_KEYS.SETTINGS);
      if (rawText === null || rawText === undefined) {
        return { status: 'missing', settings: fallback, error: null };
      }
      const parsed = JSON.parse(rawText);
      const { valid, normalized } = validateSettingsData(parsed);
      return { status: valid ? 'ok' : 'corrupt', settings: normalized, error: valid ? null : 'Settings data invalid; using defaults.' };
    } catch {
      return { status: 'corrupt', settings: fallback, error: 'Stored settings data is corrupted.' };
    }
  }

  function saveSettings(settingsInput) {
    const { normalized } = validateSettingsData(settingsInput);
    const backend = getBackend();
    if (!backend) {
      return { ok: false, settings: normalized, error: 'localStorage is unavailable.' };
    }

    try {
      backend.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(normalized));
      return { ok: true, settings: normalized, error: null };
    } catch (err) {
      return { ok: false, settings: normalized, error: err?.message || 'Failed to save settings.' };
    }
  }

  return {
    loadProfile,
    saveProfile,
    loadSettings,
    saveSettings,
  };
}
