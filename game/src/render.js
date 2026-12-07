// Salt & Signal — canvas rendering.
//
// Everything is drawn in code: three painted scenes with foreground,
// midground and background layers, a raincoated keeper who walks between
// hotspots, storm rain and harbour waves, lantern light and the great lamp
// beam, and the full interface — objectives checklist, dialogue box,
// inventory strip, hint button and keypad. No image, font or library files:
// the same state and the same clock always paint the same frame, which is
// what makes the staged screenshots honest renders of the real game.

import {
  LAYOUT,
  ITEMS,
  SCENES,
  EXAMINE_TOTAL,
  computeObjectives,
  computeScore,
  currentObjectiveId,
  describeHotspotHover,
  formatClock,
  freighterEtaSeconds,
  hasItem,
  hotspotLooksUsable,
  hotspotsInScene,
  makeSeededRandom,
} from './logic.js';

const INK = '#e8f1f8';
const DIM = '#9db4c6';
const AMBER = '#ffb84d';
const TEAL = '#3fd0c9';
const PANEL = '#10202f';
const PANEL_LINE = '#2a4a63';

const rainRandom = makeSeededRandom(71007);
const RAIN_DROPS = [];
for (let i = 0; i < 90; i++) {
  RAIN_DROPS.push({ x: rainRandom(), y: rainRandom(), speed: 0.55 + rainRandom() * 0.8, len: 9 + rainRandom() * 12 });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panelBox(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || PANEL;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRain(ctx, x, y, w, h, time, alpha) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(190,220,245,' + alpha + ')';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const drop of RAIN_DROPS) {
    const rx = x + ((drop.x * w + time * 60) % w);
    const ry = y + ((drop.y * h + time * 320 * drop.speed) % h);
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 3, ry + drop.len);
  }
  ctx.stroke();
  ctx.restore();
}

function drawWaves(ctx, x, y, w, time, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const wx = x + (w / 24) * i;
      const wy = y + row * 9 + Math.sin(time * 2.1 + i * 0.7 + row * 1.7) * 3;
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
  }
}

function drawFreighter(ctx, cx, cy, scale, turned, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale * (turned ? -1 : 1), scale);
  ctx.fillStyle = '#0b1622';
  ctx.beginPath();
  ctx.moveTo(-58, 8);
  ctx.lineTo(58, 8);
  ctx.lineTo(44, 20);
  ctx.lineTo(-44, 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-34, -6, 20, 14);
  ctx.fillRect(-6, -12, 12, 20);
  ctx.fillRect(16, -4, 18, 12);
  ctx.fillStyle = '#ffd98a';
  const blink = Math.sin(time * 3) > -0.2 ? 1 : 0.35;
  ctx.globalAlpha = blink;
  ctx.fillRect(52, 2, 4, 4);
  ctx.globalAlpha = 1;
  ctx.fillRect(-30, -2, 3, 3);
  ctx.fillRect(-24, -2, 3, 3);
  ctx.fillRect(0, -8, 3, 3);
  ctx.fillRect(20, 0, 3, 3);
  ctx.restore();
  if (turned) {
    ctx.strokeStyle = 'rgba(220,240,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 40 * scale, cy + 20 * scale);
    ctx.quadraticCurveTo(cx + 90 * scale, cy + 30 * scale, cx + 130 * scale, cy + 16 * scale);
    ctx.stroke();
  }
}

