// config.js — tuning for Lexicon Leap: levels, scoring, and layout.
// Every name here is invented for this game.

export const VIEW_W = 1024;
export const VIEW_H = 640;

export const RACK_SIZE = 7;
export const MIN_WORD = 3;

// Scoring: a word pays per letter, repeated letters echo for extra,
// and riding the current letter pays a flat bonus.
export const POINTS_PER_LETTER = 10;
export const ECHO_POINTS = 5; // per repeat of a letter already in the word
export const CURRENT_BONUS = 15; // word contains the current letter
export const CURRENT_LEAP_BONUS = 1; // extra stone for riding the current

// A level is a river to cross: stones to hop, words allowed, seconds.
export const LEVELS = [
  { stones: 12, words: 7, seconds: 80, name: 'Calm Creek' },
  { stones: 16, words: 7, seconds: 75, name: 'Reed Run' },
  { stones: 20, words: 8, seconds: 70, name: 'Frogfall Rapids' },
  { stones: 24, words: 8, seconds: 65, name: 'The Wide Water' },
  { stones: 28, words: 9, seconds: 60, name: 'Moonlit Crossing' },
];

export function levelFor(index) {
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  return {
    stones: 28 + extra * 2,
    words: 10,
    seconds: Math.max(55, 70 - extra * 3),
    name: 'Endless River ' + extra,
  };
}

// Letters the current can carry, weighted toward letters players can use.
export const CURRENT_LETTERS = 'EAIONRSTLUPDMCHBGFKWYV'.split('');

// Scene layout: the river runs left to right across the middle band.
export const SCENE = {
  top: 56,
  bottom: 404,
  bankLeft: 64,
  bankRight: 960,
  stoneY: 300,
};

// Rack and word-slot geometry, shared by render and input.
export const RACK = { x: 258, y: 510, tile: 64, gap: 10 };
export const SLOT = { y: 438, chip: 46, gap: 8 };

export function rackTileRect(i) {
  return { x: RACK.x + i * (RACK.tile + RACK.gap), y: RACK.y, w: RACK.tile, h: RACK.tile };
}

export const BUTTONS = {
  play: { x: 258, y: 586, w: 200, h: 42, label: 'LEAP!  (Enter)' },
  clear: { x: 472, y: 586, w: 130, h: 42, label: 'CLEAR' },
  shuffle: { x: 616, y: 586, w: 150, h: 42, label: 'SHUFFLE' },
  start: { x: 362, y: 508, w: 300, h: 50, label: 'START LEAPING' },
  next: { x: 362, y: 492, w: 300, h: 48, label: 'NEXT RIVER' },
  retry: { x: 362, y: 492, w: 300, h: 48, label: 'TRY AGAIN' },
};
