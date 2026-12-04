import { CUSTOMER_ART, ENDING_BACKGROUNDS, MONEY_DISPLAY_ART, PRODUCT_ART, RESULTS_BANNERS, SCREEN_ART } from '../data/assetPaths.js';
import { DENOMINATIONS } from '../logic/orderGenerator.js';
import { INITIAL_CUSTOMER_DELAY_MS, scoredEnding } from '../logic/sessionEngine.js';
import { createStarRow } from './starRow.js';

export function createPortraitSelector(random = Math.random) {
  let lastIndex = -1;
  let portrait;
  return (index, temperament) => {
    if (index !== lastIndex) {
      const eligible = CUSTOMER_ART[temperament].filter(path => path !== portrait);
      portrait = eligible[Math.floor(random() * eligible.length)];
      lastIndex = index;
    }
    return portrait;
  };
}

function artwork(path, label = '') {
  const image = document.createElement('img');
  image.src = path;
  image.alt = label;
  return image;
}

const REMINDERS = {
  addition: 'Remember to add the prices of all the products!',
  multiplication: 'Remember to multiply the price by the quantity!',
  subtraction: "Remember to subtract the total purchase from the customer's payment!",
  money: 'Remember to select bills and coins that add up to the required change!',
};

const pesos = amount => '₱' + amount;
const sum = pieces => pieces.reduce((total, piece) => total + piece, 0);

