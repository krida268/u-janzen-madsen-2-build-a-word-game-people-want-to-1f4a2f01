// input.js — keyboard and mouse: pick tiles, compose the word, leap.
import { BUTTONS, rackTileRect } from './config.js';
import { startLevel, playWord } from './state.js';
import { shuffleInPlace } from './words.js';
import { playSound } from './audio.js';

function inside(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function pickTile(state, index) {
  if (state.screen !== 'play' || state.hop) return;
  const at = state.picked.indexOf(index);
  if (at >= 0) {
    state.picked.splice(at, 1);
    playSound(state, 'unpick');
  } else {
    state.picked.push(index);
    playSound(state, 'pick');
  }
}

export function typeLetter(state, letter) {
  if (state.screen !== 'play' || state.hop) return;
  const ch = letter.toUpperCase();
  for (let i = 0; i < state.rack.length; i++) {
    if (state.rack[i] === ch && !state.picked.includes(i)) {
      state.picked.push(i);
      playSound(state, 'pick');
      return;
    }
  }
}

export function doLeap(state) {
  if (state.screen !== 'play' || state.hop) return;
  const result = playWord(state);
  if (result === 'deny') playSound(state, 'deny');
  else if (result === 'win') playSound(state, 'win');
  else if (result === 'lose') playSound(state, 'lose');
  else playSound(state, 'hop');
}

export function attachInput(canvas, state) {
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('mousedown', (ev) => {
    const { x, y } = toGame(ev);
    if (state.screen === 'title') {
      if (inside(x, y, BUTTONS.start)) { startLevel(state, 0); playSound(state, 'click'); }
      return;
    }
    if (state.screen === 'end') {
      if (state.won && inside(x, y, BUTTONS.next)) { startLevel(state, state.levelIndex + 1); playSound(state, 'click'); }
      else if (!state.won && inside(x, y, BUTTONS.retry)) { startLevel(state, state.levelIndex); playSound(state, 'click'); }
      return;
    }
    for (let i = 0; i < state.rack.length; i++) {
      if (inside(x, y, rackTileRect(i))) { pickTile(state, i); return; }
    }
    if (inside(x, y, BUTTONS.play)) { doLeap(state); return; }
    if (inside(x, y, BUTTONS.clear)) { state.picked = []; playSound(state, 'unpick'); return; }
    if (inside(x, y, BUTTONS.shuffle)) {
      const letters = state.picked.map((i) => state.rack[i]);
      shuffleInPlace(state.rack, state.rng);
      state.picked = [];
      for (const ch of letters) {
        const idx = state.rack.findIndex((l, i) => l === ch && !state.picked.includes(i));
        if (idx >= 0) state.picked.push(idx);
      }
      playSound(state, 'click');
    }
  });

  window.addEventListener('keydown', (ev) => {
    const key = ev.key;
    if (key === ' ' || key === 'Enter' || key === 'Backspace') ev.preventDefault();
    if (state.screen === 'title') {
      if (key === 'Enter' || key === ' ') { startLevel(state, 0); playSound(state, 'click'); }
      return;
    }
    if (state.screen === 'end') {
      if (key === 'Enter' || key === ' ') {
        startLevel(state, state.won ? state.levelIndex + 1 : state.levelIndex);
        playSound(state, 'click');
      }
      return;
    }
    if (key === 'm' || key === 'M') { state.muted = !state.muted; return; }
    if (key === 'Enter') { doLeap(state); return; }
    if (key === 'Backspace') { state.picked.pop(); playSound(state, 'unpick'); return; }
    if (key === ' ') {
      shuffleInPlace(state.rack, state.rng);
      state.picked = [];
      playSound(state, 'click');
      return;
    }
    if (/^[a-zA-Z]$/.test(key)) typeLetter(state, key);
  });
}
