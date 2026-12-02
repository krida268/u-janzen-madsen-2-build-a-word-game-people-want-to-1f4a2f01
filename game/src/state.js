// state.js — the whole game state: river, frog, rack, clock, score.
import { CURRENT_LETTERS, levelFor } from './config.js';
import { dealRack, refillRack } from './words.js';
import { evaluateWord, checkWord, tilesForWord } from './rules.js';

// Small deterministic RNG so screenshot staging replays exactly.
export function makeRng(seed) {
  let s = (seed | 0) || 1;
  return function rng() {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

export function createState(seed) {
  return {
    seed: seed | 0,
    rng: makeRng(seed),
    screen: 'title', // title | play | end
    levelIndex: 0,
    score: 0,
    bestLeap: 0,
    wordsPlayed: 0,
    // per-level fields, set by startLevel
    level: null,
    stone: 0, // frog position: 0 = home bank, stones = far bank
    wordsLeft: 0,
    timeLeft: 0,
    rack: [],
    picked: [], // rack indices currently composing the word
    currentLetter: 'E',
    message: '',
    messageKind: 'info', // info | good | bad
    lastLeap: null, // { word, leap, points, fromStone } for feedback
    hop: null, // animation: { from, to, t }
    particles: [],
    floaters: [],
    history: [], // words played this level, for the end screen
    won: false,
    time: 0,
    frozen: false,
    muted: false,
    shake: 0,
  };
}

export function startLevel(state, levelIndex) {
  state.levelIndex = levelIndex;
  state.level = levelFor(levelIndex);
  state.stone = 0;
  state.wordsLeft = state.level.words;
  state.timeLeft = state.level.seconds;
  state.rack = dealRack(state.rng);
  state.picked = [];
  state.currentLetter = drawCurrentLetter(state);
  state.message = 'Cross ' + state.level.stones + ' stones in ' + state.level.words + ' words. Unique letters = leap distance!';
  state.messageKind = 'info';
  state.lastLeap = null;
  state.hop = null;
  state.history = [];
  state.won = false;
  state.screen = 'play';
}

function drawCurrentLetter(state) {
  return CURRENT_LETTERS[Math.floor(state.rng() * CURRENT_LETTERS.length)];
}

export function currentWord(state) {
  return state.picked.map((i) => state.rack[i]).join('');
}

export function stonesLeft(state) {
  return state.level.stones - state.stone;
}

// Play the composed word. Returns 'leap' | 'win' | 'lose' | 'deny'.
export function playWord(state) {
  const word = currentWord(state);
  const check = checkWord(word, state.rack);
  if (!check.ok) {
    state.message = check.reason;
    state.messageKind = 'bad';
    state.shake = 0.35;
    return 'deny';
  }
  const ev = evaluateWord(word, state.rack, state.currentLetter);
  const from = state.stone;
  const to = Math.min(state.level.stones, from + ev.leap);
  state.stone = to;
  state.score += ev.points;
  state.wordsLeft -= 1;
  state.wordsPlayed += 1;
  state.bestLeap = Math.max(state.bestLeap, ev.leap);
  state.history.push({ word, leap: ev.leap, points: ev.points });
  state.lastLeap = { ...ev, fromStone: from, toStone: to };
  state.hop = { from, to, t: 0 };
  const used = tilesForWord(state.rack, word);
  state.rack = refillRack(state.rack, used, state.rng);
  state.picked = [];
  state.currentLetter = drawCurrentLetter(state);
  if (to >= state.level.stones) {
    state.won = true;
    state.screen = 'end';
    state.message = 'You crossed the ' + state.level.name + '!';
    state.messageKind = 'good';
    return 'win';
  }
  if (state.wordsLeft <= 0) {
    state.won = false;
    state.screen = 'end';
    state.message = 'Out of words — the current wins this time.';
    state.messageKind = 'bad';
    return 'lose';
  }
  state.message = word + ' leaps ' + ev.leap + ' stone' + (ev.leap === 1 ? '' : 's')
    + ' for +' + ev.points + ' pts' + (ev.ridesCurrent ? ' (rode the current!)' : '') + '.';
  state.messageKind = 'good';
  return 'leap';
}

export function tickClock(state, dt) {
  if (state.screen !== 'play' || state.frozen) return null;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.won = false;
    state.screen = 'end';
    state.message = 'Time ran out — the river keeps its secret.';
    state.messageKind = 'bad';
    return 'lose';
  }
  return null;
}
