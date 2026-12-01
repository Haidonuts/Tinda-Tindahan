import { CUSTOMER_ART } from '../data/assetPaths.js';
import { DENOMINATIONS } from '../logic/orderGenerator.js';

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

export function createGameplayScreen(root, { onMenu, onProgress, onComplete, startSession, audio }) {
  const field = name => root.querySelector('[data-game="' + name + '"]');
  const pause = root.querySelector('#btn-gameplay-pause');
  const character = field('character');
  const keypad = field('keypad');
  const money = field('money');
  let session;
  let interval;
  let ending = false;
  let finalized = false;
  let lastStage;
  let selectPortrait;
  let lastCustomer;
  let observedEncounters;

  character.addEventListener('error', () => { character.hidden = true; });

  function button(parent, label, action, value) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'btn btn-secondary';
    control.textContent = label;
    control.addEventListener('click', () => {
      const cue = session?.act(action, value, performance.now());
      if (cue) audio.effect(cue);
      render();
    });
    parent.append(control);
  }

  for (let digit = 0; digit < 10; digit++) button(keypad, String(digit), 'digit', String(digit));
  button(keypad, 'Backspace', 'backspace');
  button(keypad, 'Clear', 'clear');
  button(keypad, 'Enter', 'enter');
  for (const piece of DENOMINATIONS) button(money, '₱' + piece, 'piece', piece);
  button(money, 'Undo', 'undo');
  button(money, 'Reset', 'reset');
  button(money, 'Confirm', 'confirm');
  field('continue').addEventListener('click', () => {
    if (!finalized || field('continue').hidden) return;
    ending = true;
    audio.playEnding();
    render();
  });
  field('menu').addEventListener('click', onMenu);
  field('progress').addEventListener('click', onProgress);

  function write(name, text) {
    const element = field(name);
    if (element.textContent !== text) element.textContent = text;
  }

  function render() {
    if (!session) return;
    const state = session.getSnapshot();
    for (const encounter of state.encounters.slice(observedEncounters)) {
      if (!encounter.served) audio.effect('timeUp');
    }
    observedEncounters = state.encounters.length;
    if (state.customer && state.phase !== 'between' && state.index !== lastCustomer) {
      lastCustomer = state.index;
      audio.effect('arrival');
    }
    const complete = state.phase === 'complete';
    const active = state.phase === 'active';
    const scored = state.mode !== 'practice';
    field('play').hidden = complete;
    field('result').hidden = !complete;
    pause.disabled = !active;
    pause.hidden = complete;
    write('score', scored ? 'Score ' + state.score : '');
    write('stars', Array.from({ length: 10 }, (_, index) => state.encounters[index]?.served ? '★' : '☆').join(' '));
    if (complete) {
      clearInterval(interval);
      if (!finalized) {
        finalized = true;
        audio.effect(!scored || state.ending === 'playtime' ? 'success' : 'failure');
        onComplete(state);
      }
      write('result-title', !scored ? 'Practice Complete!' : !ending ? 'Results'
        : state.ending === 'playtime' ? 'Playtime Unlocked!' : 'Siesta Time!');
      write('summary', scored
        ? state.encounters.filter(encounter => encounter.served).length + ' of 10 customers served'
        : 'You served all 10 customers!');
      write('story', !ending ? '' : state.ending === 'playtime'
        ? 'Nanay is proud of you. You can go outside and play!'
        : 'Nanay says it is time to take a nap.');
      field('continue').hidden = !scored || ending;
      field('menu').hidden = scored && !ending;
      field('progress').hidden = !scored || !ending;
      return;
    }

    const order = state.order;
    const between = state.phase === 'between';
    if (between) {
      character.hidden = true;
      character.removeAttribute('src');
    } else {
      const path = selectPortrait(state.index, state.customer.temperament);
      if (character.getAttribute('src') !== path) {
        character.hidden = false;
        character.src = path;
      }
    }
    const choosing = state.task === 'money';
    write('customer', between ? '' : 'Customer ' + (state.index + 1) + ' · ' + state.customer.temperament);
    const seconds = scored && !between ? state.seconds + ' s' : '';
    write('timer-top', choosing ? '' : seconds);
    write('timer-bottom', choosing ? seconds : '');
    const stage = [state.index, state.task, between].join('/');
    if (lastStage !== stage) {
      lastStage = stage;
      const items = between ? [] : order.items.map(({ product, quantity }) => {
        const item = document.createElement('li');
        item.textContent = quantity + ' × ' + product.name + ' (₱' + product.price + ' each)';
        return item;
      });
      field('items').replaceChildren(...items);
    }
    write('payment', between || state.task === 'total' ? ''
      : 'Customer paid ₱' + order.payment + ' (' + order.paymentPieces.map(piece => '₱' + piece).join(' + ') + ')');
    write('feedback', state.feedback);
    field('interaction').hidden = between || state.phase === 'arrival';
    keypad.hidden = choosing;
    money.hidden = !choosing;
    for (const group of [keypad, money]) group.disabled = !active;
    field('numeric').hidden = choosing;
    field('selected').hidden = !choosing;
    write('question', state.task === 'total' ? 'TOTAL' : choosing ? 'Select change' : 'CHANGE');
    write('calculator', state.input);
    write('answer', state.input);
    write('selected', state.pieces.length ? 'Selected Money: ' + state.pieces.map(piece => '₱' + piece).join(' · ') : 'Selected Money');
  }

  function sync(screen, mode) {
    const time = performance.now();
    if (screen === 'gameplay') {
      if (!session) {
        ending = false;
        finalized = false;
        lastStage = null;
        lastCustomer = -1;
        observedEncounters = 0;
        selectPortrait = createPortraitSelector();
        session = startSession(mode, time);
        character.removeAttribute('src');
      }
      session.setPaused(false, time);
      clearInterval(interval);
      interval = setInterval(() => { session.tick(performance.now()); render(); }, 100);
      render();
    } else if (screen === 'pause-menu' || screen === 'how-to-play') {
      session?.setPaused(true, time);
      clearInterval(interval);
    } else {
      clearInterval(interval);
      session = null;
    }
  }

  return { sync };
}
