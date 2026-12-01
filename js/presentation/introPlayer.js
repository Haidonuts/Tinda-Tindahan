/**
 * Presentation Layer — introPlayer.js
 * Controls the 5-second introductory <video> element, autoplay-blocked fallback,
 * and Skip button. Never accesses localStorage or decides navigation rules.
 */

export function createIntroPlayer({ videoEl, playBtn, skipBtn, statusEl, onComplete }) {
  let active = false;

  function setStatus(text) {
    if (statusEl) {
      statusEl.textContent = text;
    }
  }

  function showPlayButton(visible) {
    if (playBtn) {
      playBtn.hidden = !visible;
    }
  }

  function finish() {
    if (!active) return;
    stop();
    if (typeof onComplete === 'function') {
      onComplete();
    }
  }

  function handleEnded() {
    finish();
  }

  function handleSkip() {
    finish();
  }

  async function attemptPlay() {
    if (!videoEl) return;
    try {
      await videoEl.play();
      showPlayButton(false);
      setStatus('');
    } catch {
      // Autoplay blocked by browser: do NOT mark introduction as viewed.
      // Present manual Play Introduction button while keeping Skip available.
      showPlayButton(true);
      setStatus('Autoplay was blocked by your browser. Click Play Introduction or Skip.');
    }
  }

  function handleManualPlay() {
    attemptPlay();
  }

  function start() {
    active = true;
    showPlayButton(false);
    setStatus('');
    if (videoEl) {
      videoEl.currentTime = 0;
      attemptPlay();
    }
  }

  function stop() {
    active = false;
    showPlayButton(false);
    setStatus('');
    if (videoEl) {
      videoEl.pause();
      try {
        videoEl.currentTime = 0;
      } catch {
        // Ignore if media not yet loaded
      }
    }
  }

  if (videoEl) {
    videoEl.addEventListener('ended', handleEnded);
  }
  if (skipBtn) {
    skipBtn.addEventListener('click', handleSkip);
  }
  if (playBtn) {
    playBtn.addEventListener('click', handleManualPlay);
  }

  return {
    start,
    stop,
  };
}
