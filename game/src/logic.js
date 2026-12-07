// Salt & Signal — pure game logic for a point-and-click rescue.
//
// A storm night at a sinking signal station. The tide has flooded the lower
// level, the signal lamp is dark, and the freighter MV Kestrel is making for
// the reef channel before dawn. The keeper must gather tools, restore power,
// read the lit morse chart for the lamp-door code, fit a spare bulb, aim the
// lamp, and flash the signal that turns the ship.
//
// This module is pure logic: no DOM, no canvas, no clocks of its own. Time
// enters only through tickGame, walking is simulated here so the browser
// shell and the Node test suite run the exact same rules, and every random
// choice comes from a seeded generator. The state is plain JSON data, so a
// test can clone it, fuzz it, and prove by search that the game can always
// still be finished.

export const LAYOUT = {
  width: 1280,
  height: 480,
  scene: { x: 12, y: 48, w: 916, h: 300 },
  panel: { x: 940, y: 48, w: 328, h: 300 },
  dialogue: { x: 12, y: 360, w: 556, h: 108 },
  inventory: { x: 580, y: 360, w: 436, h: 108 },
  buttons: { x: 1028, y: 360, w: 240, h: 108 },
  floorY: 252,
  walkSpeed: 300,
};

export const LAMP_DOOR_CODE = '314';
export const FREIGHTER_ETA_SECONDS = 720;

export const ITEMS = {
  lantern: {
    id: 'lantern',
    name: 'Storm Lantern',
    examine: 'A brass storm lantern, already lit. Its circle of light makes the dark control room workable.',
  },
  wrench: {
    id: 'wrench',
    name: 'Wrench',
    examine: 'A heavy spanner, salt-crusted at the jaw. Fuse-box bolts are exactly its size.',
  },
  fuse: {
    id: 'fuse',
    name: 'Ceramic Fuse',
    examine: 'A fat ceramic fuse, unbroken. The generator socket is the same fat shape.',
  },
  bulb: {
    id: 'bulb',
    name: 'Spare Bulb',
    examine: 'A signal-lamp bulb in a cork sleeve. Big, bright, and the only spare on the station.',
  },
  morseNote: {
    id: 'morseNote',
    name: 'Morse Note',
    examine: 'Copied from the lit chart: dot-dash patterns spell the day signal, 3-1-4. The lamp-door code.',
  },
};

export const SCENES = {
  hut: { id: 'hut', name: 'Dock Hut', entryX: 90 },
  control: { id: 'control', name: 'Control Room', entryX: 90 },
  lamp: { id: 'lamp', name: 'Lamp Room', entryX: 90 },
};

// Hotspot rectangles live in scene-local coordinates (916 x 300). standX is
// where the keeper walks before the interaction fires, so using a hotspot
// always reads as walking over and doing something.
export const HOTSPOTS = {
  hut: [
    { id: 'doorControl', name: 'Door to Control Room', verb: 'Go through', x: 6, y: 96, w: 46, h: 164, standX: 84 },
    { id: 'workbench', name: 'Workbench', verb: 'Search', x: 64, y: 148, w: 186, h: 92, standX: 160 },
    { id: 'lanternHook', name: 'Lantern Hook', verb: 'Take', x: 272, y: 62, w: 62, h: 84, standX: 304 },
    { id: 'tideGauge', name: 'Tide Gauge', verb: 'Examine', x: 356, y: 54, w: 92, h: 116, standX: 402 },
    { id: 'logbook', name: 'Station Logbook', verb: 'Read', x: 466, y: 168, w: 114, h: 52, standX: 524 },
    { id: 'cat', name: 'Biscuit the Cat', verb: 'Talk to', x: 520, y: 226, w: 76, h: 44, standX: 482 },
    { id: 'crate', name: 'Supply Crate', verb: 'Open', x: 612, y: 178, w: 122, h: 82, standX: 672 },
    { id: 'window', name: 'Storm Window', verb: 'Examine', x: 742, y: 36, w: 156, h: 134, standX: 806 },
  ],
  control: [
    { id: 'doorHut', name: 'Door to Dock Hut', verb: 'Go through', x: 6, y: 96, w: 44, h: 164, standX: 82 },
    { id: 'floodedStairs', name: 'Flooded Stairwell', verb: 'Examine', x: 58, y: 44, w: 112, h: 156, standX: 118 },
    { id: 'fuseBox', name: 'Fuse Box', verb: 'Examine', x: 188, y: 66, w: 108, h: 118, standX: 244 },
    { id: 'generator', name: 'Generator', verb: 'Examine', x: 318, y: 132, w: 204, h: 118, standX: 422 },
    { id: 'gauges', name: 'Pressure Gauges', verb: 'Examine', x: 544, y: 42, w: 128, h: 64, standX: 608 },
    { id: 'radio', name: 'Harbor Radio', verb: 'Talk to', x: 544, y: 122, w: 138, h: 88, standX: 614 },
    { id: 'morseChart', name: 'Morse Chart', verb: 'Read', x: 700, y: 46, w: 142, h: 108, standX: 772 },
    { id: 'telegraph', name: 'Telegraph Key', verb: 'Examine', x: 700, y: 172, w: 112, h: 56, standX: 758 },
    { id: 'lampDoor', name: 'Lamp-Room Door', verb: 'Examine', x: 852, y: 72, w: 58, h: 188, standX: 820 },
  ],
  lamp: [
    { id: 'doorControlBack', name: 'Door to Control Room', verb: 'Go through', x: 6, y: 96, w: 44, h: 164, standX: 82 },
    { id: 'lensCabinet', name: 'Lens Cabinet', verb: 'Examine', x: 60, y: 46, w: 84, h: 74, standX: 104 },
    { id: 'telescope', name: 'Telescope', verb: 'Examine', x: 118, y: 118, w: 116, h: 96, standX: 178 },
    { id: 'slate', name: 'Keeper Slate', verb: 'Read', x: 248, y: 178, w: 94, h: 62, standX: 296 },
    { id: 'lampHousing', name: 'Signal Lamp', verb: 'Examine', x: 358, y: 56, w: 204, h: 154, standX: 462 },
    { id: 'crank', name: 'Aiming Crank', verb: 'Examine', x: 578, y: 148, w: 72, h: 84, standX: 616 },
    { id: 'signalLever', name: 'Signal Lever', verb: 'Examine', x: 658, y: 138, w: 62, h: 102, standX: 690 },
    { id: 'railingView', name: 'Reef View', verb: 'Examine', x: 738, y: 52, w: 162, h: 124, standX: 812 },
  ],
};

