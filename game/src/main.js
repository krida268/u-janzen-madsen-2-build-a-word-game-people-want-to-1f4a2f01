// main.js — boot and game loop for Lexicon Leap.
import { VIEW_W, VIEW_H } from './config.js';
import { createState, startLevel, tickClock } from './state.js';
import { drawGame, updateFx } from './render.js';
import { attachInput } from './input.js';
import { applyShotStaging } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const state = createState(Number.isFinite(seedParam) && seedParam !== 0 ? seedParam : 20261203);

if (!applyShotStaging(state, params)) {
  startLevel(state, 0);
  state.screen = 'title';
}

attachInput(canvas, state);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    state.time += dt;
    tickClock(state, dt);
    updateFx(state, dt);
  }
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
