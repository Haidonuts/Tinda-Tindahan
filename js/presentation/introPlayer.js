/**
 * Presentation Layer — introPlayer.js
 * Plays the opening scene and routes video, animation and Skip through one completion callback.
 */

const ANIMATION_DURATION_MS = 14600;
const SKIP_HOLD_MS = 1000;
const STORY_BEATS = [
  [0, ['nanayStanding', 'childStanding']],
  [1150, ['nanayTalking', 'childListening'], 'leaving'],
  [3350, ['nanayPointing', 'childListening'], 'storeBubble'],
  [5900, ['nanayStanding', 'childNodding'], 'agreeing'],
  [7600, ['nanayStanding', 'childStanding']],
  [8200, ['nanayWaving', 'childWaving']],
  [9750, ['nanayWalking', 'childWaving']],
  [10650, ['nanayWalking', 'childStanding']],
  [11800, ['nanayWalking', 'childWalking'], undefined, true],
  [13400, ['nanayWalking', 'childBack'], undefined, true],
];

export function createIntroPlayer({ videoEl, playBtn, skipBtn, statusEl, animation, onComplete }) {
  let active = false;
  let skipping = false;
  let animationImages;
  let run = 0;
  let exitFade;
  const animationTimers = [];
  const artwork = [...new Set(Object.values(animation?.art ?? {}))];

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

  function complete() {
    stop();
    onComplete?.();
  }

  function clearAnimationTimers() {
    for (const timer of animationTimers.splice(0)) clearTimeout(timer);
  }

  function finish() {
    if (!active || exitFade) return;
    animation?.onPlaybackChange?.(false);
    if (!animation?.scene || animation.reducedMotion?.matches) {
      complete();
      return;
    }

    clearAnimationTimers();
    videoEl?.pause();
    const currentRun = ++run;
    exitFade = animation.scene.animate({ opacity: [1, 0] }, {
      duration: 280, easing: 'ease-in-out', fill: 'forwards',
    });
    exitFade.finished.then(() => {
      if (currentRun !== run) return;
      complete();
      animation.gameplay.animate({ opacity: [0, 1] }, { duration: 360, easing: 'ease-out' });
    }, () => {});
  }

  function handleEnded() {
    if (!skipping) finish();
  }

  async function handleSkip() {
    if (!active || skipping || exitFade) return;
    if (!animation || !videoEl?.hidden) {
      finish();
      return;
    }

    skipping = true;
    const currentRun = ++run;
    clearAnimationTimers();
    animation.onBubbleCancel?.();
    const { element } = animation;
    element.toggleAttribute('data-skipped', true);
    for (const motion of element.getAnimations?.({ subtree: true }) ?? []) motion.cancel();

    let images = animationImages;
    if (!images) {
      images = [...element.querySelectorAll('[data-intro-art]')];
      const finalImages = images.filter(image => ['store', 'childBack'].includes(image.dataset.introArt));
      if (!await loadImages(finalImages)) {
        if (currentRun === run) finish();
        return;
      }
      if (currentRun !== run) return;
    }

    showBeat(images, ['childBack'], undefined, true);
    element.hidden = false;
    animation.onPlaybackChange?.(true);
    animationTimers.push(setTimeout(finish, SKIP_HOLD_MS));
  }

  function applyVideoSettings() {
    videoEl.muted = true;
    videoEl.defaultPlaybackRate = 0.75;
    videoEl.playbackRate = 0.75;
  }

  async function attemptPlay() {
    if (!videoEl || !active || exitFade) return;
    const currentRun = run;
    applyVideoSettings();
    try {
      await videoEl.play();
      if (currentRun !== run) return;
      applyVideoSettings();
      showPlayButton(false);
      setStatus('');
    } catch {
      if (currentRun !== run) return;
      // Autoplay blocked by browser: do NOT mark introduction as viewed.
      // Present manual Play Introduction button while keeping Skip available.
      showPlayButton(true);
      setStatus('Autoplay was blocked by your browser. Click Play Introduction or Skip.');
    }
  }

  function handleManualPlay() {
    attemptPlay();
  }

  function prepare(priority) {
    return animation?.prepare(artwork, priority);
  }

  function showBeat(images, poses, bubble, childCentered = false) {
    for (const image of images) {
      const art = image.dataset.introArt;
      image.toggleAttribute('data-visible', art === bubble || poses.includes(art));
    }
    animation.element.toggleAttribute('data-departing', poses.includes('nanayWalking'));
    animation.element.toggleAttribute('data-child-centered', childCentered);
    if (bubble) animation.onBubble?.();
  }

  async function loadImages(images) {
    try {
      await Promise.all(images.map(image => {
        image.src = animation.art[image.dataset.introArt];
        return image.decode();
      }));
      return true;
    } catch {
      return false;
    }
  }

  async function startAnimation(currentRun) {
    const prepared = prepare(0);
    await prepared.done;
    if (currentRun !== run || !artwork.every(path => prepared.available(path))) return false;
    const images = [...animation.element.querySelectorAll('[data-intro-art]')];
    if (!await loadImages(images) || currentRun !== run) return false;

    animationImages = images;
    showBeat(images, STORY_BEATS[0][1]);
    animation.element.hidden = false;
    animation.onPlaybackChange?.(true);
    for (const [delay, poses, bubble, childCentered] of STORY_BEATS.slice(1)) {
      animationTimers.push(setTimeout(() => showBeat(images, poses, bubble, childCentered), delay));
    }
    animationTimers.push(setTimeout(finish, ANIMATION_DURATION_MS));
    return true;
  }

  async function start() {
    active = true;
    const currentRun = ++run;
    showPlayButton(false);
    setStatus('');
    if (animation) {
      videoEl.hidden = true;
      try {
        if (await startAnimation(currentRun)) return;
      } catch {
        if (currentRun === run) {
          clearAnimationTimers();
          animationImages = undefined;
          animation.element.hidden = true;
          animation.onPlaybackChange?.(false);
        }
      }
      if (currentRun !== run) return;
      videoEl.hidden = false;
    }
    if (videoEl) {
      videoEl.currentTime = 0;
      attemptPlay();
    }
  }

  function stop() {
    active = false;
    skipping = false;
    animationImages = undefined;
    run++;
    exitFade?.cancel();
    exitFade = undefined;
    clearAnimationTimers();
    if (animation) {
      animation.element.hidden = true;
      animation.element.removeAttribute('data-skipped');
      animation.onPlaybackChange?.(false);
    }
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
    videoEl.addEventListener('loadedmetadata', () => {
      if (active) applyVideoSettings();
    });
    videoEl.addEventListener('ended', handleEnded);
  }
  if (skipBtn) {
    skipBtn.addEventListener('click', handleSkip);
  }
  if (playBtn) {
    playBtn.addEventListener('click', handleManualPlay);
  }

  return {
    prepare,
    start,
    stop,
  };
}
