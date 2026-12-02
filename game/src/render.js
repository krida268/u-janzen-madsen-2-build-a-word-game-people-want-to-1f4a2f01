// render.js — all drawing: the river and its stones, the frog, the
// letter rack with live leap preview, HUD, and overlay screens.
import {
  VIEW_W, VIEW_H, SCENE, SLOT, BUTTONS, rackTileRect, RACK,
} from './config.js';
import { currentWord, stonesLeft } from './state.js';
import { evaluateWord, checkWord } from './rules.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = (weight || '600') + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Stone i (0 = home bank edge, stones = far bank) to screen position.
export function stonePos(state, i) {
  const n = state.level ? state.level.stones : 12;
  const x = SCENE.bankLeft + (SCENE.bankRight - SCENE.bankLeft) * (i / n);
  const y = SCENE.stoneY + Math.sin((i / n) * Math.PI) * -14 + (i % 2 === 0 ? 4 : -4);
  return { x, y };
}

function frogPos(state) {
  if (state.hop) {
    const a = stonePos(state, state.hop.from);
    const b = stonePos(state, state.hop.to);
    const t = Math.min(1, state.hop.t);
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 52,
      airborne: t > 0 && t < 1,
    };
  }
  const p = stonePos(state, state.stone);
  return { x: p.x, y: p.y, airborne: false };
}

function drawScene(ctx, state) {
  const t = state.frozen ? 2.4 : state.time;
  // Sky and far hills.
  const sky = ctx.createLinearGradient(0, SCENE.top, 0, SCENE.bottom);
  sky.addColorStop(0, '#bfe8f5');
  sky.addColorStop(0.55, '#8fd0e8');
  sky.addColorStop(1, '#5fb6d9');
  ctx.fillStyle = sky;
  ctx.fillRect(0, SCENE.top, VIEW_W, SCENE.bottom - SCENE.top);
  ctx.fillStyle = '#7fb069';
  ctx.beginPath();
  ctx.ellipse(180, SCENE.top + 46, 260, 44, 0, Math.PI, 0);
  ctx.ellipse(760, SCENE.top + 40, 320, 52, 0, Math.PI, 0);
  ctx.fill();
  // Sun.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(948, SCENE.top + 42, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,209,102,0.35)';
  ctx.beginPath(); ctx.arc(948, SCENE.top + 42, 36, 0, Math.PI * 2); ctx.fill();
  // River band.
  const river = ctx.createLinearGradient(0, 210, 0, SCENE.bottom);
  river.addColorStop(0, '#2a9d8f');
  river.addColorStop(1, '#177e89');
  ctx.fillStyle = river;
  ctx.fillRect(0, 210, VIEW_W, SCENE.bottom - 210);
  // Moving ripple streaks.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const x = ((i * 173 + t * 26) % (VIEW_W + 60)) - 30;
    const y = 232 + (i % 6) * 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 14, y - 4, x + 28, y);
    ctx.stroke();
  }
  // Banks.
  ctx.fillStyle = '#e9d8a6';
  ctx.fillRect(0, 210, SCENE.bankLeft + 26, SCENE.bottom - 210);
  ctx.fillRect(SCENE.bankRight - 26, 210, VIEW_W - SCENE.bankRight + 26, SCENE.bottom - 210);
  ctx.fillStyle = '#7fb069';
  ctx.fillRect(0, 210, SCENE.bankLeft + 26, 14);
  ctx.fillRect(SCENE.bankRight - 26, 210, VIEW_W - SCENE.bankRight + 26, 14);
  drawReeds(ctx, 26, 236);
  drawReeds(ctx, VIEW_W - 40, 236);
  // Finish flag on the far bank.
  ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SCENE.bankRight + 6, 300); ctx.lineTo(SCENE.bankRight + 6, 238); ctx.stroke();
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.moveTo(SCENE.bankRight + 6, 238);
  ctx.lineTo(SCENE.bankRight + 38, 248);
  ctx.lineTo(SCENE.bankRight + 6, 258);
  ctx.closePath(); ctx.fill();
  text(ctx, 'HOME', 44, 322, 13, '#5c4a1f', 'center', '800');
  text(ctx, 'FAR BANK', SCENE.bankRight + 6, 322, 13, '#5c4a1f', 'center', '800');

  drawStones(ctx, state);
  drawLeapPreview(ctx, state);
  drawFrog(ctx, state);
  drawParticles(ctx, state);
}

