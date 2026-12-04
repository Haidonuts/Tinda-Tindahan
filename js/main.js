/**
 * Application Bootstrap — main.js
 * Wires Data -> Logic -> Presentation layers.
 */

import { AUDIO_ASSETS, INTRO_ART, SCREEN_ART } from './data/assetPaths.js';
import { createAudioPlayer } from './presentation/audioPlayer.js';
import { PRODUCTS } from './data/productCatalog.js';
import { generateOrders } from './logic/orderGenerator.js';
import { createSession } from './logic/sessionEngine.js';
import { createSessionStore } from './data/sessionStore.js';
import { createProgressTracker } from './logic/progressMetrics.js';
import { createStorageManager } from './data/storageManager.js';
import { createNavigationEngine } from './logic/navigationEngine.js';
import { createIntroPlayer } from './presentation/introPlayer.js';
import { createAssetPreparation } from './presentation/assetPreparation.js';
import { waitForStartup } from './presentation/startup.js';
import { createScreenManager } from './presentation/screenManager.js';

const storageManager = createStorageManager();
const navigationEngine = createNavigationEngine(storageManager);
const assets = createAssetPreparation();
const audio = createAudioPlayer(AUDIO_ASSETS);
document.addEventListener('click', event => {
  audio.unlock();
  if (event.target.closest('button:not(:disabled):not([aria-disabled="true"])')) audio.effect('click');
}, { capture: true });

let screenManager = null;

const introScene = document.querySelector('[data-screen="intro-video"]');
const animatedIntro = document.getElementById('animated-intro');
const gameplayScene = document.querySelector('[data-screen="gameplay"]');
const animation = animatedIntro && introScene && gameplayScene ? {
  element: animatedIntro,
  scene: introScene,
  gameplay: gameplayScene,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)'),
  onPlaybackChange: audio.setAnimatedIntro,
  onBubble: audio.playIntroBubble,
  onBubbleCancel: audio.stopIntroBubble,
  art: INTRO_ART,
  prepare: (paths, priority) => assets.request(paths, priority),
} : undefined;

const introPlayer = createIntroPlayer({
  animation,
  videoEl: document.getElementById('intro-video-el'),
  playBtn: document.getElementById('btn-play-intro'),
  skipBtn: document.getElementById('btn-skip-intro'),
  statusEl: document.getElementById('intro-status-text'),
  onComplete: () => {
    const nextState = navigationEngine.completeIntroduction();
    if (screenManager) {
      screenManager.render(nextState);
    }
  },
});

screenManager = createScreenManager({
  navigationEngine,
  assets,
  introPlayer,
  audio,
  tracker: createProgressTracker(createSessionStore()),
  startSession(mode, now) {
    return createSession(generateOrders(PRODUCTS, mode), mode, { now });
  },
});

const initialState = navigationEngine.init({ showWelcome: true });
const loading = document.getElementById('loading');
await waitForStartup(SCREEN_ART.welcome, {
  load: path => assets.request([path], 0).done,
  onReady: () => { loading.dataset.ready = ''; },
});
for (const image of document.querySelectorAll('.welcome-actions img')) {
  const button = image.closest('button');
  const fallback = () => button.classList.toggle('missing-art', !image.naturalWidth);
  image.addEventListener('error', fallback);
  image.addEventListener('load', fallback);
  fallback();
}
loading.hidden = true;
loading.setAttribute('aria-busy', 'false');
screenManager.render(initialState);
if (!initialState.profile?.introductionViewed || initialState.settings?.introPlayback === 'every-game') {
  introPlayer.prepare(2);
}
