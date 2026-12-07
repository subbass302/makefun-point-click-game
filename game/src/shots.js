// Salt & Signal — screenshot staging.
//
// Each shot is reached by playing the real rules forward with the canonical
// walkthrough, then freezing the clock, the keeper and the cursor label, so
// every screenshot is a genuine game state and the same seed always paints
// the same frame. Used via ?shot=cover|hut|keypad|win&seed=N.

import { actAndSettle, playSolution } from './logic.js';

export function stageShotScene(state, shot) {
  if (shot === 'hut') {
    // Early hut: lantern and wrench in hand, tide read, Biscuit consulted.
    playSolution(state, 4);
    actAndSettle(state, { type: 'clickHotspot', hotspotId: 'cat' });
    state.elapsedSec = 47;
    state.charX = 482;
    state.charTargetX = 482;
    state.charFacing = 1;
    return {
      time: 1.65,
      hoverHotspotId: 'tideGauge',
      mouseX: 430,
      mouseY: 130,
    };
  }
  if (shot === 'keypad') {
    // The lamp-room keypad mid-entry: 3-1 typed, note in inventory.
    playSolution(state, 14);
    actAndSettle(state, { type: 'keypadDigit', digit: '3' });
    actAndSettle(state, { type: 'keypadDigit', digit: '1' });
    state.elapsedSec = 262;
    state.charX = 820;
    state.charTargetX = 820;
    state.charFacing = 1;
    return { time: 2.1 };
  }
  if (shot === 'win') {
    // Dawn: signal sent, Kestrel turning clear of the reef.
    playSolution(state);
    state.elapsedSec = 341;
    state.winElapsedSec = 341;
    state.charX = 690;
    state.charTargetX = 690;
    state.charFacing = 1;
    return { time: 3.4 };
  }
  // Cover: the powered control room at its richest — generator running,
  // gauges lit, Mara on the radio, morse chart glowing, objectives partly
  // checked and three tools in the inventory strip.
  playSolution(state, 12);
  actAndSettle(state, { type: 'clickHotspot', hotspotId: 'gauges' });
  actAndSettle(state, { type: 'clickHotspot', hotspotId: 'telegraph' });
  state.elapsedSec = 184;
  state.charX = 614;
  state.charTargetX = 614;
  state.charFacing = 1;
  return {
    time: 2.35,
    hoverHotspotId: 'morseChart',
    mouseX: 730,
    mouseY: 95,
  };
}
