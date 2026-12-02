// shots.js — deterministic screenshot staging. Every staged scene is
// built with the game's own startLevel/playWord functions, then
// frozen, so the screenshots are honest renders of real game states.
import { startLevel, playWord } from './state.js';
import { WORDS, canForm } from './words.js';
import { evaluateWord } from './rules.js';
import { stonePos, spawnSplash, spawnFloater } from './render.js';

// Find a strong playable word for the current rack (long, high leap).
// With preferEcho, words with repeated letters win ties so screenshots
// can show the echo chips.
function bestWordFor(state, preferEcho) {
  let best = null;
  for (const w of WORDS) {
    if (w.length < 4) continue;
    if (!canForm(state.rack, w)) continue;
    const ev = evaluateWord(w, state.rack, state.currentLetter);
    const rank = ev.leap * 100 + ev.points + (preferEcho ? ev.echoes * 40 : 0);
    if (!best || rank > best.rank) best = { word: w.toUpperCase(), rank, ev };
  }
  return best;
}

function composeWord(state, word) {
  state.picked = [];
  const used = new Set();
  for (const ch of word) {
    const idx = state.rack.findIndex((l, i) => l === ch && !used.has(i));
    if (idx >= 0) { used.add(idx); state.picked.push(idx); }
  }
}

function playBest(state) {
  const best = bestWordFor(state);
  if (!best) return null;
  composeWord(state, best.word);
  playWord(state);
  state.hop = null; // settle instantly for staging
  return best;
}

function freeze(state) {
  state.frozen = true;
  state.time = 2.4;
}

function stageCover(state) {
  // A wide river, two leaps banked, third word composed with its
  // dotted leap arc showing — the game mid-flight.
  startLevel(state, 2);
  playBest(state);
  playBest(state);
  const best = bestWordFor(state, true);
  if (best) composeWord(state, best.word);
  state.timeLeft = 52;
  freeze(state);
}

function stageHowto(state) {
  startLevel(state, 0);
  state.screen = 'title';
  freeze(state);
}

function stagePlay(state) {
  // Deeper into a wider river than the cover: three leaps banked,
  // a fresh word composed, splash still in the air.
  startLevel(state, 3);
  playBest(state);
  playBest(state);
  playBest(state);
  const best = bestWordFor(state, true);
  if (best) composeWord(state, best.word);
  const p = stonePos(state, state.stone);
  spawnSplash(state, p.x, p.y + 4);
  spawnFloater(state, p.x, p.y - 46, '+' + (state.lastLeap ? state.lastLeap.points : 0), '#ffd166');
  state.timeLeft = 38;
  freeze(state);
}

function stageEnd(state) {
  startLevel(state, 0);
  let guard = 0;
  while (state.screen === 'play' && guard < 12) {
    playBest(state);
    guard += 1;
  }
  freeze(state);
}

export function applyShotStaging(state, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  if (shot === 'cover') stageCover(state);
  else if (shot === 'howto') stageHowto(state);
  else if (shot === 'play') stagePlay(state);
  else if (shot === 'end') stageEnd(state);
  else return false;
  return true;
}
