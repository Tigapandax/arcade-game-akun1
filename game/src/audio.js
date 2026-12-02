// Synthesized sound effects: short Web Audio blips, no audio files.
// The context starts on the first user gesture; M mutes. Every world
// event the player should hear about has a voice here.
let context = null;
let master = null;
let muted = false;
let lastShootAt = 0;

export function initAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = 0.22;
  master.connect(context.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.22;
  return muted;
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!context || muted) return;
  const t0 = context.currentTime + (delay || 0);
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, delay) {
  if (!context || muted) return;
  const t0 = context.currentTime + (delay || 0);
  const length = Math.floor(context.sampleRate * dur);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1600;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(t0);
}

/** Play the voice for one world event; `state` tunes pitch and urgency. */
export function playEvent(name, state) {
  if (!context || muted) return;
  const now = context.currentTime;
  switch (name) {
    case 'shoot':
      if (now - lastShootAt < 0.05) return;
      lastShootAt = now;
      tone(state && state.overforge > 0 ? 980 : 760, 0.07, 'square', 0.05, 320);
      break;
    case 'hit':
      tone(240, 0.05, 'square', 0.06, 140);
      break;
    case 'explode':
      noise(0.22, 0.16);
      tone(160, 0.18, 'sawtooth', 0.08, 50);
      break;
    case 'bossDown':
      noise(0.7, 0.3);
      tone(90, 0.7, 'sawtooth', 0.16, 32);
      tone(523, 0.16, 'square', 0.08, null, 0.1);
      tone(784, 0.22, 'square', 0.08, null, 0.24);
      break;
    case 'graze': {
      const step = state ? Math.min(12, Math.floor(state.multiplier * 2)) : 0;
      tone(660 * Math.pow(1.059, step), 0.09, 'sine', 0.09, 990 * Math.pow(1.059, step));
      break;
    }
    case 'playerHit':
      noise(0.3, 0.24);
      tone(220, 0.3, 'sawtooth', 0.14, 55);
      break;
    case 'shieldBreak':
      tone(1180, 0.14, 'triangle', 0.12, 300);
      break;
    case 'dash':
      noise(0.12, 0.07);
      tone(420, 0.12, 'sine', 0.05, 840);
      break;
    case 'pickup':
      tone(587, 0.09, 'square', 0.07);
      tone(880, 0.12, 'square', 0.07, null, 0.07);
      break;
    case 'extraLife':
      tone(523, 0.1, 'square', 0.08);
      tone(659, 0.1, 'square', 0.08, null, 0.09);
      tone(784, 0.16, 'square', 0.08, null, 0.18);
      break;
    case 'overforge':
      tone(392, 0.1, 'sawtooth', 0.08, 784);
      tone(784, 0.18, 'sawtooth', 0.08, 1175, 0.08);
      break;
    case 'wave':
      tone(440, 0.1, 'square', 0.06);
      tone(660, 0.14, 'square', 0.06, null, 0.09);
      break;
    case 'waveClear':
      tone(523, 0.1, 'square', 0.07);
      tone(659, 0.1, 'square', 0.07, null, 0.09);
      tone(784, 0.1, 'square', 0.07, null, 0.18);
      tone(1047, 0.2, 'square', 0.07, null, 0.27);
      break;
    case 'boss':
      tone(98, 0.5, 'sawtooth', 0.16, 65);
      tone(147, 0.5, 'sawtooth', 0.12, 98, 0.12);
      break;
    case 'burst':
      tone(180, 0.2, 'sawtooth', 0.06, 90);
      break;
    case 'enemyShoot':
      tone(300, 0.08, 'square', 0.025, 180);
      break;
    case 'gameOver':
      tone(392, 0.22, 'sawtooth', 0.1, 370);
      tone(330, 0.22, 'sawtooth', 0.1, 311, 0.2);
      tone(262, 0.5, 'sawtooth', 0.12, 130, 0.4);
      break;
    default:
      break;
  }
}
