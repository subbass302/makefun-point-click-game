// Salt & Signal — browser shell: input, screen flow, sound and the main loop.
//
// The keeper answers at once: a click starts the walk immediately, the
// cursor label names the verb and target under the mouse, dialogue types out
// and completes on click, and every rule lives in logic.js so the page, the
// screenshot staging and the Node tests all play the same game.

import {
  LAYOUT,
  applyPlayerAction,
  computeScore,
  createGameState,
  formatClock,
  hotspotById,
  hotspotsInScene,
  tickGame,
  EXAMINE_TOTAL,
} from './logic.js';
import { drawGameFrame, getButtonRects, getInventorySlotRect, getKeypadLayout } from './render.js';

const EVENT_SOUNDS = {
  'take-wrench': [660, 0.07],
  'take-lantern': [660, 0.07],
  'take-fuse': [660, 0.07],
  'take-bulb': [660, 0.07],
  'open-fusebox': [330, 0.09],
  'install-fuse': [440, 0.08],
  'install-bulb': [520, 0.09],
  'power-on': [196, 0.22],
  'read-chart': [784, 0.1],
  'door-open': [523, 0.12],
  'aim-lamp': [392, 0.09],
  'signal-sent': [880, 0.3],
  'keypad-digit': [740, 0.04],
  'keypad-wrong': [160, 0.12],
  'wrong-use': [180, 0.1],
  'wrong-use-generic': [180, 0.1],
};

