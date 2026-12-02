// audio.js — tiny synthesized WebAudio sounds. No audio files, no network.
let ctx = null;

function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gainValue, slideTo, delay) {
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const t = ac.currentTime + (delay || 0);
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(gainValue || 0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function splash(dur) {
  const ac = audioContext();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const gain = ac.createGain();
  gain.gain.value = 0.1;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

export function playSound(state, kind) {
  if (state.muted) return;
  try {
    if (kind === 'pick') tone(660, 0.06, 'triangle', 0.05);
    else if (kind === 'unpick') tone(440, 0.06, 'triangle', 0.04);
    else if (kind === 'hop') { tone(300, 0.16, 'sine', 0.09, 640); splash(0.18); }
    else if (kind === 'deny') tone(150, 0.16, 'sawtooth', 0.05, 100);
    else if (kind === 'win') { tone(523, 0.14, 'triangle', 0.09); tone(659, 0.14, 'triangle', 0.09, null, 0.1); tone(784, 0.22, 'triangle', 0.1, null, 0.2); }
    else if (kind === 'lose') { tone(330, 0.2, 'sine', 0.08, 220); splash(0.3); }
    else if (kind === 'click') tone(700, 0.05, 'sine', 0.04);
  } catch (err) {
    // Sound is decoration; a blocked AudioContext must never break play.
  }
}
