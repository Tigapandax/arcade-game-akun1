// PULSEFORGE entry point: wires input, the fixed-step simulation,
// rendering and sound together, and handles the screens around a run
// (title, play, pause, game over). URL switches used by testers:
// ?seed=N fixes the run, ?auto=1 lets the autopilot play, ?shot=NAME
// stages a screenshot scene, ?simtest=auto|idle runs a 60-second
// headless balance test and prints its numbers into the page.
import { FIELD, STEP } from './config.js';
import { initAudio, playEvent, toggleMute } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { autopilotInput, idleInput, runSimTest, stageShot } from './shots.js';
import { PHASE_OVER, createWorld } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const baseSeed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : 20261202;

function loadBest() {
  try {
    return Number(window.localStorage.getItem('pulseforge-best')) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem('pulseforge-best', String(value));
  } catch {
    // Storage can be unavailable; the game plays the same without it.
  }
}
let best = loadBest();

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = Math.floor(FIELD.width * scale) + 'px';
  canvas.style.height = Math.floor(FIELD.height * scale) + 'px';
  canvas.width = Math.floor(FIELD.width * scale * dpr);
  canvas.height = Math.floor(FIELD.height * scale * dpr);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const input = createInput(canvas);
let world = createWorld(baseSeed);
let screen = 'title';
let paused = false;
let auto = params.get('auto') === '1';
let runSeed = baseSeed;
world.startDemo();
// Attract mode: ?auto=1 skips the title and lets the pilot play.
if (auto && !params.get('shot') && !params.get('simtest')) {
  world = createWorld(baseSeed);
  screen = 'play';
}

function startRun() {
  runSeed = params.has('seed') ? baseSeed : Math.floor(Math.random() * 1000000000) + 1;
  world = createWorld(runSeed);
  screen = 'play';
  paused = false;
  status.textContent = 'Wave 1. Survive the swarm.';
}

function announce(state) {
  if (screen === 'play') {
    status.textContent = 'Score ' + state.score + ', lives ' + state.lives + ', wave ' + state.wave + '.';
  }
}

// Screenshot staging: freeze one staged frame and keep redrawing it.
const shot = params.get('shot');
if (shot) {
  world = createWorld(baseSeed);
  const staged = stageShot(shot, world, baseSeed);
  screen = staged.screen;
  if (screen === 'over') best = Math.max(best, world.state.finalScore);
  const draw = () => {
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
    render(ctx, world.state, screen, best);
    requestAnimationFrame(draw);
  };
  draw();
} else if (params.get('simtest')) {
  const mode = params.get('simtest') === 'idle' ? 'idle' : 'auto';
  const result = runSimTest(baseSeed, mode, 60);
  world = createWorld(baseSeed);
  for (let i = 0; i < 60 / STEP; i += 1) {
    world.step(STEP, mode === 'idle' ? idleInput(world.state) : autopilotInput(world.state, 'strong'));
    if (world.state.phase === PHASE_OVER) break;
  }
  screen = world.state.phase === PHASE_OVER ? 'over' : 'play';
  status.textContent = JSON.stringify(result);
  document.title = 'PULSEFORGE simtest ' + JSON.stringify(result);
  const draw = () => {
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
    render(ctx, world.state, screen, best);
    requestAnimationFrame(draw);
  };
  draw();
} else {
  let last = performance.now();
  let accumulator = 0;
  let announceTimer = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    accumulator += dt;

    if (input.consumePressed('KeyM')) toggleMute();
    if (screen === 'title') {
      if (input.consumePressed('Enter') || input.mouse.down) {
        initAudio();
        startRun();
      }
    } else if (screen === 'over') {
      if (input.consumePressed('KeyR') || input.consumePressed('Enter')) startRun();
    } else if (screen === 'play') {
      if (input.consumePressed('KeyP') || input.consumePressed('Escape')) paused = !paused;
      if (input.consumePressed('KeyR')) startRun();
    }

    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (screen === 'title') {
        world.stepDemo(STEP);
      } else if (screen === 'play' && !paused) {
        const stepInput = auto ? autopilotInput(world.state, 'strong') : input.read(world.state.player);
        const events = world.step(STEP, stepInput);
        for (const event of events) playEvent(event, world.state);
        if (world.state.phase === PHASE_OVER) {
          screen = 'over';
          if (world.state.finalScore > best) {
            best = world.state.finalScore;
            saveBest(best);
          }
          status.textContent = 'Game over. Final score ' + world.state.finalScore + ', wave ' + world.state.waveReached + '. Press R to restart.';
        }
      } else if (screen === 'over') {
        world.step(STEP, idleInput(world.state));
      }
    }

    announceTimer -= dt;
    if (announceTimer <= 0) {
      announceTimer = 2;
      announce(world.state);
    }
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
    render(ctx, world.state, paused && screen === 'play' ? 'paused' : screen, best);
  };
  requestAnimationFrame(frame);
}

canvas.addEventListener('mousedown', () => initAudio());
window.addEventListener('keydown', () => initAudio());
