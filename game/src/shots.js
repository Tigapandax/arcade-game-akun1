// The autopilot and the screenshot scenes. The pilot plays the real
// rules: it kites the nearest threat, sidesteps bolts, leads its target
// and dashes out of corners, so ?auto=1, the ?shot= scenes and the
// headless balance tests all show what a competent run looks like.
// The weak pilot aims and fires but barely dodges; the game-over scene
// uses it, the way a hurried player gets caught.
import { FIELD, PLAYER, STEP } from './config.js';
import { PHASE_OVER, createWorld } from './world.js';

function nearestEnemy(state) {
  const player = state.player;
  let best = null;
  let bestD2 = Infinity;
  let closest = null;
  let closestD2 = Infinity;
  for (const enemy of state.enemies) {
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < closestD2) {
      closestD2 = d2;
      closest = enemy;
    }
    // Shooters are the priority target, the way a player hunts the
    // thing that is shooting at them before it fills the screen.
    const priority = enemy.type === 'shooter' ? 0.5 : enemy.type === 'boss' ? 0.85 : 1;
    if (d2 * priority < bestD2) {
      bestD2 = d2 * priority;
      best = enemy;
    }
  }
  // But a chaser already on top of the ship gets shot first.
  if (closest && closestD2 < 115 * 115) return closest;
  return best;
}

/** One step of pilot input. `skill` is 'strong' or 'weak'. */
export function autopilotInput(state, skill) {
  const player = state.player;
  const target = nearestEnemy(state);
  let moveX = 0;
  let moveY = 0;
  let dash = false;

  if (skill === 'weak') {
    moveX = (FIELD.width / 2 - player.x) / 400;
    moveY = (FIELD.height * 0.6 - player.y) / 400;
    if (target) {
      const dx = target.x - player.x;
      const dy = target.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 150) {
        moveX -= (dx / d) * 0.35;
        moveY -= (dy / d) * 0.35;
      }
    }
  } else {
    // Flee every close enemy, weighted by closeness; bolts get a
    // perpendicular sidestep when they are actually heading at us.
    for (const enemy of state.enemies) {
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      const danger = enemy.type === 'boss' ? 240 : 165;
      if (d < danger) {
        const weight = ((danger - d) / danger) * 2.4;
        moveX += (dx / d) * weight;
        moveY += (dy / d) * weight;
      }
      if (d < 58) dash = true;
    }
    for (const bolt of state.bolts) {
      const rx = player.x - bolt.x;
      const ry = player.y - bolt.y;
      const d = Math.hypot(rx, ry) || 1;
      if (d > 200) continue;
      // Closest approach of this bolt if both keep their velocity.
      const vx = player.vx - bolt.vx;
      const vy = player.vy - bolt.vy;
      const vv = vx * vx + vy * vy || 1;
      const t = Math.min(0.6, Math.max(0, -(rx * vx + ry * vy) / vv));
      const closest = Math.hypot(rx + vx * t, ry + vy * t);
      const boltSpeed = Math.hypot(bolt.vx, bolt.vy) || 1;
      if (closest < 21) {
        // On a collision course: sidestep, dash if it is close.
        const side = bolt.vx * ry - bolt.vy * rx > 0 ? 1 : -1;
        const weight = ((200 - d) / 200) * 2.4;
        moveX += (-bolt.vy / boltSpeed) * side * weight;
        moveY += (bolt.vx / boltSpeed) * side * weight;
        if (d < 52) dash = true;
      } else if (closest < 95 && t > 0.04) {
        // Graze-seeking: slide toward the bolt's line until the pass
        // will land inside the graze band. Risk is the scoring system,
        // so the pilot farms it the way a good player does.
        const nx = -bolt.vy / boltSpeed;
        const ny = bolt.vx / boltSpeed;
        const lineDist = rx * nx + ry * ny;
        const want = 30;
        const err = Math.abs(lineDist) - want;
        if (err > 4) {
          const toward = lineDist > 0 ? -1 : 1;
          const weight = Math.min(1.1, err / 60);
          moveX += nx * toward * weight;
          moveY += ny * toward * weight;
        }
      }
    }
    // Hold a firing range on the target, drift to pickups when safe,
    // and stay off the walls where the swarm corners you.
    let nearestD = Infinity;
    if (target) nearestD = Math.hypot(target.x - player.x, target.y - player.y);
    let pickup = null;
    for (const p of state.pickups) {
      const d = Math.hypot(p.x - player.x, p.y - player.y);
      if (d < 300 && (pickup === null || d < pickup.d)) pickup = { p, d };
    }
    if (pickup && nearestD > 120) {
      moveX += (pickup.p.x - player.x) / 160;
      moveY += (pickup.p.y - player.y) / 160;
    } else if (target) {
      const dx = target.x - player.x;
      const dy = target.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      const wanted = target.type === 'boss' ? 270 : 205;
      // Run down a kiting shooter instead of orbiting at its range.
      const chasing = target.type === 'shooter' && d > 250;
      const radial = (d - wanted) / (chasing ? 110 : 220);
      moveX += (dx / d) * radial;
      moveY += (dy / d) * radial;
      // Orbit slowly so bolts aimed at a fixed point keep missing.
      moveX += (-dy / d) * (chasing ? 0.08 : 0.32);
      moveY += (dx / d) * (chasing ? 0.08 : 0.32);
    } else {
      moveX += (FIELD.width / 2 - player.x) / 300;
      moveY += (FIELD.height / 2 - player.y) / 300;
    }
    const margin = 90;
    if (player.x < margin) moveX += (margin - player.x) / 40;
    if (player.x > FIELD.width - margin) moveX -= (player.x - (FIELD.width - margin)) / 40;
    if (player.y < margin + 30) moveY += (margin + 30 - player.y) / 40;
    if (player.y > FIELD.height - margin) moveY -= (player.y - (FIELD.height - margin)) / 40;
  }

  let aimX = player.x;
  let aimY = player.y - 100;
  let firing = false;
  if (target) {
    const d = Math.hypot(target.x - player.x, target.y - player.y);
    const lead = skill === 'strong' ? d / PLAYER.bulletSpeed : 0;
    aimX = target.x + (target.vx || 0) * lead;
    aimY = target.y + (target.vy || 0) * lead;
    firing = d < 470;
  }
  return { moveX, moveY, aimX, aimY, firing, dash: skill === 'strong' && dash };
}

