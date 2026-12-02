// Headless balance tests for PULSEFORGE, runnable with plain Node:
//   node tools/sim-test.mjs
// For each seed it runs 60 seconds under the strong autopilot and 60
// seconds with no input at all, then one 180-second autopilot run.
// A healthy build: the pilot clears waves and scores, the idle run
// ends in game over well inside the minute.
import { runSimTest } from '../game/src/shots.js';

const seeds = [99, 2024, 42, 7, 1];
for (const seed of seeds) {
  console.log(JSON.stringify(runSimTest(seed, 'auto', 60)));
  console.log(JSON.stringify(runSimTest(seed, 'idle', 60)));
}
console.log(JSON.stringify(runSimTest(99, 'auto', 180)));
