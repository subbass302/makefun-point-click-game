[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/subbass302/makefun-point-click-game/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/subbass302/makefun-point-click-game/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

# Salt & Signal — The Sunken Signal Station

A point-and-click rescue game for the make.fun contest "Make the best point and
click game".

**The hook:** every puzzle is solved from the story, and the station remembers.
On a storm night at a sinking signal station, the tide has flooded the lower
level, the signal lamp is dark, and the freighter MV Kestrel is making for the
reef channel before dawn. Harbor Mara on the radio and Biscuit the station cat
both notice what you have done — talk to them again after each breakthrough and
they answer differently. Nothing can be lost or spent, the Kestrel's ETA is
pressure rather than a death clock, and a graded hint button guarantees the
watch can always be finished.

## How to play

1. **Point and click:** click anything that sparkles gold — the raincoated
   keeper walks over at once and acts. The label by your cursor always names
   the verb and the target ("Use Wrench on Fuse Box"), so you know what will
   answer back. Click the floor to walk; arrow keys walk too, and Enter uses
   the nearest hotspot.
2. **Gather tools (Dock Hut):** take the storm lantern from its hook and the
   wrench from the workbench. Read the tide gauge (2.7 m and climbing) and the
   logbook, open the supply crate for the spare bulb, and consult Biscuit.
3. **Restore power (Control Room):** the dark room needs the lantern first.
   Use the wrench on the bolted fuse box, take the ceramic fuse, fit it in the
   generator, then click the generator to pull its starter. Panels bloom, the
   radio wakes, and Mara starts talking.
4. **Learn the code:** with power back, the backlit morse chart can be read —
   today's day signal is 3-1-4. Copy it, then type it on the lamp-room door
   keypad. Guessing the digits before reading the chart will not fool the lock.
5. **Light the lamp (Lamp Room):** fit the spare bulb in the great Fresnel
   lens, crank the lamp onto the channel markers, and pull the signal lever:
   three flashes, a pause, three flashes. The Kestrel turns clear of the reef
   as dawn breaks.
6. **Score:** examining the station (25 hotspots across three scenes) earns
   points; elapsed time, hints and wrong uses cost them. Hints come in three
   tiers per objective — a nudge, a direction, the plain steps — at 15/30/60
   points. Wrong item pairings always get a specific answer, never silence.

## Features

- Three painted scenes — Dock Hut, Control Room, Lamp Room — each with 8–9
  hotspots, foreground/midground/background layers, animated rain, harbour
  waves, a flooded stairwell, lantern light in the dark room, and the great
  lamp's sweeping beam. All art is drawn in code; there are no asset files.
- A walking keeper in a yellow raincoat who answers every click at once, a
  cursor label that names the verb and target, gold sparkles on usable
  hotspots, typewriter dialogue, and synthesized sound (pickups, the
  generator catching, keypad clicks, the signal).
- Two NPCs with memory: Mara's radio lines track every breakthrough (power,
  code, door, bulb, signal), and Biscuit's replies change after the wrench,
  the lights and the door.
- A complete interface in every frame: objectives checklist ticking off live,
  power/tide/ETA status, dialogue box with speaker plates, a six-slot
  inventory strip, hint/restart/help controls, timer and score.
- A seven-step story chain (lantern → wrench → fuse → generator → chart →
  keypad → bulb → crank → lever) with late-bulb backtracking and aim-before-
  bulb ordering both supported, plus optional lore (telegraph ping, telescope,
  keeper slate, lens cabinet) that rewards re-reading scenes.
- Fully playable with mouse, touch or keyboard; responsive from phone
  portrait to the 1280×480 stage; zero external requests; works offline.

## Repo layout

- `main.ts` — contest hand-in: copies `game/` and `screenshots/` to `/output`
  and writes `/output/dossier.json` via the vendored `buildDossier`.
- `serve.ts` — tiny static server for local play (`node serve.ts`, then open
  localhost:8080).
- `game/index.html` — page markup and screens (start, how-to, win).
- `game/src/logic.js` — pure game rules (no DOM): scenes and hotspots, items,
  the puzzle chain, walking, keypad, NPC dialogue, objectives, hints,
  scoring, and the canonical walkthrough. The same module drives the browser
  game, the screenshot staging, and the Node test suite.
- `game/src/render.js` — canvas rendering: the three painted scenes, the
  keeper and Biscuit, rain and waves, lantern and lamp light, objectives
  panel, dialogue box, inventory strip, and keypad overlay.
- `game/src/game.js` — input (mouse/touch/keyboard), screen flow, synthesized
  audio, typewriter dialogue, main loop.
- `game/src/shots.js` — screenshot scenes (`?shot=cover|hut|keypad|win&seed=N`),
  reached by playing the real rules forward, so each frame is a genuine game
  state and the same seed always gives the same frame.
- `game/src/main.js` — bootstrap: interactive play or staged screenshot mode.
- `game/src/style.css` — all styling.
- `screenshots/` — four real gameplay renders at 1280×480 (cover first: the
  powered control room with Mara on the radio and the morse chart lit).
- `shots.json` — the screenshot scene list.
- `vendor/makefun-game.ts` — contest toolkit library (verbatim).
- `LICENSE` — MIT.

## Run it

```
node serve.ts                      # play locally at localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in into out/
```

## How it was tested

- **Logic (Node):** 184 assertions, 0 failures — the canonical walkthrough
  wins; objective progression in order; the darkness gate (fuse box refuses
  work without the lantern); specific wrong-use feedback (wrench on generator,
  bulb on fuse box, lever without bulb or aim); the chart unreadable before
  power and the keypad refusing even correct digits before the chart is read;
  graded hints priced 15/30/60 and reset per objective; NPC memory (Biscuit
  and Mara change lines by stage); walking-then-acting; aim-before-bulb and
  late-bulb routes both win; determinism (identical runs, identical states);
  a 6,000-step seeded fuzz holding every invariant; and a breadth-first
  search over 30,076 abstract states proving the win is reachable and every
  reachable state can still reach it — zero dead ends, no soft-locks.
- **Browser (headless Chrome via CDP):** in-page playthrough reaches the win
  (lamp room, 14/25 examined on the direct route); a real mouse click walks
  the keeper to the lantern hook and takes the lantern; the H key requests a
  hint; 390×844 mobile viewport has no horizontal overflow; zero console
  errors; zero non-localhost requests; screenshot frames reproduce
  byte-identically across captures.
- **Gate checks:** game/ holds 7 files (105,702 bytes, index.html 3,947
  bytes); 4 screenshots, JPEG 1280×480, each under 256 KiB with distinct
  hashes; dossier.json is 616,587 bytes with 106,250 bytes of source text
  (all sources fit whole); two `main.ts` runs produce byte-identical output
  trees including `dossier.json`; every game script parses as an ES module.