function drawKeeperCharacter(ctx, state, time) {
  const scene = LAYOUT.scene;
  const cx = scene.x + state.charX;
  const floor = scene.y + LAYOUT.floorY + 34;
  const walking = state.walking;
  const bob = walking ? Math.abs(Math.sin(time * 11)) * 3 : Math.sin(time * 1.8) * 1;
  const legSwing = walking ? Math.sin(time * 11) * 7 : 0;
  const face = state.charFacing >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(cx, floor - bob);
  ctx.scale(face, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2 + bob, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2b3a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, -26);
  ctx.lineTo(-3 + legSwing, -4);
  ctx.moveTo(4, -26);
  ctx.lineTo(4 - legSwing, -4);
  ctx.stroke();
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath();
  ctx.moveTo(-13, -58);
  ctx.lineTo(13, -58);
  ctx.lineTo(16, -24);
  ctx.lineTo(-16, -24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d99a26';
  ctx.fillRect(-16, -30, 32, 4);
  ctx.strokeStyle = '#f2b63c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(10, -52);
  ctx.lineTo(19, -38);
  ctx.moveTo(-10, -52);
  ctx.lineTo(-16, -40);
  ctx.stroke();
  ctx.fillStyle = '#f6c177';
  ctx.beginPath();
  ctx.arc(1, -66, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath();
  ctx.arc(0, -69, 11, Math.PI * 0.95, Math.PI * 2.05);
  ctx.lineTo(9, -62);
  ctx.lineTo(-10, -62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#20303f';
  ctx.fillRect(5, -67, 3, 3);
  if (hasItem(state, 'lantern')) {
    ctx.fillStyle = '#6b4a1f';
    ctx.fillRect(16, -42, 10, 13);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(18, -39, 6, 7);
    const glow = ctx.createRadialGradient(21, -36, 2, 21, -36, 46);
    glow.addColorStop(0, 'rgba(255,205,110,0.5)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(21, -36, 46, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCat(ctx, x, y, time, alert) {
  ctx.save();
  ctx.translate(x, y);
  const tail = Math.sin(time * 2.4) * 4;
  ctx.fillStyle = '#26313d';
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(16, -8, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -15);
  ctx.lineTo(13, -22);
  ctx.lineTo(16, -15);
  ctx.moveTo(18, -15);
  ctx.lineTo(22, -21);
  ctx.lineTo(24, -14);
  ctx.fill();
  ctx.strokeStyle = '#26313d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.quadraticCurveTo(-30, -8, -26, -16 + tail);
  ctx.stroke();
  ctx.fillStyle = alert ? '#ffd98a' : '#9fd8c9';
  ctx.fillRect(17, -10, 3, 3);
  ctx.fillRect(22, -10, 3, 3);
  ctx.restore();
}

function drawHutScene(ctx, state, time) {
  const s = LAYOUT.scene;
  const wall = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
  wall.addColorStop(0, '#3a2d20');
  wall.addColorStop(1, '#241a12');
  ctx.fillStyle = wall;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + 24 + i * 22);
    ctx.lineTo(s.x + s.w, s.y + 24 + i * 22);
    ctx.stroke();
  }
  ctx.fillStyle = '#17100a';
  ctx.fillRect(s.x, s.y + 262, s.w, 38);
  ctx.strokeStyle = 'rgba(255,210,150,0.12)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x + 40 + i * 100, s.y + 262);
    ctx.lineTo(s.x + 20 + i * 100, s.y + 300);
    ctx.stroke();
  }
  const wx = s.x + 742;
  const wy = s.y + 36;
  const sky = ctx.createLinearGradient(wx, wy, wx, wy + 134);
  sky.addColorStop(0, '#12283f');
  sky.addColorStop(1, '#1d425f');
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, 156, 134);
  drawFreighter(ctx, wx + 96, wy + 92, 0.62, state.won, time);
  drawWaves(ctx, wx + 6, wy + 108, 144, time, 'rgba(150,210,240,0.55)');
  drawRain(ctx, wx, wy, 156, 134, time, 0.5);
  ctx.strokeStyle = '#0f0a06';
  ctx.lineWidth = 5;
  ctx.strokeRect(wx, wy, 156, 134);
  ctx.beginPath();
  ctx.moveTo(wx + 78, wy);
  ctx.lineTo(wx + 78, wy + 134);
  ctx.stroke();
  ctx.fillStyle = '#4a3823';
  ctx.fillRect(s.x + 6, s.y + 96, 46, 164);
  ctx.fillStyle = '#5d472c';
  ctx.fillRect(s.x + 12, s.y + 104, 34, 148);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(s.x + 40, s.y + 182, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe6f5';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('CONTROL', s.x + 9, s.y + 92);
  ctx.fillStyle = '#5a432a';
  ctx.fillRect(s.x + 64, s.y + 196, 186, 14);
  ctx.fillRect(s.x + 74, s.y + 210, 12, 52);
  ctx.fillRect(s.x + 228, s.y + 210, 12, 52);
  ctx.fillStyle = '#6e5636';
  ctx.fillRect(s.x + 64, s.y + 186, 186, 12);
  if (!hasItem(state, 'wrench')) {
    ctx.strokeStyle = '#c7d3dd';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x + 120, s.y + 184);
    ctx.lineTo(s.x + 152, s.y + 176);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s.x + 158, s.y + 175, 6, 0.6, 5.4);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8a6d3f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s.x + 92, s.y + 176, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2c2115';
  ctx.fillRect(s.x + 272, s.y + 62, 62, 10);
  ctx.strokeStyle = '#8a6d3f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + 304, s.y + 72);
  ctx.lineTo(s.x + 304, s.y + 82);
  ctx.arc(s.x + 304, s.y + 86, 5, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#cfe6f5';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('LANTERN', s.x + 278, s.y + 58);
  ctx.strokeStyle = '#a33b2e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + 196, s.y + 186);
  ctx.lineTo(s.x + 216, s.y + 178);
  ctx.stroke();
  ctx.fillStyle = '#d8e6ee';
  ctx.fillRect(s.x + 222, s.y + 176, 14, 10);
  if (!hasItem(state, 'lantern')) {
    ctx.fillStyle = '#6b4a1f';
    ctx.fillRect(s.x + 296, s.y + 82, 16, 24);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(s.x + 299, s.y + 87, 10, 13);
    const glow = ctx.createRadialGradient(s.x + 304, s.y + 94, 3, s.x + 304, s.y + 94, 70);
    glow.addColorStop(0, 'rgba(255,205,110,0.45)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x + 304, s.y + 94, 70, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#d8e6ee';
  roundRect(ctx, s.x + 356, s.y + 54, 92, 116, 6);
  ctx.fill();
  ctx.strokeStyle = '#7d97a8';
  ctx.stroke();
  ctx.fillStyle = '#24404f';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('TIDE', s.x + 388, s.y + 70);
  const needle = -0.7 + Math.min(0.5, state.elapsedSec / 900);
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + 402, s.y + 118);
  ctx.lineTo(s.x + 402 + Math.sin(needle) * 30, s.y + 118 - Math.cos(needle) * 30);
  ctx.stroke();
  ctx.fillStyle = '#24404f';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('2.7 m ↑', s.x + 378, s.y + 158);
  ctx.fillStyle = '#5a432a';
  ctx.fillRect(s.x + 466, s.y + 208, 114, 12);
  ctx.fillStyle = '#e8ddc4';
  ctx.fillRect(s.x + 486, s.y + 182, 74, 28);
  ctx.strokeStyle = '#8a7a55';
  ctx.strokeRect(s.x + 486, s.y + 182, 74, 28);
  ctx.beginPath();
  ctx.moveTo(s.x + 523, s.y + 182);
  ctx.lineTo(s.x + 523, s.y + 210);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,60,40,0.7)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x + 491, s.y + 189 + i * 6);
    ctx.lineTo(s.x + 518, s.y + 189 + i * 6);
    ctx.moveTo(s.x + 528, s.y + 189 + i * 6);
    ctx.lineTo(s.x + 555, s.y + 189 + i * 6);
    ctx.stroke();
  }
  ctx.fillStyle = '#6e5636';
  ctx.fillRect(s.x + 612, s.y + 204, 122, 58);
  ctx.strokeStyle = '#3d2c17';
  ctx.lineWidth = 2;
  ctx.strokeRect(s.x + 612, s.y + 204, 122, 58);
  if (state.flags.crateOpen) {
    ctx.fillStyle = '#7d6540';
    ctx.fillRect(s.x + 606, s.y + 188, 122, 14);
    if (!hasItem(state, 'bulb') && !state.flags.bulbInstalled) {
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(s.x + 673, s.y + 214, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b98a2e';
      ctx.fillRect(s.x + 668, s.y + 224, 10, 7);
    }
  } else {
    ctx.fillStyle = '#7d6540';
    ctx.fillRect(s.x + 612, s.y + 196, 122, 12);
    ctx.strokeStyle = '#3d2c17';
    ctx.strokeRect(s.x + 612, s.y + 196, 122, 12);
  }
  ctx.fillStyle = '#d8c9a3';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('SPARES', s.x + 648, s.y + 240);
  ctx.fillStyle = '#7a2f2f';
  ctx.beginPath();
  ctx.ellipse(s.x + 558, s.y + 262, 58, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  drawCat(ctx, s.x + 558, s.y + 252, time, state.flags.powerOn);
  const lampGlow = ctx.createRadialGradient(s.x + 460, s.y + 30, 4, s.x + 460, s.y + 30, 260);
  lampGlow.addColorStop(0, 'rgba(255,214,140,0.20)');
  lampGlow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(s.x + 460, s.y + 28, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f0a06';
  ctx.beginPath();
  ctx.moveTo(s.x + 460, s.y);
  ctx.lineTo(s.x + 460, s.y + 22);
  ctx.stroke();
}

function drawControlScene(ctx, state, time) {
  const s = LAYOUT.scene;
  const f = state.flags;
  const wall = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
  wall.addColorStop(0, f.powerOn ? '#2c4356' : '#1b2a3a');
  wall.addColorStop(1, f.powerOn ? '#1d2f40' : '#101c28');
  ctx.fillStyle = wall;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + 50 + i * 48);
    ctx.lineTo(s.x + s.w, s.y + 50 + i * 48);
    ctx.stroke();
  }
  ctx.fillStyle = '#0c1620';
  ctx.fillRect(s.x, s.y + 262, s.w, 38);
  ctx.fillStyle = 'rgba(90,170,220,0.16)';
  ctx.beginPath();
  ctx.ellipse(s.x + 200, s.y + 276, 150, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33475c';
  ctx.fillRect(s.x + 6, s.y + 96, 44, 164);
  ctx.fillStyle = '#cfe6f5';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('HUT', s.x + 16, s.y + 92);
  ctx.fillStyle = '#0a1a28';
  ctx.fillRect(s.x + 58, s.y + 44, 112, 156);
  ctx.fillStyle = '#12334d';
  ctx.fillRect(s.x + 58, s.y + 140, 112, 60);
  drawWaves(ctx, s.x + 64, s.y + 146, 100, time, 'rgba(140,210,245,0.7)');
  ctx.strokeStyle = '#41586c';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x + 66 + i * 8, s.y + 60 + i * 22);
    ctx.lineTo(s.x + 162, s.y + 60 + i * 22);
    ctx.stroke();
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('LOWER LEVEL', s.x + 66, s.y + 58);
  ctx.fillText('FLOODED', s.x + 80, s.y + 196);
  ctx.fillStyle = '#46586a';
  roundRect(ctx, s.x + 188, s.y + 66, 108, 118, 5);
  ctx.fill();
  ctx.strokeStyle = '#1c2b3a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f2b63c';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('FUSES', s.x + 222, s.y + 82);
  if (f.fuseBoxOpen) {
    ctx.fillStyle = '#141f2b';
    ctx.fillRect(s.x + 198, s.y + 92, 88, 72);
    if (!f.fuseInstalled && !hasItem(state, 'fuse')) {
      ctx.fillStyle = '#e8e2d2';
      ctx.fillRect(s.x + 232, s.y + 104, 20, 44);
      ctx.fillStyle = '#b98a2e';
      ctx.fillRect(s.x + 232, s.y + 104, 20, 7);
      ctx.fillRect(s.x + 232, s.y + 141, 20, 7);
    } else {
      ctx.strokeStyle = '#5a6d7d';
      ctx.strokeRect(s.x + 232, s.y + 104, 20, 44);
    }
    ctx.fillStyle = '#33475c';
    ctx.fillRect(s.x + 296, s.y + 70, 14, 110);
  } else {
    ctx.fillStyle = '#c7d3dd';
    for (const bx of [200, 276]) {
      for (const by of [80, 164]) {
        ctx.beginPath();
        ctx.arc(s.x + bx, s.y + by, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#e2574c';
    ctx.beginPath();
    ctx.arc(s.x + 242, s.y + 124, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2e4a3a';
  roundRect(ctx, s.x + 318, s.y + 150, 204, 100, 8);
  ctx.fill();
  ctx.strokeStyle = '#16241c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#22382c';
  ctx.fillRect(s.x + 318, s.y + 132, 204, 22);
  ctx.fillStyle = '#d8e6ee';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('GENERATOR', s.x + 378, s.y + 147);
  const wheelAngle = f.powerOn ? time * 6 : 0.4;
  ctx.strokeStyle = '#8fa5b5';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(s.x + 366, s.y + 202, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s.x + 366, s.y + 202);
  ctx.lineTo(s.x + 366 + Math.cos(wheelAngle) * 24, s.y + 202 + Math.sin(wheelAngle) * 24);
  ctx.moveTo(s.x + 366, s.y + 202);
  ctx.lineTo(s.x + 366 - Math.cos(wheelAngle) * 24, s.y + 202 - Math.sin(wheelAngle) * 24);
  ctx.stroke();
  ctx.fillStyle = f.fuseInstalled ? '#e8e2d2' : '#0e1a12';
  ctx.fillRect(s.x + 420, s.y + 178, 18, 36);
  ctx.strokeStyle = '#8fa5b5';
  ctx.strokeRect(s.x + 420, s.y + 178, 18, 36);
  ctx.fillStyle = f.powerOn ? '#57e389' : '#e2574c';
  ctx.beginPath();
  ctx.arc(s.x + 462, s.y + 186, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = f.powerOn ? '#ffd98a' : '#5a6d7d';
  ctx.beginPath();
  ctx.arc(s.x + 484, s.y + 186, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c7d3dd';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x + 496, s.y + 216);
  ctx.lineTo(s.x + 496, s.y + 196);
  ctx.stroke();
  ctx.fillStyle = '#e2574c';
  ctx.beginPath();
  ctx.arc(s.x + 496, s.y + 192, 6, 0, Math.PI * 2);
  ctx.fill();
  if (f.powerOn) {
    ctx.fillStyle = 'rgba(200,220,235,0.35)';
    for (let i = 0; i < 3; i++) {
      const py = s.y + 118 - ((time * 22 + i * 16) % 44);
      ctx.beginPath();
      ctx.arc(s.x + 340 + Math.sin(time * 2 + i) * 4, py, 5 + i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#22303f';
  roundRect(ctx, s.x + 544, s.y + 42, 128, 64, 5);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const gx = s.x + 568 + i * 40;
    ctx.fillStyle = '#e8f1f8';
    ctx.beginPath();
    ctx.arc(gx, s.y + 74, 15, 0, Math.PI * 2);
    ctx.fill();
    const ang = f.powerOn ? -0.5 + Math.sin(time * 1.4 + i * 2) * 0.12 : -2.2;
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, s.y + 74);
    ctx.lineTo(gx + Math.sin(ang + 1.57) * 11, s.y + 74 - Math.cos(ang + 1.57) * 11);
    ctx.stroke();
  }
  ctx.fillStyle = '#22303f';
  roundRect(ctx, s.x + 544, s.y + 140, 138, 70, 5);
  ctx.fill();
  ctx.strokeStyle = '#41586c';
  ctx.stroke();
  ctx.fillStyle = '#101c28';
  ctx.fillRect(s.x + 556, s.y + 150, 52, 34);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x + 556, s.y + 157 + i * 7);
    ctx.lineTo(s.x + 608, s.y + 157 + i * 7);
    ctx.stroke();
  }
  ctx.fillStyle = f.powerOn ? '#ffd98a' : '#31455a';
  ctx.fillRect(s.x + 618, s.y + 150, 50, 16);
  if (f.powerOn) {
    ctx.strokeStyle = '#57e389';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const rx = s.x + 620 + i * 4;
      const ry = s.y + 184 + Math.sin(time * 9 + i * 1.4) * 4;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#cfe6f5';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('HARBOR RADIO', s.x + 556, s.y + 134);
  ctx.fillStyle = '#3a2d20';
  ctx.fillRect(s.x + 700, s.y + 210, 112, 10);
  ctx.fillStyle = '#b98a2e';
  ctx.fillRect(s.x + 736, s.y + 196, 40, 8);
  ctx.beginPath();
  ctx.arc(s.x + 770, s.y + 190, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = f.powerOn ? '#f7ead0' : '#31455a';
  roundRect(ctx, s.x + 700, s.y + 46, 142, 108, 5);
  ctx.fill();
  ctx.strokeStyle = '#7d6a42';
  ctx.stroke();
  ctx.fillStyle = f.powerOn ? '#4a3823' : '#5a6d7d';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('MORSE CHART', s.x + 726, s.y + 62);
  ctx.fillStyle = f.powerOn ? '#2c2115' : '#46586a';
  const morseRows = [[1, 1, 1], [1], [1, 1, 1, 1]];
  morseRows.forEach((row, r) => {
    let mx = s.x + 724;
    row.forEach((len) => {
      if (r === 1) ctx.fillRect(mx, s.y + 84 + r * 20, 6, 6);
      else ctx.fillRect(mx, s.y + 84 + r * 20, 16, 6);
      mx += 24;
    });
  });
  if (f.powerOn) {
    ctx.fillStyle = '#ffb84d';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('DAY SIGNAL 3-1-4', s.x + 706, s.y + 146);
  }
  ctx.fillStyle = '#33475c';
  ctx.fillRect(s.x + 852, s.y + 72, 58, 188);
  ctx.strokeStyle = '#16222e';
  ctx.lineWidth = 2;
  ctx.strokeRect(s.x + 852, s.y + 72, 58, 188);
  ctx.fillStyle = f.lampDoorOpen ? '#ffd98a' : '#101c28';
  ctx.beginPath();
  ctx.arc(s.x + 881, s.y + 104, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16222e';
  ctx.fillRect(s.x + 864, s.y + 140, 34, 44);
  ctx.fillStyle = f.lampDoorOpen ? '#57e389' : '#ffb84d';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) ctx.fillRect(s.x + 868 + c * 10, s.y + 146 + r * 12, 6, 6);
  }
  ctx.fillStyle = '#cfe6f5';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('LAMP', s.x + 866, s.y + 66);
  ctx.fillText(f.lampDoorOpen ? 'OPEN' : 'LOCKED', s.x + 862, s.y + 200);
  ctx.strokeStyle = 'rgba(255,200,90,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x + 242, s.y + 184);
  ctx.quadraticCurveTo(s.x + 300, s.y + 240, s.x + 420, s.y + 222);
  ctx.stroke();
  if (!f.powerOn) {
    const cx = s.x + state.charX;
    const cy = s.y + LAYOUT.floorY - 10;
    const dark = ctx.createRadialGradient(cx, cy, hasItem(state, 'lantern') ? 60 : 10, cx, cy, 340);
    dark.addColorStop(0, 'rgba(3,8,18,0.08)');
    dark.addColorStop(1, 'rgba(3,8,18,0.66)');
    ctx.fillStyle = dark;
    ctx.fillRect(s.x, s.y, s.w, s.h);
  } else {
    const warm = ctx.createRadialGradient(s.x + 460, s.y + 40, 10, s.x + 460, s.y + 40, 420);
    warm.addColorStop(0, 'rgba(255,214,140,0.16)');
    warm.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(s.x + 460, s.y + 34, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s.x + 760, s.y + 34, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLampScene(ctx, state, time) {
  const s = LAYOUT.scene;
  const f = state.flags;
  const dawn = state.won ? 1 : 0;
  const sky = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
  sky.addColorStop(0, dawn ? '#3d5a78' : '#10263e');
  sky.addColorStop(0.55, dawn ? '#7a7d8a' : '#17334f');
  sky.addColorStop(1, dawn ? '#c9a06a' : '#1d425f');
  ctx.fillStyle = sky;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  drawRain(ctx, s.x, s.y, s.w, 170, time, dawn ? 0.12 : 0.4);
  const shipProgress = Math.min(1, state.elapsedSec / 900);
  const shipX = s.x + 672 + shipProgress * 128;
  drawFreighter(ctx, shipX, s.y + 196, 0.95, state.won, time);
  ctx.fillStyle = '#0d1d2c';
  ctx.beginPath();
  ctx.moveTo(s.x + 700, s.y + 238);
  ctx.lineTo(s.x + 790, s.y + 208);
  ctx.lineTo(s.x + 880, s.y + 238);
  ctx.closePath();
  ctx.fill();
  drawWaves(ctx, s.x + 660, s.y + 226, 240, time, 'rgba(220,240,255,0.7)');
  ctx.fillStyle = 'rgba(13,29,44,0.92)';
  ctx.fillRect(s.x, s.y + 240, s.w, 60);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x + i * 96, s.y + 240);
    ctx.lineTo(s.x + i * 96, s.y + 300);
    ctx.stroke();
  }
  ctx.fillStyle = '#24384c';
  ctx.fillRect(s.x, s.y + 150, 560, 150);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + 180 + i * 28);
    ctx.lineTo(s.x + 560, s.y + 180 + i * 28);
    ctx.stroke();
  }
  ctx.fillStyle = '#33475c';
  ctx.fillRect(s.x + 6, s.y + 96, 44, 164);
  ctx.fillStyle = '#cfe6f5';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('DOWN', s.x + 12, s.y + 92);
  ctx.fillStyle = '#2c2115';
  roundRect(ctx, s.x + 60, s.y + 46, 84, 74, 4);
  ctx.fill();
  ctx.fillStyle = '#e8ddc4';
  ctx.fillRect(s.x + 70, s.y + 58, 28, 18);
  ctx.fillRect(s.x + 104, s.y + 58, 28, 18);
  ctx.fillStyle = '#d8c9a3';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('LENS', s.x + 84, s.y + 96);
  ctx.strokeStyle = '#b98a2e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(s.x + 150, s.y + 196);
  ctx.lineTo(s.x + 196, s.y + 150);
  ctx.stroke();
  ctx.strokeStyle = '#6b4a1f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + 176, s.y + 168);
  ctx.lineTo(s.x + 158, s.y + 214);
  ctx.moveTo(s.x + 176, s.y + 168);
  ctx.lineTo(s.x + 196, s.y + 214);
  ctx.stroke();
  ctx.fillStyle = '#1f2f3f';
  roundRect(ctx, s.x + 248, s.y + 178, 94, 62, 4);
  ctx.fill();
  ctx.strokeStyle = '#7d97a8';
  ctx.stroke();
  ctx.fillStyle = '#cfe6f5';
  ctx.font = '9px system-ui, sans-serif';
  ctx.fillText('Aim: channel', s.x + 258, s.y + 198);
  ctx.fillText('Flash 3 · 3', s.x + 258, s.y + 212);
  ctx.fillText('Ships read', s.x + 258, s.y + 226);
  ctx.fillText('patience.', s.x + 258, s.y + 238);
  const lampCx = s.x + 460;
  const lampCy = s.y + 128;
  if (f.bulbInstalled) {
    const flashCycle = state.won ? (Math.sin(time * 4.2) > -0.35 ? 1 : 0.25) : 1;
    const aimAngle = f.lampAimed ? -0.08 : -0.75;
    const beam = ctx.createLinearGradient(lampCx, lampCy, lampCx + 420, lampCy + Math.tan(aimAngle) * 420);
    beam.addColorStop(0, 'rgba(255,230,150,' + 0.55 * flashCycle + ')');
    beam.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lampCx, lampCy);
    ctx.lineTo(lampCx + 430, lampCy + Math.tan(aimAngle) * 430 - 52);
    ctx.lineTo(lampCx + 430, lampCy + Math.tan(aimAngle) * 430 + 52);
    ctx.closePath();
    ctx.fill();
    const halo = ctx.createRadialGradient(lampCx, lampCy, 6, lampCx, lampCy, 130);
    halo.addColorStop(0, 'rgba(255,230,150,0.55)');
    halo.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lampCx, lampCy, 130, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#16222e';
  ctx.fillRect(s.x + 442, s.y + 196, 36, 54);
  ctx.fillStyle = '#b98a2e';
  ctx.fillRect(s.x + 358, s.y + 56, 204, 12);
  ctx.fillRect(s.x + 358, s.y + 196, 204, 12);
  ctx.fillRect(s.x + 358, s.y + 56, 12, 152);
  ctx.fillRect(s.x + 550, s.y + 56, 12, 152);
  ctx.strokeStyle = f.bulbInstalled ? '#ffe9a8' : '#7d97a8';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(lampCx, lampCy, 22 + i * 15, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.bulbInstalled) {
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(lampCx, lampCy, 14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#31455a';
    ctx.beginPath();
    ctx.arc(lampCx, lampCy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9db4c6';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('NO BULB', lampCx - 28, lampCy + 4);
  }
  ctx.strokeStyle = '#8fa5b5';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(s.x + 614, s.y + 190, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s.x + 614, s.y + 190);
  ctx.lineTo(s.x + 614 + (f.lampAimed ? 20 : -14), s.y + 190 + (f.lampAimed ? 8 : -16));
  ctx.stroke();
  ctx.fillStyle = '#cfe6f5';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('CRANK', s.x + 596, s.y + 232);
  ctx.fillStyle = '#22303f';
  ctx.fillRect(s.x + 674, s.y + 196, 30, 44);
  ctx.strokeStyle = '#c7d3dd';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(s.x + 689, s.y + 196);
  ctx.lineTo(s.x + 689 + (state.won ? 16 : -12), s.y + 158);
  ctx.stroke();
  ctx.fillStyle = '#e2574c';
  ctx.beginPath();
  ctx.arc(s.x + 689 + (state.won ? 16 : -12), s.y + 154, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe6f5';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('SIGNAL', s.x + 666, s.y + 252);
  ctx.strokeStyle = '#41586c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + 730, s.y + 190);
  ctx.lineTo(s.x + 910, s.y + 190);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x + 740 + i * 32, s.y + 190);
    ctx.lineTo(s.x + 740 + i * 32, s.y + 220);
    ctx.stroke();
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('REEF CHANNEL', s.x + 764, s.y + 66);
}

function drawHotspotMarks(ctx, state, time, hoverId) {
  const s = LAYOUT.scene;
  for (const spot of hotspotsInScene(state)) {
    const usable = hotspotLooksUsable(state, spot);
    if (usable) {
      const pulse = 0.55 + Math.sin(time * 3.2 + spot.x * 0.05) * 0.3;
      ctx.fillStyle = 'rgba(255,200,90,' + pulse + ')';
      const gx = s.x + spot.x + spot.w - 10;
      const gy = s.y + spot.y + 10;
      ctx.beginPath();
      ctx.moveTo(gx, gy - 6);
      ctx.lineTo(gx + 5, gy);
      ctx.lineTo(gx, gy + 6);
      ctx.lineTo(gx - 5, gy);
      ctx.closePath();
      ctx.fill();
    }
    if (hoverId === spot.id) {
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 2.5;
      roundRect(ctx, s.x + spot.x - 3, s.y + spot.y - 3, spot.w + 6, spot.h + 6, 6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,217,138,0.35)';
      ctx.lineWidth = 6;
      roundRect(ctx, s.x + spot.x - 3, s.y + spot.y - 3, spot.w + 6, spot.h + 6, 6);
      ctx.stroke();
    }
  }
}

export function getInventorySlotRect(index) {
  const inv = LAYOUT.inventory;
  return { x: inv.x + 14 + index * 68, y: inv.y + 30, w: 60, h: 62 };
}

export function getButtonRects() {
  const b = LAYOUT.buttons;
  return {
    hint: { x: b.x + 12, y: b.y + 30, w: 216, h: 34 },
    restart: { x: b.x + 12, y: b.y + 72, w: 104, h: 28 },
    help: { x: b.x + 124, y: b.y + 72, w: 104, h: 28 },
  };
}

export function getKeypadLayout() {
  const s = LAYOUT.scene;
  const panel = { x: s.x + 300, y: s.y + 34, w: 316, h: 232 };
  const keys = [];
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
  labels.forEach((label, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    keys.push({ label, x: panel.x + 34 + col * 86, y: panel.y + 78 + row * 36, w: 74, h: 30 });
  });
  return { panel, keys, close: { x: panel.x + panel.w - 34, y: panel.y + 8, w: 26, h: 24 } };
}

function drawItemIcon(ctx, itemId, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (itemId === 'lantern') {
    ctx.fillStyle = '#6b4a1f';
    ctx.fillRect(-8, -12, 16, 22);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(-5, -8, 10, 13);
    ctx.strokeStyle = '#6b4a1f';
    ctx.beginPath();
    ctx.arc(0, -14, 6, Math.PI, 0);
    ctx.stroke();
  } else if (itemId === 'wrench') {
    ctx.strokeStyle = '#c7d3dd';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, 10);
    ctx.lineTo(6, -6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(9, -9, 6, 0.6, 5.4);
    ctx.stroke();
  } else if (itemId === 'fuse') {
    ctx.fillStyle = '#e8e2d2';
    ctx.fillRect(-7, -13, 14, 26);
    ctx.fillStyle = '#b98a2e';
    ctx.fillRect(-7, -13, 14, 5);
    ctx.fillRect(-7, 8, 14, 5);
  } else if (itemId === 'bulb') {
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(0, -3, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b98a2e';
    ctx.fillRect(-5, 7, 10, 6);
  } else if (itemId === 'morseNote') {
    ctx.fillStyle = '#f7ead0';
    ctx.fillRect(-12, -13, 24, 26);
    ctx.fillStyle = '#4a3823';
    ctx.fillRect(-8, -7, 10, 3);
    ctx.fillRect(4, -7, 4, 3);
    ctx.fillRect(-8, 0, 4, 3);
    ctx.fillRect(-8, 7, 14, 3);
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText('314', -8, 12);
  }
  ctx.restore();
}

function drawInventoryStrip(ctx, state, hoverItemId) {
  const inv = LAYOUT.inventory;
  panelBox(ctx, inv.x, inv.y, inv.w, inv.h);
  ctx.fillStyle = DIM;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('INVENTORY — click an item, then click its target', inv.x + 12, inv.y + 20);
  for (let i = 0; i < 6; i++) {
    const rect = getInventorySlotRect(i);
    const itemId = state.inventory[i];
    ctx.fillStyle = '#0c1a28';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
    ctx.fill();
    ctx.strokeStyle = itemId && state.selectedItem === itemId ? '#ffd98a' : PANEL_LINE;
    ctx.lineWidth = itemId && state.selectedItem === itemId ? 3 : 1.5;
    ctx.stroke();
    if (itemId && ITEMS[itemId]) {
      drawItemIcon(ctx, itemId, rect.x + rect.w / 2, rect.y + 24);
      ctx.fillStyle = hoverItemId === itemId ? '#ffd98a' : INK;
      ctx.font = 'bold 8px system-ui, sans-serif';
      const label = ITEMS[itemId].name.replace('Storm ', '').replace('Ceramic ', '').replace('Spare ', '').replace('Morse ', '');
      ctx.fillText(label.toUpperCase(), rect.x + 6, rect.y + 54);
      ctx.fillStyle = DIM;
      ctx.font = '8px system-ui, sans-serif';
      ctx.fillText(String(i + 1), rect.x + 4, rect.y + 11);
    }
  }
  if (state.inventory.length === 0) {
    ctx.fillStyle = DIM;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('Empty pockets. The hut has tools.', inv.x + 16, inv.y + 58);
  }
}

function drawObjectivesPanel(ctx, state) {
  const p = LAYOUT.panel;
  panelBox(ctx, p.x, p.y, p.w, p.h);
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('OBJECTIVES', p.x + 14, p.y + 24);
  const objectives = computeObjectives(state);
  const currentId = currentObjectiveId(state);
  objectives.forEach((objective, i) => {
    const oy = p.y + 44 + i * 27;
    ctx.strokeStyle = objective.done ? '#57e389' : PANEL_LINE;
    ctx.lineWidth = 2;
    roundRect(ctx, p.x + 14, oy - 11, 16, 16, 3);
    ctx.stroke();
    if (objective.done) {
      ctx.strokeStyle = '#57e389';
      ctx.beginPath();
      ctx.moveTo(p.x + 17, oy - 3);
      ctx.lineTo(p.x + 21, oy + 2);
      ctx.lineTo(p.x + 28, oy - 9);
      ctx.stroke();
    }
    ctx.fillStyle = objective.done ? DIM : objective.id === currentId ? '#ffd98a' : INK;
    ctx.font = (objective.id === currentId && !objective.done ? 'bold ' : '') + '11.5px system-ui, sans-serif';
    const lines = wrapText(ctx, objective.label, p.w - 52);
    ctx.fillText(lines[0] || objective.label, p.x + 38, oy + 2);
    if (lines[1]) ctx.fillText(lines[1], p.x + 38, oy + 14);
  });
  const sy = p.y + 218;
  ctx.strokeStyle = PANEL_LINE;
  ctx.beginPath();
  ctx.moveTo(p.x + 12, sy - 8);
  ctx.lineTo(p.x + p.w - 12, sy - 8);
  ctx.stroke();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = state.flags.powerOn ? '#57e389' : '#e2574c';
  ctx.fillText(state.flags.powerOn ? '● POWER ON' : '● POWER OFF', p.x + 14, sy + 12);
  ctx.fillStyle = INK;
  ctx.fillText('TIDE 2.7 m ↑', p.x + 130, sy + 12);
  ctx.fillStyle = state.won ? '#57e389' : AMBER;
  ctx.fillText(state.won ? 'KESTREL SAFE ✓' : 'KESTREL ETA ' + formatClock(freighterEtaSeconds(state)), p.x + 14, sy + 32);
  ctx.fillStyle = INK;
  ctx.fillText('EXAMINED ' + state.examined.length + '/' + EXAMINE_TOTAL, p.x + 170, sy + 32);
  ctx.fillStyle = DIM;
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('Radio: ' + (state.flags.powerOn ? 'Mara is listening' : 'dead — no power'), p.x + 14, sy + 52);
  ctx.fillText('Hints used: ' + state.hintCount + '  ·  Wrong uses: ' + state.wrongUses, p.x + 14, sy + 68);
}

function drawDialogueBox(ctx, state, shownChars) {
  const d = LAYOUT.dialogue;
  panelBox(ctx, d.x, d.y, d.w, d.h, '#0e1e2e');
  ctx.fillStyle = '#f2b63c';
  roundRect(ctx, d.x + 10, d.y + 8, 150, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#241a08';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(state.speaker.toUpperCase().slice(0, 22), d.x + 17, d.y + 22);
  ctx.fillStyle = DIM;
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('Click a hotspot · gold sparkles mark what is usable', d.x + 170, d.y + 22);
  ctx.fillStyle = INK;
  ctx.font = '13.5px system-ui, sans-serif';
  const visible = shownChars === undefined ? state.text : state.text.slice(0, shownChars);
  const lines = wrapText(ctx, visible, d.w - 28).slice(0, 4);
  lines.forEach((line, i) => ctx.fillText(line, d.x + 14, d.y + 50 + i * 16));
}

function drawButtons(ctx, state, hoverButton) {
  const b = LAYOUT.buttons;
  panelBox(ctx, b.x, b.y, b.w, b.h);
  ctx.fillStyle = DIM;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('KEEPER CONTROLS', b.x + 12, b.y + 20);
  const rects = getButtonRects();
  const tierLabels = ['Hint: a nudge (-15)', 'Hint: a direction (-30)', 'Hint: plain steps (-60)', 'Hint: plain steps (-60)'];
  const drawButton = (rect, label, active) => {
    ctx.fillStyle = active ? '#7a5410' : '#1b3349';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd98a' : PANEL_LINE;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(label, rect.x + 10, rect.y + rect.h / 2 + 4);
  };
  drawButton(rects.hint, state.won ? 'Signal sent!' : tierLabels[Math.min(3, state.hintTier)], hoverButton === 'hint');
  drawButton(rects.restart, 'Restart (R)', hoverButton === 'restart');
  drawButton(rects.help, 'How to play', hoverButton === 'help');
}

function drawKeypadOverlay(ctx, state) {
  const layout = getKeypadLayout();
  const p = layout.panel;
  ctx.fillStyle = 'rgba(4,10,18,0.55)';
  ctx.fillRect(LAYOUT.scene.x, LAYOUT.scene.y, LAYOUT.scene.w, LAYOUT.scene.h);
  panelBox(ctx, p.x, p.y, p.w, p.h, '#14283c');
  ctx.fillStyle = INK;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('LAMP-ROOM KEYPAD', p.x + 20, p.y + 26);
  ctx.fillStyle = DIM;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(state.flags.codeKnown ? 'Day signal from the chart: 3-1-4' : 'Set to the day signal — read the lit chart first', p.x + 20, p.y + 44);
  ctx.fillStyle = '#0c1a28';
  roundRect(ctx, p.x + 34, p.y + 54, 248, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 14px system-ui, sans-serif';
  const dials = [0, 1, 2].map((i) => state.keypadBuffer[i] || '·').join('  ');
  ctx.fillText(dials, p.x + 130, p.y + 69);
  for (const key of layout.keys) {
    ctx.fillStyle = key.label === 'OK' ? '#1e5c38' : key.label === 'C' ? '#5c2e1e' : '#1b3349';
    roundRect(ctx, key.x, key.y, key.w, key.h, 5);
    ctx.fill();
    ctx.strokeStyle = PANEL_LINE;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(key.label, key.x + key.w / 2 - 6, key.y + 20);
  }
  ctx.fillStyle = '#e2574c';
  roundRect(ctx, layout.close.x, layout.close.y, layout.close.w, layout.close.h, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('×', layout.close.x + 8, layout.close.y + 16);
}

function drawWinBanner(ctx, state) {
  const s = LAYOUT.scene;
  ctx.fillStyle = 'rgba(6,16,28,0.78)';
  roundRect(ctx, s.x + 150, s.y + 8, 616, 46, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('SIGNAL SENT — KESTREL TURNING', s.x + 196, s.y + 39);
  ctx.fillStyle = 'rgba(6,16,28,0.82)';
  roundRect(ctx, s.x + 130, s.y + 256, 656, 38, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(
    'Time ' + formatClock(state.winElapsedSec || state.elapsedSec) + '  ·  Score ' + computeScore(state) + '  ·  Examined ' + state.examined.length + '/' + EXAMINE_TOTAL + '  ·  Hints ' + state.hintCount + '  ·  Dawn breaks over a lit station',
    s.x + 148,
    s.y + 280,
  );
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#0a1724';
  ctx.fillRect(0, 0, LAYOUT.width, 40);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('SALT & SIGNAL', 14, 26);
  ctx.fillStyle = DIM;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('the sunken signal station', 168, 26);
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(SCENES[state.scene].name.toUpperCase(), 430, 26);
  ctx.fillStyle = DIM;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(state.won ? 'dawn — ship safe' : 'storm night — lamp must burn before dawn', 580, 26);
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('TIME ' + formatClock(state.elapsedSec), 1010, 26);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('SCORE ' + computeScore(state), 1140, 26);
}

export function drawGameFrame(ctx, state, view) {
  const time = view.time || 0;
  ctx.fillStyle = '#08121e';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  drawTopBar(ctx, state);
  const s = LAYOUT.scene;
  ctx.save();
  ctx.beginPath();
  ctx.rect(s.x, s.y, s.w, s.h);
  ctx.clip();
  if (state.scene === 'hut') drawHutScene(ctx, state, time);
  else if (state.scene === 'control') drawControlScene(ctx, state, time);
  else drawLampScene(ctx, state, time);
  drawHotspotMarks(ctx, state, time, view.hoverHotspotId);
  drawKeeperCharacter(ctx, state, time);
  if (state.won && state.scene === 'lamp') drawWinBanner(ctx, state);
  ctx.restore();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(s.x, s.y, s.w, s.h);
  if (state.keypadOpen) drawKeypadOverlay(ctx, state);
  drawObjectivesPanel(ctx, state);
  drawDialogueBox(ctx, state, view.shownChars);
  drawInventoryStrip(ctx, state, view.hoverItemId);
  drawButtons(ctx, state, view.hoverButton);
  if (view.hoverHotspotId && view.mouseX !== undefined) {
    const spot = hotspotsInScene(state).find((h) => h.id === view.hoverHotspotId);
    if (spot) {
      const label = describeHotspotHover(state, spot);
      ctx.font = 'bold 12px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 18;
      const tx = Math.min(LAYOUT.width - w - 8, view.mouseX + 14);
      const ty = Math.max(44, view.mouseY - 30);
      ctx.fillStyle = 'rgba(10,22,36,0.92)';
      roundRect(ctx, tx, ty, w, 24, 5);
      ctx.fill();
      ctx.strokeStyle = '#ffd98a';
      ctx.stroke();
      ctx.fillStyle = '#ffd98a';
      ctx.fillText(label, tx + 9, ty + 16);
    }
  }
  if (view.hoverItemId && view.mouseX !== undefined && ITEMS[view.hoverItemId]) {
    const label = (state.selectedItem === view.hoverItemId ? 'Put away ' : 'Use ') + ITEMS[view.hoverItemId].name + ' · right-click examines';
    ctx.font = 'bold 11px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 16;
    const tx = Math.min(LAYOUT.width - w - 8, view.mouseX + 12);
    const ty = Math.max(44, view.mouseY - 28);
    ctx.fillStyle = 'rgba(10,22,36,0.92)';
    roundRect(ctx, tx, ty, w, 22, 5);
    ctx.fill();
    ctx.strokeStyle = '#ffd98a';
    ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(label, tx + 8, ty + 15);
  }
}