export const ALL_HOTSPOT_IDS = Object.values(HOTSPOTS).flatMap((list) => list.map((h) => h.id));
export const EXAMINE_TOTAL = ALL_HOTSPOT_IDS.length;

export const OBJECTIVES = [
  { id: 'gear', label: 'Take the lantern and wrench' },
  { id: 'power', label: 'Restore power: fuse into generator' },
  { id: 'code', label: 'Read the lit morse chart for the code' },
  { id: 'door', label: 'Open the lamp-room door' },
  { id: 'bulb', label: 'Fit the spare bulb in the lamp' },
  { id: 'signal', label: 'Aim the lamp and signal the Kestrel' },
];

export const HINTS = {
  gear: [
    'The hut holds what a dark station needs: light, and a tool for bolted things.',
    'Look at the lantern hook by the workbench, and search the workbench itself.',
    'Take the Storm Lantern from its hook, then search the Workbench to take the Wrench.',
  ],
  power: [
    'Something in the control room makes power, and something bolted shut holds its missing part.',
    'The fuse box wants the wrench. The generator wants what is inside the fuse box. Bring the lantern.',
    'In the Control Room: use the Wrench on the Fuse Box, take the Ceramic Fuse, use the Fuse on the Generator, then click the Generator to pull its starter.',
  ],
  code: [
    'With power back, one dark panel in the control room can finally be read.',
    'The morse chart is backlit. Read it now that the generator is running.',
    'Click the Morse Chart in the Control Room. It spells the day signal: 3-1-4.',
  ],
  door: [
    'A steel door in the control room keeps the lamp room shut, and it has a keypad.',
    'The lamp-room door keypad takes the day signal from the morse chart.',
    'Click the Lamp-Room Door, type 314 on the keypad, and press Enter. Then click the door to climb up.',
  ],
  bulb: [
    'The lamp cannot shine without glass. A spare sleeps somewhere dry in the hut.',
    'Open the supply crate in the Dock Hut and take the spare bulb to the lamp.',
    'In the Lamp Room, select the Spare Bulb in your inventory and use it on the Signal Lamp.',
  ],
  signal: [
    'The lamp must point at the channel before its flash means anything.',
    'Crank the lamp toward the channel markers, then pull the signal lever.',
    'Click the Aiming Crank to aim at the channel, then click the Signal Lever to flash the Kestrel clear of the reef.',
  ],
};

const HINT_COSTS = [15, 30, 60];

export function makeSeededRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGameState(seed) {
  return {
    seed: seed >>> 0 || 20261207,
    scene: 'hut',
    charX: 300,
    charTargetX: 300,
    charFacing: 1,
    walking: false,
    pendingAction: null,
    inventory: [],
    selectedItem: null,
    flags: {
      crateOpen: false,
      fuseBoxOpen: false,
      fuseInstalled: false,
      powerOn: false,
      codeKnown: false,
      lampDoorOpen: false,
      bulbInstalled: false,
      lampAimed: false,
      signalSent: false,
      metMara: false,
      pingedMara: false,
    },
    examined: [],
    speaker: 'Keeper',
    text: 'Storm night, tide rising, lamp dark. The Kestrel makes for the reef channel before dawn — and I am the whole signal station.',
    lastEvent: 'start',
    lastOk: true,
    keypadOpen: false,
    keypadBuffer: '',
    keypadAttempts: 0,
    elapsedSec: 0,
    hintTier: 0,
    hintObjectiveId: 'gear',
    hintCount: 0,
    hintPenalty: 0,
    wrongUses: 0,
    catTalks: 0,
    radioTalks: 0,
    won: false,
    winElapsedSec: 0,
  };
}

export function cloneGameState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function hotspotById(sceneId, hotspotId) {
  return (HOTSPOTS[sceneId] || []).find((h) => h.id === hotspotId) || null;
}

export function hotspotsInScene(state) {
  return HOTSPOTS[state.scene] || [];
}

export function hasItem(state, itemId) {
  return state.inventory.includes(itemId);
}

export function markExamined(state, hotspotId) {
  if (!state.examined.includes(hotspotId)) state.examined.push(hotspotId);
}

export function examineCompleteness(state) {
  return state.examined.length / EXAMINE_TOTAL;
}

export function computeObjectives(state) {
  const done = {
    gear: hasItem(state, 'lantern') && hasItem(state, 'wrench'),
    power: state.flags.powerOn,
    code: state.flags.codeKnown,
    door: state.flags.lampDoorOpen,
    bulb: state.flags.bulbInstalled,
    signal: state.flags.signalSent,
  };
  return OBJECTIVES.map((o) => ({ id: o.id, label: o.label, done: !!done[o.id] }));
}