export function createBrowserGame(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const game = {
    state: createGameState(seed),
    seed,
    started: false,
    time: 0,
    shownChars: 0,
    lastText: '',
    lastEvent: 'start',
    winShownAt: -1,
    view: { time: 0, hoverHotspotId: null, hoverItemId: null, hoverButton: null, mouseX: undefined, mouseY: undefined, shownChars: 0 },
    audio: null,
  };

  function ensureAudio() {
    if (game.audio) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) game.audio = new AC();
    } catch (err) {
      game.audio = null;
    }
  }

  function playTone(freq, seconds) {
    if (!game.audio) return;
    try {
      const osc = game.audio.createOscillator();
      const gain = game.audio.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, game.audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, game.audio.currentTime + seconds);
      osc.connect(gain).connect(game.audio.destination);
      osc.start();
      osc.stop(game.audio.currentTime + seconds);
    } catch (err) {
      // Sound is decoration; a silent station still plays.
    }
  }

  function reactToEvent() {
    if (game.state.text !== game.lastText) {
      game.lastText = game.state.text;
      game.shownChars = 0;
    }
    if (game.state.lastEvent !== game.lastEvent) {
      game.lastEvent = game.state.lastEvent;
      const tone = EVENT_SOUNDS[game.lastEvent];
      if (tone) playTone(tone[0], tone[1]);
      if (game.lastEvent === 'signal-sent') {
        playTone(660, 0.18);
        setTimeout(() => playTone(880, 0.24), 140);
      }
    }
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * LAYOUT.width,
      y: ((event.clientY - rect.top) / rect.height) * LAYOUT.height,
    };
  }

  function pointInRect(point, rect) {
    return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
  }

  function hotspotAt(point) {
    const s = LAYOUT.scene;
    if (!pointInRect(point, s)) return null;
    const localX = point.x - s.x;
    const localY = point.y - s.y;
    const spots = hotspotsInScene(game.state);
    for (let i = spots.length - 1; i >= 0; i--) {
      const spot = spots[i];
      if (localX >= spot.x && localX <= spot.x + spot.w && localY >= spot.y && localY <= spot.y + spot.h) return spot;
    }
    return null;
  }

  function inventoryItemAt(point) {
    for (let i = 0; i < game.state.inventory.length; i++) {
      if (pointInRect(point, getInventorySlotRect(i))) return game.state.inventory[i];
    }
    return null;
  }

  function buttonAt(point) {
    const rects = getButtonRects();
    for (const name of Object.keys(rects)) {
      if (pointInRect(point, rects[name])) return name;
    }
    return null;
  }

  function keypadKeyAt(point) {
    const layout = getKeypadLayout();
    if (pointInRect(point, layout.close)) return 'close';
    for (const key of layout.keys) {
      if (pointInRect(point, key)) return key.label;
    }
    return null;
  }

  function act(action) {
    applyPlayerAction(game.state, action);
    reactToEvent();
  }

  function restartGame() {
    game.state = createGameState(game.seed);
    game.started = true;
    game.winShownAt = -1;
    game.lastText = '';
    game.lastEvent = 'start';
    reactToEvent();
    hideScreens();
  }

  function hideScreens() {
    for (const id of ['screen-start', 'screen-howto', 'screen-win']) {
      const el = document.getElementById(id);
      if (el) el.classList.remove('visible');
    }
  }

  function showScreen(id) {
    hideScreens();
    const el = document.getElementById(id);
    if (el) el.classList.add('visible');
  }

  function showWinScreen() {
    const stats = document.getElementById('win-stats');
    if (stats) {
      const st = game.state;
      stats.textContent =
        'Time ' + formatClock(st.winElapsedSec || st.elapsedSec) +
        ' · Score ' + computeScore(st) +
        ' · Examined ' + st.examined.length + '/' + EXAMINE_TOTAL +
        ' · Hints ' + st.hintCount +
        ' · Wrong uses ' + st.wrongUses +
        '. Mara is telling the harbor. Biscuit approves.';
    }
    try {
      const best = Number(localStorage.getItem('salt-signal-best') || 0);
      const score = computeScore(game.state);
      if (score > best) localStorage.setItem('salt-signal-best', String(score));
    } catch (err) {
      // A private window without storage still gets its dawn.
    }
    showScreen('screen-win');
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    game.view.mouseX = point.x;
    game.view.mouseY = point.y;
    const spot = game.state.keypadOpen ? null : hotspotAt(point);
    game.view.hoverHotspotId = spot ? spot.id : null;
    game.view.hoverItemId = inventoryItemAt(point);
    game.view.hoverButton = buttonAt(point);
    canvas.style.cursor = spot || game.view.hoverItemId || game.view.hoverButton ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (event) => {
    ensureAudio();
    if (!game.started) return;
    const point = canvasPoint(event);
    if (game.shownChars < game.state.text.length && pointInRect(point, LAYOUT.dialogue)) {
      game.shownChars = game.state.text.length;
      return;
    }
    if (game.state.keypadOpen) {
      const key = keypadKeyAt(point);
      if (key === 'close') act({ type: 'keypadClose' });
      else if (key === 'C') act({ type: 'keypadClear' });
      else if (key === 'OK') act({ type: 'keypadEnter' });
      else if (key) act({ type: 'keypadDigit', digit: key });
      return;
    }
    const button = buttonAt(point);
    if (button === 'hint') {
      act({ type: 'hint' });
      return;
    }
    if (button === 'restart') {
      restartGame();
      return;
    }
    if (button === 'help') {
      showScreen('screen-howto');
      return;
    }
    const itemId = inventoryItemAt(point);
    if (itemId) {
      act({ type: 'selectItem', itemId });
      return;
    }
    const spot = hotspotAt(point);
    if (spot) {
      act({ type: 'clickHotspot', hotspotId: spot.id });
      return;
    }
    if (pointInRect(point, LAYOUT.scene)) {
      act({ type: 'walkTo', x: point.x - LAYOUT.scene.x });
    }
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (!game.started) return;
    const point = canvasPoint(event);
    const itemId = inventoryItemAt(point);
    if (itemId) act({ type: 'examineItem', itemId });
  });

  window.addEventListener('keydown', (event) => {
    if (!game.started) return;
    const key = event.key;
    if (game.state.keypadOpen) {
      if (/^[0-9]$/.test(key)) act({ type: 'keypadDigit', digit: key });
      else if (key === 'Enter') act({ type: 'keypadEnter' });
      else if (key === 'Backspace') act({ type: 'keypadClear' });
      else if (key === 'Escape') act({ type: 'keypadClose' });
      return;
    }
    if (key === 'ArrowLeft') {
      act({ type: 'walkTo', x: game.state.charX - 140 });
      event.preventDefault();
    } else if (key === 'ArrowRight') {
      act({ type: 'walkTo', x: game.state.charX + 140 });
      event.preventDefault();
    } else if (key === 'Enter' || key === 'ArrowUp') {
      let nearest = null;
      let bestDist = 110;
      for (const spot of hotspotsInScene(game.state)) {
        const dist = Math.abs(spot.standX - game.state.charX);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = spot;
        }
      }
      if (nearest) act({ type: 'clickHotspot', hotspotId: nearest.id });
      event.preventDefault();
    } else if (/^[1-6]$/.test(key)) {
      const itemId = game.state.inventory[Number(key) - 1];
      if (itemId) act({ type: 'selectItem', itemId });
    } else if (key === 'h' || key === 'H') {
      act({ type: 'hint' });
    } else if (key === 'r' || key === 'R') {
      restartGame();
    } else if (key === 'Escape') {
      if (game.state.selectedItem) act({ type: 'selectItem', itemId: game.state.selectedItem });
    }
  });

  const startButton = document.getElementById('btn-start');
  if (startButton) {
    startButton.addEventListener('click', () => {
      ensureAudio();
      game.started = true;
      hideScreens();
      reactToEvent();
    });
  }
  const howtoButton = document.getElementById('btn-howto');
  if (howtoButton) howtoButton.addEventListener('click', () => showScreen('screen-howto'));
  const backButton = document.getElementById('btn-back');
  if (backButton) {
    backButton.addEventListener('click', () => {
      if (game.started) hideScreens();
      else showScreen('screen-start');
    });
  }
  const againButton = document.getElementById('btn-again');
  if (againButton) againButton.addEventListener('click', restartGame);

  try {
    const best = Number(localStorage.getItem('salt-signal-best') || 0);
    const bestEl = document.getElementById('best-score');
    if (bestEl && best > 0) bestEl.textContent = 'Best keeper score so far: ' + best;
  } catch (err) {
    // No stored best is fine; the storm does not keep records.
  }

  showScreen('screen-start');
  reactToEvent();

  let lastTimestamp = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    game.time += dt;
    if (game.started) {
      tickGame(game.state, dt);
      reactToEvent();
      if (game.shownChars < game.state.text.length) {
        game.shownChars = Math.min(game.state.text.length, game.shownChars + dt * 110);
      }
      if (game.state.won && game.winShownAt < 0) game.winShownAt = game.time;
      if (game.state.won && game.winShownAt >= 0 && game.time - game.winShownAt > 3.2) {
        const winScreen = document.getElementById('screen-win');
        if (winScreen && !winScreen.classList.contains('visible')) showWinScreen();
      }
    }
    game.view.time = game.time;
    game.view.shownChars = Math.floor(game.shownChars);
    drawGameFrame(ctx, game.state, game.view);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  game.restartGame = restartGame;
  game.act = act;
  game.hotspotById = hotspotById;
  return game;
}
