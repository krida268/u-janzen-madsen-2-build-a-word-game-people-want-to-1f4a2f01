// rules.js — the wordplay heart of Lexicon Leap: how a word becomes
// a leap. Unique letters carry the frog; repeated letters echo for
// points; the current letter adds one more stone.
import {
  POINTS_PER_LETTER, ECHO_POINTS, CURRENT_BONUS, CURRENT_LEAP_BONUS, MIN_WORD,
} from './config.js';
import { isWord, canForm } from './words.js';

// Score one candidate word against the rack and the current letter.
// Returns everything the HUD needs to preview the leap live.
export function evaluateWord(word, rackLetters, currentLetter) {
  const w = word.toUpperCase();
  const counts = {};
  for (const ch of w) counts[ch] = (counts[ch] || 0) + 1;
  const unique = Object.keys(counts).length;
  let echoes = 0;
  for (const ch of Object.keys(counts)) echoes += counts[ch] - 1;
  const ridesCurrent = w.includes(currentLetter);
  const leap = unique + (ridesCurrent ? CURRENT_LEAP_BONUS : 0);
  const points = w.length * POINTS_PER_LETTER
    + echoes * ECHO_POINTS
    + (ridesCurrent ? CURRENT_BONUS : 0);
  return { word: w, unique, echoes, ridesCurrent, leap, points };
}

// Validate a word the player wants to play. Returns { ok } or
// { ok: false, reason } with a player-readable reason.
export function checkWord(word, rackLetters) {
  const w = word.toUpperCase();
  if (w.length < MIN_WORD) return { ok: false, reason: 'Words need at least ' + MIN_WORD + ' letters.' };
  if (!canForm(rackLetters, w)) return { ok: false, reason: 'Those letters are not on your tiles.' };
  if (!isWord(w)) return { ok: false, reason: '"' + w + '" is not in the Lexicon.' };
  return { ok: true };
}

// Which rack tiles does this word consume? Greedy left-to-right match;
// returns tile indices, or null if the rack cannot form the word.
export function tilesForWord(rackLetters, word) {
  const used = new Array(rackLetters.length).fill(false);
  const indices = [];
  for (const ch of word.toUpperCase()) {
    let found = -1;
    for (let i = 0; i < rackLetters.length; i++) {
      if (!used[i] && rackLetters[i] === ch) { found = i; break; }
    }
    if (found < 0) return null;
    used[found] = true;
    indices.push(found);
  }
  return indices;
}
