/**
 * Application Bootstrap — main.js
 * Wires Data -> Logic -> Presentation layers.
 */

import { AUDIO_ASSETS } from './data/assetPaths.js';
import { createAudioPlayer } from './presentation/audioPlayer.js';
import { PRODUCTS } from './data/productCatalog.js';
import { generateOrders } from './logic/orderGenerator.js';
import { createSession } from './logic/sessionEngine.js';
import { createSessionStore } from './data/sessionStore.js';
import { createProgressTracker } from './logic/progressMetrics.js';
import { createStorageManager } from './data/storageManager.js';
import { createNavigationEngine } from './logic/navigationEngine.js';
import { createIntroPlayer } from './presentation/introPlayer.js';
import { waitForStartup } from './presentation/startup.js';
import { createScreenManager } from './presentation/screenManager.js';

const storageManager = createStorageManager();
const navigationEngine = createNavigationEngine(storageManager);
const audio = createAudioPlayer(AUDIO_ASSETS);
document.addEventListener('click', event => {
  audio.unlock();
  if (event.target.closest('button:not(:disabled):not([aria-disabled="true"])')) audio.effect('click');
}, { capture: true });

let screenManager = null;

const introPlayer = createIntroPlayer({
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
  introPlayer,
  audio,
  tracker: createProgressTracker(createSessionStore()),
  startSession(mode, now) {
    return createSession(generateOrders(PRODUCTS, mode), mode, { now });
  },
});

const initialState = navigationEngine.init({ showWelcome: true });
const loading = document.getElementById('loading');
await waitForStartup([
  './assets/backgrounds/store_outside.png',
  './assets/ui/play_button2.png',
  './assets/ui/how_startbtn.png',
], { onReady: () => { loading.dataset.ready = ''; } });
loading.hidden = true;
loading.setAttribute('aria-busy', 'false');
screenManager.render(initialState);