function drawReeds(ctx, x, y) {
  ctx.strokeStyle = '#588157';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const rx = x + i * 7 - 12;
    ctx.beginPath();
    ctx.moveTo(rx, y + 44);
    ctx.quadraticCurveTo(rx + 3, y + 18, rx + (i % 2 ? 7 : -5), y);
    ctx.stroke();
  }
}

function drawStones(ctx, state) {
  if (!state.level) return;
  const n = state.level.stones;
  const spacing = (SCENE.bankRight - SCENE.bankLeft) / n;
  const rx = Math.max(11, Math.min(27, spacing * 0.42));
  for (let i = 1; i < n; i++) {
    const p = stonePos(state, i);
    const passed = i <= state.stone;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 9, rx, rx * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = passed ? '#a7c957' : '#8d99ae';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = passed ? '#c4e07a' : '#b8c4d4';
    ctx.beginPath(); ctx.ellipse(p.x - rx * 0.25, p.y - rx * 0.14, rx * 0.55, rx * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    if (i % 4 === 0) text(ctx, String(i), p.x, p.y + 24, 11, 'rgba(255,255,255,0.85)', 'center', '800');
  }
}

// Dotted arc showing where the current word would land the frog.
function drawLeapPreview(ctx, state) {
  if (state.screen !== 'play' || state.hop) return;
  const word = currentWord(state);
  if (word.length < 3) return;
  const check = checkWord(word, state.rack);
  if (!check.ok) return;
  const ev = evaluateWord(word, state.rack, state.currentLetter);
  const from = stonePos(state, state.stone);
  const to = stonePos(state, Math.min(state.level.stones, state.stone + ev.leap));
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 16);
  ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 84, to.x, to.y - 12);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(to.x, to.y, 24, 11, 0, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'LEAP ' + ev.leap, (from.x + to.x) / 2, Math.min(from.y, to.y) - 92, 15, '#7a4d00', 'center', '800');
}