export function currentObjectiveId(state) {
  const list = computeObjectives(state);
  const open = list.find((o) => !o.done);
  return open ? open.id : 'signal';
}

export function computeScore(state) {
  const examineBonus = state.examined.length * 8;
  const timePenalty = Math.min(300, Math.floor(state.elapsedSec / 6));
  const wrongPenalty = Math.min(100, state.wrongUses * 5);
  const winBonus = state.won ? 300 : 0;
  const raw = 1000 + examineBonus + winBonus - timePenalty - state.hintPenalty - wrongPenalty;
  return Math.max(0, raw);
}

export function freighterEtaSeconds(state) {
  return Math.max(0, FREIGHTER_ETA_SECONDS - state.elapsedSec);
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

function say(state, speaker, text, event) {
  state.speaker = speaker;
  state.text = text;
  state.lastEvent = event || 'say';
  state.lastOk = true;
  return { ok: true, speaker, text, event: state.lastEvent };
}

function refuse(state, speaker, text, event) {
  state.speaker = speaker;
  state.text = text;
  state.lastEvent = event || 'refuse';
  state.lastOk = false;
  return { ok: false, speaker, text, event: state.lastEvent };
}

function giveItem(state, itemId) {
  if (!hasItem(state, itemId)) state.inventory.push(itemId);
}

function takeItem(state, itemId) {
  state.inventory = state.inventory.filter((id) => id !== itemId);
  if (state.selectedItem === itemId) state.selectedItem = null;
}

function goToScene(state, sceneId, speaker, text, event) {
  state.scene = sceneId;
  state.charX = SCENES[sceneId].entryX;
  state.charTargetX = state.charX;
  state.walking = false;
  state.pendingAction = null;
  state.keypadOpen = false;
  state.keypadBuffer = '';
  return say(state, speaker, text, event);
}

export function describeHotspotHover(state, hotspot) {
  if (!hotspot) return '';
  if (state.selectedItem && ITEMS[state.selectedItem]) {
    return 'Use ' + ITEMS[state.selectedItem].name + ' on ' + hotspot.name;
  }
  return hotspotVerb(state, hotspot) + ' ' + hotspot.name;
}

export function hotspotVerb(state, hotspot) {
  const f = state.flags;
  switch (hotspot.id) {
    case 'workbench': return hasItem(state, 'wrench') ? 'Examine' : 'Search';
    case 'lanternHook': return hasItem(state, 'lantern') ? 'Examine' : 'Take';
    case 'crate':
      if (hasItem(state, 'bulb') || f.bulbInstalled) return 'Examine';
      return f.crateOpen ? 'Take from' : 'Open';
    case 'fuseBox':
      if (!f.fuseBoxOpen) return 'Examine';
      return hasItem(state, 'fuse') || f.fuseInstalled ? 'Examine' : 'Take from';
    case 'generator':
      if (f.powerOn) return 'Examine';
      return f.fuseInstalled ? 'Start' : 'Examine';
    case 'morseChart': return f.codeKnown ? 'Examine' : 'Read';
    case 'lampDoor': return f.lampDoorOpen ? 'Climb through' : 'Use keypad on';
    case 'lampHousing': return f.bulbInstalled ? 'Examine' : 'Examine';
    case 'crank': return f.lampAimed ? 'Examine' : 'Crank';
    case 'signalLever': return 'Pull';
    case 'radio': return f.powerOn ? 'Talk to' : 'Examine';
    case 'cat': return 'Talk to';
    default: return hotspot.verb;
  }
}

export function hotspotLooksUsable(state, hotspot) {
  const f = state.flags;
  switch (hotspot.id) {
    case 'workbench': return !hasItem(state, 'wrench');
    case 'lanternHook': return !hasItem(state, 'lantern');
    case 'crate': return !hasItem(state, 'bulb') && !f.bulbInstalled;
    case 'fuseBox': return !f.fuseInstalled;
    case 'generator': return !f.powerOn;
    case 'morseChart': return f.powerOn && !f.codeKnown;
    case 'lampDoor': return !f.lampDoorOpen;
    case 'lampHousing': return !f.bulbInstalled;
    case 'crank': return f.bulbInstalled && !f.lampAimed;
    case 'signalLever': return f.bulbInstalled && f.lampAimed && !f.signalSent;
    case 'radio': return f.powerOn;
    default: return false;
  }
}

function examineCat(state) {
  state.catTalks += 1;
  const f = state.flags;
  if (f.signalSent) {
    return say(state, 'Biscuit', 'Biscuit watches the dawn like he ordered it. He remembers the flash, the ship turning — all of it. "Mrrp," he says, which is cat for well done.', 'cat-win');
  }
  if (f.lampDoorOpen) {
    return say(state, 'Biscuit', 'Biscuit butts his head against my boot. He heard the lamp-room door click open upstairs. He remembers every sound this station makes.', 'cat-door');
  }
  if (f.powerOn) {
    return say(state, 'Biscuit', 'Biscuit\'s ears swivel toward the humming generator. He remembers when the lights came back — he was sitting in the dark with me, and now he is not.', 'cat-power');
  }
  if (hasItem(state, 'wrench')) {
    return say(state, 'Biscuit', 'Biscuit inspects the wrench, then sits down facing the control-room door, like a supervisor. He remembers I took the tool. He approves of tools.', 'cat-wrench');
  }
  if (state.catTalks > 1) {
    return say(state, 'Biscuit', 'Biscuit blinks slowly. He has seen storms before. He has not seen this one, and neither have I.', 'cat-again');
  }
  return say(state, 'Biscuit', 'Biscuit the station cat regards the storm through the window. "Mrrp." He has seen worse weather. He has not seen a darker lamp.', 'cat-first');
}

function examineRadio(state) {
  const f = state.flags;
  if (!f.powerOn) {
    return say(state, 'Keeper', 'The harbor radio is dead glass and static. No power, no Mara. The generator comes first.', 'radio-dead');
  }
  state.radioTalks += 1;
  if (!f.metMara) {
    f.metMara = true;
    return say(state, 'Mara (radio)', '—ignal station, this is Harbor Mara. Keeper, the Kestrel is making for the reef channel and your lamp is dark. Tell me that light is coming back.', 'mara-first');
  }
  if (f.signalSent) {
    return say(state, 'Mara (radio)', 'Kestrel is turning, keeper! Clear of the reef with room to spare. You lit the way home. Dawn is yours.', 'mara-win');
  }
  if (f.bulbInstalled && !f.lampAimed) {
    return say(state, 'Mara (radio)', 'Bulb is in? Good — I remember you swearing at that fuse box. Now crank the lamp onto the channel markers, then flash her.', 'mara-bulb');
  }
  if (f.lampDoorOpen) {
    return say(state, 'Mara (radio)', 'Lamp room open — 314 did it. Fit that spare bulb, aim at the channel, and give the Kestrel a light to steer by.', 'mara-door');
  }
  if (f.codeKnown) {
    return say(state, 'Mara (radio)', 'Three-one-four, that is today\'s signal. The lamp-room door is yours, keeper. Kestrel is closer than I would like.', 'mara-code');
  }
  if (state.radioTalks > 2) {
    return say(state, 'Mara (radio)', 'Still with you, keeper. Power is back — now read that backlit morse chart by the radio desk. It carries today\'s door signal.', 'mara-again');
  }
  return say(state, 'Mara (radio)', 'Power suits you, keeper. The morse chart should be lit now — read me today\'s signal off it, and mind the tide on the stairs.', 'mara-power');
}

function clickHutHotspot(state, id) {
  const f = state.flags;
  switch (id) {
    case 'doorControl':
      return goToScene(state, 'control', 'Keeper', 'The control room smells of brine and hot dust. The stairwell below is already underwater.', 'go-control');
    case 'workbench':
      if (!hasItem(state, 'wrench')) {
        giveItem(state, 'wrench');
        return say(state, 'Keeper', 'Under a coil of wire: the heavy spanner. Fuse-box bolts are exactly its size. Taken.', 'take-wrench');
      }
      return say(state, 'Keeper', 'Wire, screws, a tide table for last month. The wrench was the treasure here.', 'examine-workbench');
    case 'lanternHook':
      if (!hasItem(state, 'lantern')) {
        giveItem(state, 'lantern');
        return say(state, 'Keeper', 'The storm lantern, already lit. With this, the dark control room is workable. Taken.', 'take-lantern');
      }
      return say(state, 'Keeper', 'An empty hook, still swinging a little. The lantern is in my hand, where it belongs.', 'examine-hook');
    case 'tideGauge':
      return say(state, 'Keeper', 'Tide gauge: 2.7 metres and climbing. The reef is awash and invisible — exactly why the Kestrel needs our lamp tonight.', 'examine-gauge');
    case 'logbook':
      return say(state, 'Keeper', 'Logbook, last entry in my own hand: "Kestrel due before dawn. Lamp-door lock set to the day signal on the morse chart." Past me was thorough. Present me is grateful.', 'examine-logbook');
    case 'cat':
      return examineCat(state);
    case 'crate':
      if (f.bulbInstalled || hasItem(state, 'bulb')) {
        return say(state, 'Keeper', 'Cork sleeves and packing straw. The spare bulb was the only useful thing in the crate.', 'examine-crate');
      }
      if (!f.crateOpen) {
        f.crateOpen = true;
        return say(state, 'Keeper', 'The crate lid sticks, then gives. Inside, nested in cork: a spare signal-lamp bulb.', 'open-crate');
      }
      giveItem(state, 'bulb');
      return say(state, 'Keeper', 'Spare bulb, unbroken, in its cork sleeve. The lamp upstairs is waiting for exactly this. Taken.', 'take-bulb');
    case 'window':
      return say(state, 'Keeper', 'Rain needling the glass. Far out, the Kestrel\'s running lights — small, patient, and pointed at a reef she cannot see.', 'examine-window');
    default:
      return refuse(state, 'Keeper', 'Nothing answers there.', 'unknown');
  }
}

function clickControlHotspot(state, id) {
  const f = state.flags;
  const lit = hasItem(state, 'lantern') || f.powerOn;
  switch (id) {
    case 'doorHut':
      return goToScene(state, 'hut', 'Keeper', 'Back in the hut. Biscuit has not moved. The storm has not either.', 'go-hut');
    case 'floodedStairs':
      return say(state, 'Keeper', 'The lower level is a black mirror of seawater. Stores, spare cable, the old bunk — the tide has them all. Everything I need tonight is up here.', 'examine-stairs');
    case 'fuseBox':
      if (!lit) {
        return refuse(state, 'Keeper', 'The fuse box is a grey shape in the dark. I will not work on live fittings by touch — I need the lantern from the hut.', 'fuse-dark');
      }
      if (!f.fuseBoxOpen) {
        return say(state, 'Keeper', 'The fuse box is bolted shut with four salt-crusted bolts. This is a job for the wrench from the workbench. Select the wrench, then use it here.', 'examine-fusebox');
      }
      if (!f.fuseInstalled && !hasItem(state, 'fuse')) {
        giveItem(state, 'fuse');
        return say(state, 'Keeper', 'Inside: one fat ceramic fuse, unbroken. The generator socket is the same fat shape. Taken.', 'take-fuse');
      }
      return say(state, 'Keeper', 'An empty fuse clip and a scorch mark shaped like a small, bad decision. The fuse is already out.', 'examine-fusebox-open');
    case 'generator':
      if (!lit) {
        return refuse(state, 'Keeper', 'The generator is a dark bulk I can hear dripping on. Lantern first — the hut hook has one.', 'gen-dark');
      }
      if (f.powerOn) {
        return say(state, 'Keeper', 'The generator hums steady and warm. Gauges alive, radio alive, chart lit. The station is a station again.', 'examine-generator-on');
      }
      if (f.fuseInstalled) {
        f.powerOn = true;
        return say(state, 'Mara (radio)', 'The starter catches — lights bloom across the panels! And the radio crackles: "—ignal station, this is Harbor Mara. Tell me that light is coming back."', 'power-on');
      }
      return say(state, 'Keeper', 'The generator\'s fuse socket gapes empty. No fuse, no power. The fuse box on the wall should hold one — if I can open it.', 'examine-generator');
    case 'gauges':
      if (!f.powerOn) {
        return say(state, 'Keeper', lit ? 'Dead needles at rest. The gauges will wake with the generator — if the generator wakes.' : 'Glass circles in the dark. Even the gauges are asleep without power.', 'examine-gauges');
      }
      return say(state, 'Keeper', 'Needles up and steady: output strong, fuel good for hours. The tide repeater still says rising. The reef is not getting safer.', 'examine-gauges-on');
    case 'radio':
      return examineRadio(state);
    case 'morseChart':
      if (!f.powerOn) {
        return refuse(state, 'Keeper', 'The morse chart is a backlit panel, and without power it is just frosted glass. Restore the generator and it will spell today\'s signal.', 'chart-dark');
      }
      if (!f.codeKnown) {
        f.codeKnown = true;
        giveItem(state, 'morseNote');
        return say(state, 'Keeper', 'Lit at last: rows of dots and dashes, and today\'s signal picked out in amber — 3-1-4. The lamp-door code. I copy it onto a note.', 'read-chart');
      }
      return say(state, 'Keeper', 'The chart glows steady: today\'s signal, 3-1-4, amber among the rows. My note in the inventory says the same.', 'examine-chart');
    case 'telegraph':
      if (!f.powerOn) {
        return say(state, 'Keeper', 'A brass telegraph key on a dead line. Without power it clicks for nobody.', 'examine-telegraph');
      }
      if (!f.pingedMara) {
        f.pingedMara = true;
        return say(state, 'Mara (radio)', 'I tap out STATION AWAKE. A breath later Mara answers by radio: "Copy that, keeper. Now give my ship a light."', 'ping-mara');
      }
      return say(state, 'Keeper', 'The key is warm from use. Mara has the message; the lamp is the message that matters now.', 'examine-telegraph-on');
    case 'lampDoor':
      if (f.lampDoorOpen) {
        return goToScene(state, 'lamp', 'Keeper', 'Up the iron stair to the lamp room. The great lens waits in the dark, and the sea is loud through the glass.', 'go-lamp');
      }
      state.keypadOpen = true;
      state.keypadBuffer = '';
      if (!f.codeKnown) {
        return say(state, 'Keeper', 'A steel door with a three-dial keypad. The lock is set to the day signal — which I have not read yet. The morse chart holds it, once it is lit.', 'keypad-unknown');
      }
      return say(state, 'Keeper', 'The keypad wakes. Today\'s signal from the chart: 3-1-4. Type it and press Enter.', 'keypad-open');
    default:
      return refuse(state, 'Keeper', 'Nothing answers there.', 'unknown');
  }
}

function clickLampHotspot(state, id) {
  const f = state.flags;
  switch (id) {
    case 'doorControlBack':
      return goToScene(state, 'control', 'Keeper', 'Down to the control room. The generator hum follows me like a held note.', 'go-control-back');
    case 'lensCabinet':
      return say(state, 'Keeper', 'Lens cloth, polish, and a spare wick from the oil-lamp years. The great lens itself is clean — the bulb is the missing piece.', 'examine-cabinet');
    case 'telescope':
      return say(state, 'Keeper', 'Through the telescope the Kestrel is suddenly close: white water at her bow, running lights steady, reef somewhere ahead of her in the dark. No time to waste.', 'examine-telescope');
    case 'slate':
      return say(state, 'Keeper', 'The keeper slate, chalked by the keeper before me: "Aim at the channel markers. Flash three, pause, flash three. Ships read patience as a promise."', 'examine-slate');
    case 'lampHousing':
      if (!f.bulbInstalled) {
        return say(state, 'Keeper', 'The great Fresnel lens, ring within ring of glass — and an empty socket at its heart. It needs the spare bulb from the hut crate. Select the bulb, then use it here.', 'examine-lamp');
      }
      return say(state, 'Keeper', 'The new bulb burns steady inside the lens, throwing a clean beam. ' + (f.lampAimed ? 'Aimed at the channel markers. The lever is next.' : 'Now the crank must aim it at the channel.'), 'examine-lamp-lit');
    case 'crank':
      if (!f.lampAimed) {
        f.lampAimed = true;
        return say(state, 'Keeper', 'The crank turns with a deep, oiled clunk. The whole lamp carriage swings — and settles pointing straight at the channel markers. ' + (f.bulbInstalled ? 'Now the signal lever.' : 'Aimed, but dark: the bulb still has to go in.'), 'aim-lamp');
      }
      return say(state, 'Keeper', 'The lamp sits true on the channel markers. One more crank would only spoil the aim.', 'examine-crank');
    case 'signalLever':
      if (!f.bulbInstalled) {
        return refuse(state, 'Keeper', 'I pull the lever and the dark lamp clicks, empty. No bulb, no signal. The spare is in the hut crate.', 'lever-nobulb');
      }
      if (!f.lampAimed) {
        return refuse(state, 'Keeper', 'The beam sweeps the cliff face — a fine light for nobody. Crank the lamp onto the channel markers first.', 'lever-noaim');
      }
      f.signalSent = true;
      state.won = true;
      state.winElapsedSec = state.elapsedSec;
      return say(state, 'Mara (radio)', 'Three flashes, a pause, three flashes — and far out, the Kestrel\'s lights swing wide of the reef! Mara: "She is turning, keeper! Clear water! You lit the way home."', 'signal-sent');
    case 'railingView':
      return say(state, 'Keeper', 'White water combs the reef below. Beyond it, the channel — dark, narrow, and the only road home for the Kestrel tonight.', 'examine-view');
    default:
      return refuse(state, 'Keeper', 'Nothing answers there.', 'unknown');
  }
}

export function noteObjectiveProgress(state) {
  const objectiveId = currentObjectiveId(state);
  if (objectiveId !== state.hintObjectiveId) {
    state.hintObjectiveId = objectiveId;
    state.hintTier = 0;
  }
}

export function clickHotspotNow(state, hotspotId) {
  markExamined(state, hotspotId);
  state.selectedItem = null;
  let result;
  if (state.scene === 'hut') result = clickHutHotspot(state, hotspotId);
  else if (state.scene === 'control') result = clickControlHotspot(state, hotspotId);
  else result = clickLampHotspot(state, hotspotId);
  noteObjectiveProgress(state);
  return result;
}

const WRONG_USE_LINES = {
  'wrench:generator': 'The generator bolts are finger-tight already. The empty fuse socket is the problem, not the bolts.',
  'wrench:lampHousing': 'I am not taking a spanner to the great lens. The lamp needs a bulb, not a beating.',
  'wrench:crate': 'The crate lid is wood and stubbornness. Hands will open it; the wrench would only splinter it.',
  'fuse:fuseBox': 'Putting the fuse back where it came from helps nobody. The generator socket is the hungry one.',
  'fuse:lampHousing': 'A fuse in the lamp socket? The lens wants a bulb — big glass, not ceramic.',
  'bulb:fuseBox': 'The bulb will not fit the fuse clips, and forcing it would end both. Bulbs belong in lamps.',
  'bulb:generator': 'The generator does not take bulbs. It takes the ceramic fuse, and then a pull of its starter.',
  'lantern:fuseBox': 'Holding the lantern closer shows the bolts clearly — four of them, wrench-sized. Light plus tool, in that order.',
  'lantern:generator': 'The lantern shows the empty fuse socket plainly. What the generator wants is the fuse itself.',
  'lantern:morseChart': 'Lantern light slides off the frosted panel. The chart is backlit — it needs the generator, not a candle.',
  'morseNote:lampDoor': 'Waving the note at the door does nothing. The keypad wants the digits typed: click the door and enter 3-1-4.',
  'wrench:radio': 'Mara would object to me dismantling her voice. The radio needs power, not tools.',
  'fuse:radio': 'The radio has no fuse socket I can reach. The generator is the one starving for this.',
};

export function useItemOnHotspotNow(state, itemId, hotspotId) {
  const f = state.flags;
  markExamined(state, hotspotId);
  state.selectedItem = null;
  if (!hasItem(state, itemId)) {
    return refuse(state, 'Keeper', 'I am not carrying that.', 'use-missing');
  }
  if (itemId === 'wrench' && hotspotId === 'fuseBox') {
    if (!hasItem(state, 'lantern') && !f.powerOn) {
      state.wrongUses += 1;
      return refuse(state, 'Keeper', 'Wrench in the dark, on live fittings? No. The storm lantern from the hut hook first — then I can see the bolts.', 'fuse-needs-light');
    }
    if (f.fuseBoxOpen) {
      return say(state, 'Keeper', 'The fuse box is already open. The bolts have surrendered.', 'fusebox-already');
    }
    f.fuseBoxOpen = true;
    return say(state, 'Keeper', 'Four bolts, four turns of the spanner — and the fuse-box door swings open on a fat ceramic fuse.', 'open-fusebox');
  }
  if (itemId === 'fuse' && hotspotId === 'generator') {
    if (!hasItem(state, 'lantern') && !f.powerOn) {
      state.wrongUses += 1;
      return refuse(state, 'Keeper', 'Fitting a fuse by touch in the dark is how keepers become stories. Lantern first.', 'gen-needs-light');
    }
    if (f.fuseInstalled) {
      return say(state, 'Keeper', 'The fuse is already seated. The starter lever is the next move — click the generator.', 'fuse-already');
    }
    takeItem(state, 'fuse');
    f.fuseInstalled = true;
    return say(state, 'Keeper', 'The ceramic fuse seats with a solid thunk. Now the starter: click the generator and pull.', 'install-fuse');
  }
  if (itemId === 'bulb' && hotspotId === 'lampHousing') {
    takeItem(state, 'bulb');
    f.bulbInstalled = true;
    return say(state, 'Keeper', 'The spare bulb turns home in the socket — and the lens blooms with light. Now aim it: the crank, then the lever.', 'install-bulb');
  }
  if (itemId === 'morseNote' && hotspotId === 'morseChart') {
    return say(state, 'Keeper', 'My note matches the chart exactly: 3-1-4. The keypad on the lamp-room door is where these digits earn their keep.', 'note-chart');
  }
  state.wrongUses += 1;
  const specific = WRONG_USE_LINES[itemId + ':' + hotspotId];
  if (specific) return refuse(state, 'Keeper', specific, 'wrong-use');
  const itemName = ITEMS[itemId] ? ITEMS[itemId].name : itemId;
  const spot = hotspotById(state.scene, hotspotId);
  const spotName = spot ? spot.name : 'that';
  return refuse(state, 'Keeper', 'The ' + itemName + ' has no business with the ' + spotName + '. Think about what the station actually needs: light, power, the code, the bulb, the aim.', 'wrong-use-generic');
}

export function examineInventoryItem(state, itemId) {
  if (!hasItem(state, itemId) || !ITEMS[itemId]) {
    return refuse(state, 'Keeper', 'Nothing to examine there.', 'examine-missing');
  }
  return say(state, 'Keeper', ITEMS[itemId].examine, 'examine-item');
}

export function requestHint(state) {
  noteObjectiveProgress(state);
  const objectiveId = currentObjectiveId(state);
  if (state.won) {
    return say(state, 'Keeper', 'The Kestrel is safe and the lamp is lit. No hint outshines that.', 'hint-won');
  }
  const tier = Math.min(2, state.hintTier);
  state.hintTier = Math.min(3, state.hintTier + 1);
  state.hintCount += 1;
  state.hintPenalty += HINT_COSTS[tier];
  const lines = HINTS[objectiveId] || HINTS.gear;
  const labels = ['A nudge', 'A direction', 'The plain steps'];
  return say(state, 'Hint — ' + labels[tier], lines[tier], 'hint-' + tier);
}

export function pressKeypadDigit(state, digit) {
  if (!state.keypadOpen) return refuse(state, 'Keeper', 'No keypad is open.', 'keypad-closed');
  if (!/^[0-9]$/.test(String(digit))) return refuse(state, 'Keeper', 'That is not a keypad digit.', 'keypad-bad');
  if (state.keypadBuffer.length >= 3) {
    return refuse(state, 'Keeper', 'Three dials, three digits. Enter them, or clear and start again.', 'keypad-full');
  }
  state.keypadBuffer += String(digit);
  return say(state, 'Keeper', 'The dial clicks to ' + state.keypadBuffer.split('').join('-') + '.', 'keypad-digit');
}

export function clearKeypad(state) {
  if (!state.keypadOpen) return refuse(state, 'Keeper', 'No keypad is open.', 'keypad-closed');
  state.keypadBuffer = '';
  return say(state, 'Keeper', 'Dials reset to blank. The chart\'s signal, once more: think before typing.', 'keypad-clear');
}

export function closeKeypad(state) {
  state.keypadOpen = false;
  state.keypadBuffer = '';
  return say(state, 'Keeper', 'I step back from the keypad. The door waits; so does the ship.', 'keypad-close');
}

export function submitKeypadCode(state) {
  if (!state.keypadOpen) return refuse(state, 'Keeper', 'No keypad is open.', 'keypad-closed');
  if (state.keypadBuffer.length < 3) {
    return refuse(state, 'Keeper', 'The lock wants all three dials set. ' + state.keypadBuffer.length + ' of 3 so far.', 'keypad-short');
  }
  state.keypadAttempts += 1;
  if (state.keypadBuffer === LAMP_DOOR_CODE && state.flags.codeKnown) {
    state.flags.lampDoorOpen = true;
    state.keypadOpen = false;
    state.keypadBuffer = '';
    return say(state, 'Mara (radio)', 'Click — thunk. The lamp-room door swings open! Mara, delighted: "Three-one-four! Up you go, keeper. Mind the iron stair." Click the door to climb.', 'door-open');
  }
  if (state.keypadBuffer === LAMP_DOOR_CODE && !state.flags.codeKnown) {
    state.keypadBuffer = '';
    return refuse(state, 'Keeper', 'The dials turn freely and refuse to catch. This lock is set to the day signal, and I have not read it yet. Power first, then the lit morse chart.', 'keypad-unread');
  }
  state.keypadBuffer = '';
  return refuse(state, 'Keeper', 'A flat buzz. Wrong signal. The lock resets — read the day signal off the lit morse chart and type exactly that.', 'keypad-wrong');
}

export function startWalkingTo(state, targetX, pendingAction) {
  const clamped = Math.max(30, Math.min(LAYOUT.scene.w - 30, targetX));
  state.charTargetX = clamped;
  state.pendingAction = pendingAction || null;
  if (!state.pendingAction) state.lastOk = true;
  state.charFacing = clamped >= state.charX ? 1 : -1;
  state.walking = Math.abs(clamped - state.charX) > 4;
  if (!state.walking) {
    state.charX = clamped;
    const pending = state.pendingAction;
    state.pendingAction = null;
    if (pending) return executePendingAction(state, pending);
  }
  return { ok: true, speaker: state.speaker, text: state.text, event: 'walk' };
}

export function executePendingAction(state, pending) {
  if (!pending) return { ok: true, speaker: state.speaker, text: state.text, event: 'none' };
  let result;
  if (pending.type === 'click') result = clickHotspotNow(state, pending.hotspotId);
  else if (pending.type === 'use') result = useItemOnHotspotNow(state, pending.itemId, pending.hotspotId);
  else result = { ok: true, speaker: state.speaker, text: state.text, event: 'none' };
  noteObjectiveProgress(state);
  return result;
}

export function tickGame(state, dtSeconds) {
  const dt = Math.max(0, Math.min(0.25, dtSeconds || 0));
  if (!state.won) state.elapsedSec += dt;
  if (state.walking) {
    const step = LAYOUT.walkSpeed * dt;
    const dx = state.charTargetX - state.charX;
    if (Math.abs(dx) <= step) {
      state.charX = state.charTargetX;
      state.walking = false;
      const pending = state.pendingAction;
      state.pendingAction = null;
      if (pending) executePendingAction(state, pending);
    } else {
      state.charX += Math.sign(dx) * step;
      state.charFacing = dx >= 0 ? 1 : -1;
    }
  }
  return state;
}

export function settleWalking(state) {
  let guard = 0;
  while (state.walking && guard < 400) {
    tickGame(state, 0.05);
    guard += 1;
  }
  return state;
}

export function applyPlayerAction(state, action) {
  if (!action || !action.type) return refuse(state, 'Keeper', 'Nothing happens.', 'bad-action');
  switch (action.type) {
    case 'clickHotspot': {
      if (state.keypadOpen) return refuse(state, 'Keeper', 'The keypad is open. Finish the code, clear it, or close it first.', 'keypad-open');
      const spot = hotspotById(state.scene, action.hotspotId);
      if (!spot) return refuse(state, 'Keeper', 'That is not here.', 'bad-hotspot');
      if (state.selectedItem) {
        const itemId = state.selectedItem;
        return startWalkingTo(state, spot.standX, { type: 'use', itemId, hotspotId: spot.id });
      }
      return startWalkingTo(state, spot.standX, { type: 'click', hotspotId: spot.id });
    }
    case 'useItemOn': {
      const spot = hotspotById(state.scene, action.hotspotId);
      if (!spot) return refuse(state, 'Keeper', 'That is not here.', 'bad-hotspot');
      return startWalkingTo(state, spot.standX, { type: 'use', itemId: action.itemId, hotspotId: spot.id });
    }
    case 'selectItem': {
      if (!hasItem(state, action.itemId)) return refuse(state, 'Keeper', 'I am not carrying that.', 'select-missing');
      state.selectedItem = state.selectedItem === action.itemId ? null : action.itemId;
      if (state.selectedItem) {
        return say(state, 'Keeper', ITEMS[action.itemId].name + ' in hand. Now click what it should be used on — or click it again to put it away.', 'select-item');
      }
      return say(state, 'Keeper', 'Put away. Hands free, head clear.', 'deselect-item');
    }
    case 'examineItem':
      return examineInventoryItem(state, action.itemId);
    case 'walkTo':
      return startWalkingTo(state, action.x, null);
    case 'hint':
      return requestHint(state);
    case 'keypadDigit':
      return pressKeypadDigit(state, action.digit);
    case 'keypadClear':
      return clearKeypad(state);
    case 'keypadClose':
      return closeKeypad(state);
    case 'keypadEnter': {
      const result = submitKeypadCode(state);
      noteObjectiveProgress(state);
      return result;
    }
    case 'tick':
      tickGame(state, action.seconds);
      return { ok: true, speaker: state.speaker, text: state.text, event: 'tick' };
    default:
      return refuse(state, 'Keeper', 'Nothing happens.', 'bad-action');
  }
}

export function actAndSettle(state, action) {
  applyPlayerAction(state, action);
  settleWalking(state);
  return { ok: state.lastOk !== false, speaker: state.speaker, text: state.text, event: state.lastEvent };
}

// The canonical walkthrough, shared by the test suite and the screenshot
// staging so every staged frame is reached by playing the real rules.
export const SOLUTION_ACTIONS = [
  { type: 'clickHotspot', hotspotId: 'lanternHook' },
  { type: 'clickHotspot', hotspotId: 'workbench' },
  { type: 'clickHotspot', hotspotId: 'tideGauge' },
  { type: 'clickHotspot', hotspotId: 'logbook' },
  { type: 'clickHotspot', hotspotId: 'crate' },
  { type: 'clickHotspot', hotspotId: 'crate' },
  { type: 'clickHotspot', hotspotId: 'doorControl' },
  { type: 'useItemOn', itemId: 'wrench', hotspotId: 'fuseBox' },
  { type: 'clickHotspot', hotspotId: 'fuseBox' },
  { type: 'useItemOn', itemId: 'fuse', hotspotId: 'generator' },
  { type: 'clickHotspot', hotspotId: 'generator' },
  { type: 'clickHotspot', hotspotId: 'radio' },
  { type: 'clickHotspot', hotspotId: 'morseChart' },
  { type: 'clickHotspot', hotspotId: 'lampDoor' },
  { type: 'keypadDigit', digit: '3' },
  { type: 'keypadDigit', digit: '1' },
  { type: 'keypadDigit', digit: '4' },
  { type: 'keypadEnter' },
  { type: 'clickHotspot', hotspotId: 'lampDoor' },
  { type: 'useItemOn', itemId: 'bulb', hotspotId: 'lampHousing' },
  { type: 'clickHotspot', hotspotId: 'crank' },
  { type: 'clickHotspot', hotspotId: 'signalLever' },
];

export function playSolution(state, count) {
  const n = count === undefined ? SOLUTION_ACTIONS.length : Math.min(count, SOLUTION_ACTIONS.length);
  for (let i = 0; i < n; i++) actAndSettle(state, SOLUTION_ACTIONS[i]);
  return state;
}

export function abstractStateKey(state) {
  const f = state.flags;
  return [
    state.scene,
    state.inventory.slice().sort().join(','),
    f.crateOpen ? 1 : 0,
    f.fuseBoxOpen ? 1 : 0,
    f.fuseInstalled ? 1 : 0,
    f.powerOn ? 1 : 0,
    f.codeKnown ? 1 : 0,
    f.lampDoorOpen ? 1 : 0,
    f.bulbInstalled ? 1 : 0,
    f.lampAimed ? 1 : 0,
    f.signalSent ? 1 : 0,
    state.keypadOpen ? state.keypadBuffer : '-',
  ].join('|');
}
