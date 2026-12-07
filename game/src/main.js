// Salt & Signal — page bootstrap.
//
// Normal play wires the browser shell; ?shot=cover|hut|keypad|win stages a
// deterministic frame by playing the real rules, for the contest screenshots
// and the headless checks.

import { createGameState, applyPlayerAction, actAndSettle, playSolution } from './logic.js';
import { createBrowserGame } from './game.js';
import { drawGameFrame } from './render.js';
import { stageShotScene } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 20261207) >>> 0;
const shot = params.get('shot');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

if (shot) {
  document.body.classList.add('shot-mode');
  const state = createGameState(seed);
  const staged = stageShotScene(state, shot);
  const view = {
    time: staged.time,
    hoverHotspotId: staged.hoverHotspotId || null,
    hoverItemId: null,
    hoverButton: null,
    mouseX: staged.mouseX,
    mouseY: staged.mouseY,
    shownChars: undefined,
  };
  drawGameFrame(ctx, state, view);
  window.__salt = { state, applyPlayerAction, actAndSettle, playSolution, createGameState };
  window.__saltShotReady = true;
  function frozenFrame() {
    drawGameFrame(ctx, state, view);
    requestAnimationFrame(frozenFrame);
  }
  requestAnimationFrame(frozenFrame);
} else {
  const game = createBrowserGame(canvas, seed);
  window.__salt = {
    game,
    get state() {
      return game.state;
    },
    applyPlayerAction,
    actAndSettle,
    playSolution,
    createGameState,
    startGame() {
      game.started = true;
      document.getElementById('screen-start').classList.remove('visible');
    },
  };
}