function drawFrog(ctx, state) {
  const p = frogPos(state);
  const squash = p.airborne ? 1.12 : 1;
  ctx.save();
  ctx.translate(p.x, p.y - 14);
  ctx.scale(squash, 2 - squash > 0 ? 1 / squash : 1);
  // Shadow on the stone.
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(0, 16, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Legs.
  ctx.fillStyle = '#40916c';
  ctx.beginPath(); ctx.ellipse(-17, 10, 10, 6, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(17, 10, 10, 6, 0.5, 0, Math.PI * 2); ctx.fill();
  // Body.
  ctx.fillStyle = '#52b788';
  ctx.beginPath(); ctx.ellipse(0, 0, 21, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8f3dc';
  ctx.beginPath(); ctx.ellipse(0, 5, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
  // Eyes.
  for (const dx of [-9, 9]) {
    ctx.fillStyle = '#52b788';
    ctx.beginPath(); ctx.arc(dx, -13, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(dx, -13, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b263b';
    ctx.beginPath(); ctx.arc(dx + 1, -13, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // Smile.
  ctx.strokeStyle = '#1b4332'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -3, 7, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.text, f.x, f.y, 20, f.color, 'center', '800');
  }
  ctx.globalAlpha = 1;
}

export function spawnSplash(state, x, y) {
  for (let i = 0; i < 16; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 160,
      vy: -40 - Math.random() * 110,
      r: 2 + Math.random() * 3,
      life: 0.8,
      color: '#caf0f8',
    });
  }
}

export function spawnFloater(state, x, y, str, color) {
  state.floaters.push({ x, y, text: str, color: color || '#ffd166', life: 1.3 });
}

export function updateFx(state, dt) {
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
  if (state.hop) {
    state.hop.t += dt / 0.65;
    if (state.hop.t >= 1) {
      const p = stonePos(state, state.hop.to);
      spawnSplash(state, p.x, p.y + 4);
      if (state.lastLeap) spawnFloater(state, p.x, p.y - 44, '+' + state.lastLeap.points, '#ffd166');
      state.hop = null;
    }
  }
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt * 1.2;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.y -= 30 * dt;
    f.life -= dt * 0.8;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#144552';
  ctx.fillRect(0, 0, VIEW_W, SCENE.top);
  text(ctx, 'LEXICON LEAP', 16, 28, 21, '#ffffff', 'left', '800');
  if (state.level) {
    text(ctx, 'Level ' + (state.levelIndex + 1) + ' · ' + state.level.name, 252, 28, 15, '#a8dadc', 'left', '700');
  }
  text(ctx, 'Score ' + state.score, 560, 28, 17, '#ffd166', 'left', '800');
  // Words-left pips.
  text(ctx, 'Words', 700, 28, 13, '#ffffff', 'left', '700');
  if (state.level) {
    for (let i = 0; i < state.level.words; i++) {
      ctx.fillStyle = i < state.wordsLeft ? '#95d5b2' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(752 + i * 13, 28, 4.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Timer bar.
  if (state.level) {
    const frac = Math.max(0, state.timeLeft / state.level.seconds);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, 884, 20, 124, 16, 8); ctx.fill();
    ctx.fillStyle = frac > 0.3 ? '#95d5b2' : '#e63946';
    roundRect(ctx, 884, 20, 124 * frac, 16, 8); ctx.fill();
    text(ctx, Math.ceil(state.timeLeft) + 's', 946, 28, 12, '#144552', 'center', '800');
  }
}

function drawCurrentBadge(ctx, state) {
  if (state.screen !== 'play') return;
  const x = 902;
  const y = 118;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b07d00'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, state.currentLetter, x, y - 2, 34, '#5c3a00', 'center', '800');
  text(ctx, 'CURRENT +1 LEAP', x, y + 50, 12, '#5c3a00', 'center', '800');
  text(ctx, stonesLeft(state) + ' stones to go', x, y + 70, 12, '#144552', 'center', '700');
}

function drawWordSlot(ctx, state) {
  const word = currentWord(state);
  const shakeX = state.shake > 0 ? Math.sin(state.time * 60) * 5 * state.shake : 0;
  // Message line.
  const msgColor = state.messageKind === 'bad' ? '#c1121f' : state.messageKind === 'good' ? '#1b7a43' : '#144552';
  text(ctx, state.message, VIEW_W / 2, 422, 15.5, msgColor, 'center', '700');
  // Chips.
  const counts = {};
  for (const ch of word) counts[ch] = (counts[ch] || 0) + 1;
  const seen = {};
  const totalW = Math.max(1, word.length) * (SLOT.chip + SLOT.gap) - SLOT.gap;
  let x = (VIEW_W - totalW) / 2 + shakeX;
  if (word.length === 0) {
    ctx.strokeStyle = 'rgba(20,69,82,0.4)';
    ctx.setLineDash([6, 6]);
    roundRect(ctx, (VIEW_W - 300) / 2, SLOT.y, 300, SLOT.chip, 10); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'build a word from your tiles', VIEW_W / 2, SLOT.y + SLOT.chip / 2, 15, 'rgba(20,69,82,0.55)', 'center', '600');
  }
  for (const ch of word) {
    seen[ch] = (seen[ch] || 0) + 1;
    const isEcho = seen[ch] > 1;
    const isCurrent = ch === state.currentLetter;
    ctx.fillStyle = isCurrent ? '#ffd166' : isEcho ? '#ffb703' : '#2a9d8f';
    roundRect(ctx, x, SLOT.y, SLOT.chip, SLOT.chip, 10); ctx.fill();
    if (isEcho) {
      ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x + SLOT.chip - 8, SLOT.y + 8, 6, 0, Math.PI * 2); ctx.stroke();
    }
    text(ctx, ch, x + SLOT.chip / 2, SLOT.y + SLOT.chip / 2 + 1, 27, '#ffffff', 'center', '800');
    x += SLOT.chip + SLOT.gap;
  }
  // Live preview / validation line.
  if (word.length >= 1) {
    const check = checkWord(word, state.rack);
    if (check.ok) {
      const ev = evaluateWord(word, state.rack, state.currentLetter);
      const parts = [ev.unique + ' unique = leap ' + ev.leap];
      if (ev.echoes > 0) parts.push('echo ×' + ev.echoes + ' +' + ev.echoes * 5);
      if (ev.ridesCurrent) parts.push('current +1');
      text(ctx, word + '  →  ' + parts.join('  ·  ') + '  ·  +' + ev.points + ' pts',
        VIEW_W / 2, SLOT.y + SLOT.chip + 14, 15, '#1b7a43', 'center', '800');
    } else if (word.length >= 3) {
      text(ctx, check.reason, VIEW_W / 2, SLOT.y + SLOT.chip + 14, 14, '#c1121f', 'center', '700');
    } else {
      const ev = evaluateWord(word, state.rack, state.currentLetter);
      text(ctx, ev.unique + ' unique so far — ' + (3 - word.length) + ' more letter' + (word.length === 2 ? '' : 's') + ' to leap',
        VIEW_W / 2, SLOT.y + SLOT.chip + 14, 14, '#457b9d', 'center', '700');
    }
  }
}

function drawRack(ctx, state) {
  state.rack.forEach((letter, i) => {
    const r = rackTileRect(i);
    const picked = state.picked.includes(i);
    const y = r.y + (picked ? 10 : 0);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    roundRect(ctx, r.x, y + 5, r.w, r.h, 12); ctx.fill();
    ctx.fillStyle = picked ? '#cdbfa3' : '#f4e9cf';
    roundRect(ctx, r.x, y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = letter === state.currentLetter ? '#b07d00' : '#a68a64';
    ctx.lineWidth = letter === state.currentLetter ? 3.5 : 2;
    roundRect(ctx, r.x, y, r.w, r.h, 12); ctx.stroke();
    text(ctx, letter, r.x + r.w / 2, y + r.h / 2 + 1, 32, picked ? '#8a7a5c' : '#3d2c12', 'center', '800');
    if (letter === state.currentLetter && !picked) {
      text(ctx, '+1', r.x + r.w - 13, y + 12, 12, '#b07d00', 'center', '800');
    }
  });
}

function drawButtons(ctx, state) {
  const word = currentWord(state);
  const canLeap = state.screen === 'play' && checkWord(word, state.rack).ok;
  for (const key of ['play', 'clear', 'shuffle']) {
    const b = BUTTONS[key];
    const active = key !== 'play' || canLeap;
    ctx.fillStyle = key === 'play' ? (canLeap ? '#2a9d8f' : '#9db8b4') : '#457b9d';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, key === 'play' ? 17 : 15, '#ffffff', 'center', '800');
  }
}

function overlayCard(ctx, w, h) {
  ctx.fillStyle = 'rgba(10,38,48,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = '#fffdf5';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#2a9d8f'; ctx.lineWidth = 3; ctx.stroke();
  return { x, y };
}

function drawTitle(ctx, state) {
  const { x, y } = overlayCard(ctx, 720, 520);
  text(ctx, 'LEXICON LEAP', VIEW_W / 2, y + 48, 38, '#144552', 'center', '800');
  text(ctx, 'Hop the river on your words — every unique letter is a stone.', VIEW_W / 2, y + 84, 15.5, '#457b9d', 'center', '700');
  const lines = [
    ['BUILD', 'Make a word (3+ letters) from your 7 tiles.'],
    ['LEAP', 'You hop one stone per UNIQUE letter in the word.'],
    ['ECHO', 'Repeated letters echo: +5 pts each (BANANA = 3 unique, 3 echoes).'],
    ['CURRENT', 'Each turn a current letter glows gold: use it for +1 stone.'],
    ['CROSS', 'Reach the far bank before your words or the clock run out.'],
  ];
  lines.forEach(([head, body], i) => {
    const ly = y + 130 + i * 44;
    ctx.fillStyle = '#2a9d8f';
    roundRect(ctx, x + 44, ly - 15, 104, 30, 8); ctx.fill();
    text(ctx, head, x + 96, ly, 13.5, '#ffffff', 'center', '800');
    text(ctx, body, x + 164, ly, 15, '#243b53', 'left', '600');
  });
  // Worked example strip.
  const ey = y + 366;
  ctx.fillStyle = '#eaf6f4';
  roundRect(ctx, x + 44, ey - 34, 632, 74, 10); ctx.fill();
  text(ctx, 'Example:  RIVER → 5 unique letters → leap 5 stones', VIEW_W / 2, ey - 16, 14, '#144552', 'center', '700');
  text(ctx, 'BANANA → 3 unique + 3 echoes → leap 3 stones, +45 pts', VIEW_W / 2, ey + 6, 14, '#144552', 'center', '700');
  text(ctx, 'Controls: click tiles or type · Enter = leap · Backspace = undo · Space = shuffle',
    VIEW_W / 2, ey + 28, 12.5, '#457b9d', 'center', '600');
  const b = BUTTONS.start;
  ctx.fillStyle = '#2a9d8f';
  roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 18, '#ffffff', 'center', '800');
}

function drawEnd(ctx, state) {
  const { x, y } = overlayCard(ctx, 640, 470);
  text(ctx, state.won ? 'YOU CROSSED!' : 'SPLASH!', VIEW_W / 2, y + 54, 36, state.won ? '#1b7a43' : '#c1121f', 'center', '800');
  text(ctx, state.message, VIEW_W / 2, y + 92, 15, '#457b9d', 'center', '700');
  const used = state.level.words - state.wordsLeft;
  const stats = [
    ['Score', String(state.score)],
    ['Words used', used + ' of ' + state.level.words],
    ['Best leap', state.bestLeap + ' stones'],
    ['Stones crossed', state.stone + ' of ' + state.level.stones],
  ];
  stats.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const sx = x + 48 + col * 284;
    const sy = y + 140 + row * 52;
    ctx.fillStyle = 'rgba(234,246,244,0.95)';
    roundRect(ctx, sx, sy - 18, 264, 40, 8); ctx.fill();
    text(ctx, label, sx + 12, sy + 2, 12.5, '#457b9d', 'left', '700');
    text(ctx, value, sx + 252, sy + 2, 15, '#144552', 'right', '800');
  });
  text(ctx, 'Your leaps:', x + 48, y + 268, 13.5, '#144552', 'left', '800');
  const hist = state.history.length
    ? state.history.map((h) => h.word + ' +' + h.leap).join('   ·   ')
    : 'no words played';
  text(ctx, hist, x + 48, y + 292, 13.5, '#243b53', 'left', '600');
  if (state.won) {
    text(ctx, 'Next: Level ' + (state.levelIndex + 2) + ' — a wider river awaits.', VIEW_W / 2, y + 336, 14, '#1b7a43', 'center', '700');
  }
  const b = state.won ? BUTTONS.next : BUTTONS.retry;
  ctx.fillStyle = '#2a9d8f';
  roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 17, '#ffffff', 'center', '800');
}

export function drawGame(ctx, state) {
  ctx.fillStyle = '#fdf6e3';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawScene(ctx, state);
  drawTopBar(ctx, state);
  drawCurrentBadge(ctx, state);
  drawWordSlot(ctx, state);
  drawRack(ctx, state);
  drawButtons(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'end') drawEnd(ctx, state);
}