/** The input of a player who never touches the controls. */
export function idleInput(state) {
  return { moveX: 0, moveY: 0, aimX: state.player.x, aimY: state.player.y - 100, firing: false, dash: false };
}

/**
 * Run one headless balance test: `seconds` of simulation under the
 * strong pilot ('auto') or no input at all ('idle'), then report the
 * numbers a tester checks: score, wave reached, lives left, and the
 * second the run ended, if it did.
 */
export function runSimTest(seed, mode, seconds) {
  const world = createWorld(seed);
  const steps = Math.floor(seconds / STEP);
  let overAt = null;
  let wave2At = null;
  let wave3At = null;
  for (let i = 0; i < steps; i += 1) {
    const input = mode === 'idle' ? idleInput(world.state) : autopilotInput(world.state, 'strong');
    world.step(STEP, input);
    if (wave2At === null && world.state.wave >= 2) wave2At = world.state.time;
    if (wave3At === null && world.state.wave >= 3) wave3At = world.state.time;
    if (world.state.phase === PHASE_OVER) {
      overAt = world.state.time;
      break;
    }
  }
  const s = world.state;
  return {
    mode,
    seed,
    seconds,
    score: s.score,
    wave: s.wave,
    waveReached: s.waveReached,
    lives: s.lives,
    kills: s.kills,
    grazes: s.grazes,
    over: s.phase === PHASE_OVER,
    overAt: overAt === null ? null : Math.round(overAt * 10) / 10,
    wave2At: wave2At === null ? null : Math.round(wave2At * 10) / 10,
    wave3At: wave3At === null ? null : Math.round(wave3At * 10) / 10,
    deathCause: s.deathCause,
  };
}

/**
 * Stage one screenshot scene on `world` by playing the real rules
 * forward: title drift, a wave-3 firefight, the wave-5 boss, or a
 * finished run. Returns the screen to draw over the frozen frame.
 */
export function stageShot(name, world, seed) {
  if (name === 'title') {
    world.startDemo();
    for (let i = 0; i < 2 / STEP; i += 1) world.stepDemo(STEP);
    return { screen: 'title' };
  }
  if (name === 'over') {
    for (let i = 0; i < 300 / STEP; i += 1) {
      world.step(STEP, autopilotInput(world.state, 'weak'));
      if (world.state.phase === PHASE_OVER) break;
    }
    for (let i = 0; i < 0.6 / STEP; i += 1) world.step(STEP, idleInput(world.state));
    return { screen: 'over' };
  }
  if (name === 'boss') {
    for (let i = 0; i < 300 / STEP; i += 1) {
      world.step(STEP, autopilotInput(world.state, 'strong'));
      const s = world.state;
      if (s.boss && s.boss.entered && s.boss.flash <= 0 && s.boss.hp < s.boss.maxHp * 0.82 && s.bolts.length >= 5) break;
      if (s.phase === PHASE_OVER) break;
    }
    return { screen: 'play' };
  }
  // 'action', the cover: the densest wave 3-4 firefight, found in two
  // passes over the same deterministic run: first note the busiest
  // moment (enemies and bolts weighted), then replay to that frame.
  const probe = createWorld(seed);
  let bestTime = -1;
  let bestDensity = -1;
  for (let i = 0; i < 240 / STEP; i += 1) {
    probe.step(STEP, autopilotInput(probe.state, 'strong'));
    const s = probe.state;
    if (s.phase === PHASE_OVER) break;
    if (s.wave >= 5) break;
    if (s.wave >= 3 && s.player.alive && s.player.x > 150 && s.player.x < 810 && s.player.y > 130 && s.player.y < 450) {
      // Only enemies fully inside the arena count toward the frame:
      // a cover full of half-spawned edge sprites reads as empty.
      const visible = s.enemies.filter((e) => e.x > 45 && e.x < FIELD.width - 45 && e.y > 65 && e.y < FIELD.height - 45);
      if (visible.length < 4) continue;
      const variety = new Set(visible.map((e) => e.type)).size;
      // Prefer a frame composed around the middle of the arena, so
      // the cover reads as a firefight instead of a corner skirmish.
      const centerDist = Math.hypot(s.player.x - FIELD.width / 2, s.player.y - FIELD.height * 0.55);
      const centrality = Math.max(0, 8 - centerDist / 45);
      const density = visible.length * 4 + s.bolts.length * 3 + variety * 3 + s.pickups.length * 2 + s.bullets.length * 0.5 + centrality;
      if (density > bestDensity) {
        bestDensity = density;
        bestTime = s.time;
      }
    }
  }
  const target = bestTime > 0 ? bestTime : 50;
  for (let i = 0; i < target / STEP; i += 1) {
    world.step(STEP, autopilotInput(world.state, 'strong'));
    if (world.state.phase === PHASE_OVER) break;
  }
  return { screen: 'play' };
}
