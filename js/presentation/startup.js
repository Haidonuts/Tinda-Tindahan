const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function decodeImage(path) {
  const image = new Image();
  image.src = path;
  await image.decode();
}

export async function waitForStartup(paths, {
  load = decodeImage,
  wait = delay,
  minimum = 2500,
  deadline = 8500,
  onReady,
  fillDuration = 220,
  completionHold = 200,
} = {}) {
  let timeout;
  try {
    const limit = wait === delay
      ? new Promise(resolve => { timeout = setTimeout(resolve, deadline); })
      : wait(deadline);
    const ready = Promise.allSettled(paths.map(async path => load(path)));
    await Promise.all([wait(minimum), Promise.race([ready, limit])]);
    if (onReady) {
      onReady();
      await wait(fillDuration);
      await wait(completionHold);
    }
  } finally {
    clearTimeout(timeout);
  }
}