export function createGameplayScreen(root, { onMenu, onProgress, onComplete, startSession, audio, assets }) {
  const field = name => root.querySelector('[data-game="' + name + '"]');
  const pause = root.querySelector('#btn-gameplay-pause');
  const character = field('character');
  const keypad = field('keypad');
  const money = field('money');
  const updateStars = createStarRow(field('stars'));
  const updateResultStars = createStarRow(field('result-stars'));
  const motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let session;
  let interval;
  let openingTimer;
  let ending = false;
  let storyRun;
  let zoomFinished;
  let narrativeFinished;
  let resultCue;
  let resultShown = false;
  let finalized = false;
  let lastOrder;
  let lastPieces;
  let selectPortrait;
  let lastCustomer;
  let observedEncounters;
  let assetWaitSince;
  let preparedOutcome;
  let missingTransactionArt;
  const preparedCustomers = new Map();

  function productArt(product, index, item) {
    const art = PRODUCT_ART[product.id];
    return Array.isArray(art) ? art[(index + item) % art.length] : art;
  }

  function prepareCustomer(index, priority) {
    if (!assets || preparedCustomers.has(index)) return;
    const preview = session.getCustomerPreview?.(index);
    if (!preview) return;
    const { order, temperament } = preview;
    const portrait = selectPortrait(index, temperament);
    const art = [portrait, ...order.items.map(({ product }, item) => productArt(product, index, item)),
      ...order.paymentPieces.map(piece => MONEY_DISPLAY_ART[piece])];
    if (index === 0) art.unshift(SCREEN_ART.gameplay);
    preparedCustomers.set(index, { portrait, art, ticket: assets.request(art, priority) });
  }

  function customerReady(index) {
    return preparedCustomers.get(index)?.ticket.ready() ?? true;
  }

  function prepareResults(state) {
    if (!assets || preparedOutcome || state.encounters.length !== 10) return;
    const outcome = state.mode === 'practice' ? 'practice' : scoredEnding(state.score);
    preparedOutcome = outcome;
    assets.request([SCREEN_ART.results[outcome], RESULTS_BANNERS[outcome]], 0);
    audio.prepare?.(outcome === 'siesta' ? 'failure' : 'success');
  }

  character.addEventListener('error', () => { character.hidden = true; });

  function submit(action, value) {
    if (!session) return;
    const before = session.getSnapshot();
    const cue = session.act(action, value, performance.now());
    if (cue) audio.effect(cue);
    const after = session.getSnapshot();
    const earned = after.score - before.score;
    if (earned > 0 || after.deductionMs > 0) {
      const flash = document.createElement('span');
      if (earned > 0) {
        flash.textContent = '+' + earned;
      } else {
        flash.className = before.task === 'money' ? 'penalty bottom' : 'penalty';
        flash.textContent = '−' + Math.ceil(after.deductionMs) / 1000 + ' s';
      }
      field('float').replaceChildren(flash);
    }
    render(after);
  }

  function button(parent, label, path, action, value) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'art-button';
    control.setAttribute('aria-label', label);
    if (path) {
      const image = artwork(path);
      image.loading = 'lazy';
      control.append(image);
    } else {
      control.className += ' game-control';
      control.setAttribute('data-action', action);
      if (action === 'backspace') {
        control.append(artwork('./assets/ui/backspace-symbol.svg'));
      } else if (action === 'undo') {
        control.append(artwork('./assets/ui/undo-symbol.svg'), 'UNDO');
      } else {
        control.textContent = label;
      }
    }
    control.addEventListener('click', () => submit(action, value));
    parent.append(control);
    return control;
  }

  const shortcuts = new Map();
  for (const digit of '789456123') shortcuts.set(digit, button(keypad, digit, null, 'digit', digit));
  shortcuts.set('Delete', button(keypad, 'Clear', null, 'clear'));
  shortcuts.set('0', button(keypad, '0', null, 'digit', '0'));
  shortcuts.set('Backspace', button(keypad, 'Backspace', null, 'backspace'));
  shortcuts.set('Enter', button(keypad, 'Enter', null, 'enter'));
  for (const piece of [...DENOMINATIONS].reverse()) button(money, pesos(piece), MONEY_DISPLAY_ART[piece], 'piece', piece);
  const registerActions = field('register-actions');
  button(registerActions, 'Undo', null, 'undo');
  button(registerActions, 'Reset', null, 'reset');
  button(registerActions, 'Confirm', null, 'confirm');

  document.addEventListener('keydown', event => {
    const control = shortcuts.get(event.key);
    if (!control || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey
      || event.shiftKey || event.isComposing || root.hidden || root.inert) return;
    const target = event.target;
    if (target?.isContentEditable || target?.closest?.('input, textarea, select, [role="textbox"]')) return;
    if (event.key === 'Enter' && target?.closest?.('button, a[href], summary, [role="button"], [role="link"]')
      && !keypad.contains(target)) return;

    const state = session?.getSnapshot();
    if (state?.phase !== 'active' || (state.task !== 'total' && state.task !== 'change')) return;
    event.preventDefault();
    if (event.repeat) return;

    if (!motion?.matches) {
      control.animate([{ transform: 'scale(.98)' }, { transform: 'none' }], { duration: 120 });
    }
    // Use the same click path for the answer, validation and audio.
    control.click();
  });

  function enableStoryMenu() {
    if (!ending || field('story').hidden) return;
    field('menu').disabled = false;
    field('progress').disabled = false;
  }

  function showStoryMenu(skipped = false) {
    field('story').setAttribute('data-stage', skipped ? 'skipped' : 'complete');
    field('story-skip').hidden = true;
    field('story-title').focus();
    if (skipped || motion?.matches) enableStoryMenu();
  }

  function finishNarrative() {
    const finish = narrativeFinished;
    narrativeFinished = undefined;
    finish?.resolve();
  }

  function hideNarrative() {
    const narrative = field('story-narrative');
    narrative.hidden = true;
    narrative.removeAttribute('data-phase');
    finishNarrative();
  }

  function animateNarrative(phase) {
    const narrative = field('story-narrative');
    narrative.hidden = false;
    return new Promise(resolve => {
      narrativeFinished = { resolve, name: 'story-narrative-' + phase };
      narrative.setAttribute('data-phase', phase);
    });
  }

  field('story-narrative').addEventListener('animationend', event => {
    if (event.target === field('story-narrative') && event.animationName === narrativeFinished?.name) {
      finishNarrative();
    }
  });

  function finishZoom() {
    const finish = zoomFinished;
    zoomFinished = undefined;
    finish?.();
  }

  field('story-art').addEventListener('animationend', event => {
    if (event.target === field('story-art') && event.animationName === 'story-zoom') finishZoom();
  });
  field('story-menu').addEventListener('animationend', event => {
    if (event.target === field('story-menu') && event.animationName === 'story-menu') enableStoryMenu();
  });
  field('story-skip').addEventListener('click', event => {
    if (!storyRun || field('story-skip').hidden) return;
    event.preventDefault();
    event.stopPropagation();
    storyRun = undefined;
    finishZoom();
    hideNarrative();
    audio.skipEnding();
    showStoryMenu(true);
  });
  motion?.addEventListener('change', event => {
    if (!event.matches) return;
    finishZoom();
    if (narrativeFinished?.name === 'story-narrative-leaving') finishNarrative();
    if (field('story').getAttribute('data-stage') === 'complete') enableStoryMenu();
    if (finalized && !resultShown) showResults();
  });
  field('continue').addEventListener('click', async () => {
    if (!resultShown || ending || field('continue').hidden || !session) return;
    const { ending: outcome } = session.getSnapshot();
    const run = {};
    storyRun = run;
    ending = true;
    field('result').hidden = true;
    field('story').setAttribute('data-outcome', outcome);
    field('story').removeAttribute('data-stage');
    field('menu').disabled = true;
    field('progress').disabled = true;
    write('story-title', outcome === 'playtime' ? 'Playtime Unlocked!' : 'Siesta Time!');
    field('story-skip').hidden = false;
    field('story').hidden = false;
    field('story-skip').focus();
    const zoom = motion?.matches ? Promise.resolve() : new Promise(resolve => { zoomFinished = resolve; });
    const soundtrack = audio.playEnding({ deferFade: true });
    await zoom;
    if (storyRun !== run) return;
    write('story-narrative', outcome === 'playtime'
      ? "Great job helping Nanay! She's proud of you and has let you play outside with your friends. Keep it up!"
      : "Nice try! Stay home for now and keep practicing your math skills. You'll do better next time!");
    await Promise.all([soundtrack, animateNarrative('reading')]);
    if (storyRun !== run) return;
    if (!motion?.matches) await animateNarrative('leaving');
    if (storyRun !== run) return;
    hideNarrative();
    await audio.finishEnding();
    if (storyRun !== run) return;
    storyRun = undefined;
    showStoryMenu();
  });

  function showResults() {
    if (!session || !finalized || resultShown) return;
    resultShown = true;
    field('play').hidden = true;
    field('result').hidden = false;
    root.setAttribute('data-result-transition', 'in');
    field('result-title').focus();
    audio.playOutcome(resultCue);
  }

  field('play').addEventListener('animationend', event => {
    if (event.target === field('play') && event.animationName === 'gameplay-fade-out') showResults();
  });
  field('menu').addEventListener('click', onMenu);
  field('progress').addEventListener('click', onProgress);
  field('practice-menu').addEventListener('click', onMenu);

  function write(name, value) {
    const element = field(name);
    const text = String(value ?? '');
    if (element.textContent !== text) element.textContent = text;
  }

  function transactionArt(path, label = '') {
    if (!missingTransactionArt?.has(path)) return artwork(path, label);
    const substitute = document.createElement('span');
    substitute.textContent = label;
    if (label) substitute.className = 'game-payment-value';
    return substitute;
  }

  function drawOrder(order) {
    if (lastOrder === order) return;
    lastOrder = order;
    const items = order.items.map(({ product, quantity }, index) => {
      const item = document.createElement('li');
      const path = productArt(product, lastCustomer, index);
      const name = document.createElement('span');
      const price = document.createElement('span');
      const count = document.createElement('span');
      name.textContent = product.name;
      price.textContent = pesos(product.price);
      count.className = 'quantity';
      if (order.operation === 'multiplication') count.textContent = '× ' + quantity;
      item.append(transactionArt(path), name, price, count);
      return item;
    });
    field('items').replaceChildren(...items);
    field('payment').replaceChildren(...order.paymentPieces.map(piece => transactionArt(MONEY_DISPLAY_ART[piece], pesos(piece))));
    write('purchase-total', pesos(order.total));
    write('payment-total', pesos(order.payment));
    write('needed', pesos(order.change));
  }

  function render(state) {
    const complete = state.phase === 'complete';
    const active = state.phase === 'active';
    const between = state.phase === 'between';
    const firstWaiting = state.phase === 'arrival' && state.index === 0;
    const present = !complete && !between && !firstWaiting
      && (state.phase !== 'arrival' || customerReady(state.index));
    if (state.phase === 'active') prepareCustomer(state.index + 1, 2);
    prepareResults(state);
    const scored = state.mode !== 'practice';
    for (const encounter of state.encounters.slice(observedEncounters)) {
      if (!encounter.served) audio.effect('timeUp');
    }
    if (observedEncounters !== state.encounters.length) {
      updateStars(state.encounters);
    }
    observedEncounters = state.encounters.length;
    if (present && state.index !== lastCustomer) {
      lastCustomer = state.index;
      const prepared = preparedCustomers.get(state.index);
      missingTransactionArt = prepared
        ? new Set(prepared.art.filter(path => !prepared.ticket.available(path)))
        : undefined;
      audio.effect('arrival');
    }
    const reminder = REMINDERS[state.reminder];
    field('reminder').hidden = !reminder;
    write('reminder', reminder);
    field('play').hidden = resultShown;
    field('result').hidden = !resultShown || ending;
    pause.disabled = !active;
    field('score').hidden = !scored;
    write('points', state.score);
    if (complete) {
      clearTimers();
      if (!finalized) {
        finalized = true;
        const outcome = scored ? state.ending : 'practice';
        const served = state.encounters.filter(encounter => encounter.served).length;
        field('result').setAttribute('data-outcome', outcome);
        field('result-banner').src = RESULTS_BANNERS[outcome];
        if (scored) {
          assets?.request([ENDING_BACKGROUNDS[outcome]], 0);
          audio.prepare?.('ending');
          field('story-art').src = ENDING_BACKGROUNDS[outcome];
        }
        write('result-title', outcome === 'practice' ? 'Practice Complete!'
          : outcome === 'playtime' ? 'Congratulations!' : 'Nice Try!');
        field('result-score').hidden = !scored;
        field('practice-message').hidden = scored;
        write('final-points', scored ? state.score : '');
        updateResultStars(state.encounters);
        write('summary', 'Customers Served: ' + served + '/10');
        field('continue').hidden = !scored;
        field('practice-menu').hidden = scored;
        resultCue = outcome === 'siesta' ? 'failure' : 'success';
        onComplete(state);
        if (motion?.matches) showResults();
        else root.setAttribute('data-result-transition', 'out');
      }
      return;
    }

    if (!present) {
      character.hidden = true;
      character.removeAttribute('src');
    } else {
      const path = preparedCustomers.get(state.index)?.portrait ?? selectPortrait(state.index, state.customer.temperament);
      if (missingTransactionArt?.has(path)) {
        character.hidden = true;
        character.removeAttribute('src');
      } else if (character.getAttribute('src') !== path) {
        character.className = path.includes('_child') ? 'child'
          : path.includes('_elderly') ? 'elderly'
          : /\/patient_adult_female\.[^.]+$/.test(path) ? 'padded-portrait' : '';
        character.src = path;
        character.hidden = false;
      }
    }
    const choosing = state.task === 'money';
    const interactiveStage = present && state.phase !== 'arrival';
    write('customer', present ? 'Customer ' + (state.index + 1) + ' · ' + state.customer.temperament : '');
    const timer = field('patience');
    timer.hidden = !scored || !interactiveStage;
    if (!timer.hidden) {
      const fraction = state.remainingMs / state.customer.patience;
      timer.classList.toggle('bottom', choosing);
      timer.classList.toggle('warning', fraction > .25 && fraction <= .5);
      timer.classList.toggle('urgent', fraction <= .25);
      field('timer-fill').style.transform = 'scaleX(' + fraction + ')';
      write('seconds', state.seconds + ' s');
    }
    if (present) drawOrder(state.order);
    field('payment').hidden = !interactiveStage || state.task !== 'change';
    write('feedback', state.feedback);
    field('interaction').hidden = !interactiveStage;
    field('numeric').hidden = choosing;
    field('register').hidden = !choosing;
    field('order-panel').hidden = state.task !== 'total';
    field('change-panel').hidden = state.task !== 'change';
    for (const group of [keypad, money, registerActions]) group.inert = !active;
    write('calculator', state.input);
    write('total-answer', state.input);
    write('answer', state.input);
    if (choosing) {
      write('given', pesos(sum(state.pieces)));
      const piecesKey = state.pieces.join(',');
      if (piecesKey !== lastPieces) {
        lastPieces = piecesKey;
        field('selected').replaceChildren(...state.pieces.map(piece => artwork(MONEY_DISPLAY_ART[piece], pesos(piece))));
      }
    }
  }

  function clearTimers() {
    clearInterval(interval);
    clearTimeout(openingTimer);
  }

  function advance() {
    if (!session) return;
    const now = performance.now();
    session.tick(now, index => {
      if (customerReady(index)) {
        assetWaitSince = undefined;
        return true;
      }
      assetWaitSince ??= now;
      if (now - assetWaitSince < 1200) return false;
      assetWaitSince = undefined;
      return true;
    });
    render(session.getSnapshot());
  }

  function sync(screen, mode) {
    const time = performance.now();
    clearTimers();
    if (screen === 'gameplay' || (screen === 'intro-video' && assets)) {
      if (!session) {
        ending = false;
        field('story').hidden = true;
        finalized = false;
        resultShown = false;
        root.removeAttribute('data-result-transition');
        lastOrder = null;
        lastPieces = null;
        lastCustomer = -1;
        observedEncounters = -1;
        selectPortrait = createPortraitSelector();
        session = startSession(mode, time);
        preparedCustomers.clear();
        assetWaitSince = undefined;
        preparedOutcome = undefined;
        prepareCustomer(0, 0);
        field('float').replaceChildren();
      }
      if (screen === 'intro-video') {
        session.setPaused(true, time);
        return;
      }
      if (session.getSnapshot().phase === 'arrival' && session.getSnapshot().index === 0) {
        const openingSession = session;
        openingTimer = setTimeout(() => {
          if (session === openingSession) advance();
        }, INITIAL_CUSTOMER_DELAY_MS);
      }
      session.setPaused(false, time);
      interval = setInterval(advance, 50);
      render(session.getSnapshot());
    } else if (screen === 'pause-menu' || screen === 'how-to-play') {
      session?.setPaused(true, time);
    } else {
      if (ending) audio.stopEnding();
      else if (finalized) audio.stopOutcome();
      storyRun = undefined;
      finishZoom();
      hideNarrative();
      ending = false;
      field('story').hidden = true;
      session = null;
      preparedCustomers.clear();
    }
  }

  return { sync };
}
