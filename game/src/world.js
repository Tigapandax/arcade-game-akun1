// The PULSEFORGE simulation: player, enemies, bolts, waves, scoring.
// Pure logic with no DOM, stepped at a fixed rate, so the browser game,
// the screenshot scenes and the headless tests all run the same rules.
// One rule to learn in ten seconds: shoot the swarm, graze their fire to
// forge your multiplier, and do not get touched.
import { BOSS, ENEMY_TYPES, FIELD, PICKUPS, PLAYER, SCORING, aliveCap, bossHp, enemySpeedScale, spawnInterval, waveBudget } from './config.js';
import { makeRandom } from './random.js';

export const PHASE_PLAY = 'play';
export const PHASE_WAVE_CLEAR = 'waveclear';
export const PHASE_OVER = 'over';
export const PHASE_DEMO = 'demo';

const BOLT_RADIUS = 5;
const BOLT_SPEED = 296;
const WAVE_CLEAR_TIME = 2.4;
const ENEMY_NAMES = {
  chaser: 'a Chaser dart',
  weaver: 'a Weaver',
  shooter: 'a Shooter bolt',
  splitter: 'a Splitter',
  mini: 'a Mini',
  boss: 'the Forge Warden',
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

/** A fresh run: wave 1 about to spawn, three lives, multiplier at x1. */
export function createWorld(seed) {
  const random = makeRandom(seed);
  const state = {
    time: 0,
    phase: PHASE_PLAY,
    score: 0,
    lives: PLAYER.startLives,
    wave: 0,
    kills: 0,
    grazes: 0,
    multiplier: 1,
    meter: 0,
    overforge: 0,
    lastScoreAction: -99,
    nextExtraLife: PLAYER.extraLifeEvery,
    deathCause: '',
    finalScore: 0,
    waveReached: 1,
    shake: 0,
    flash: 0,
    banner: '',
    bannerTime: 0,
    player: null,
    enemies: [],
    bullets: [],
    bolts: [],
    pickups: [],
    particles: [],
    floaters: [],
    events: [],
    budget: 0,
    spawnTimer: 0,
    phaseTimer: 0,
    boss: null,
  };

  function freshPlayer() {
    return {
      x: FIELD.width / 2,
      y: FIELD.height * 0.62,
      vx: 0,
      vy: 0,
      aim: -Math.PI / 2,
      radius: PLAYER.radius,
      fireTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashX: 0,
      dashY: -1,
      invulnerable: 0,
      spread: 0,
      shield: false,
      alive: true,
    };
  }
  state.player = freshPlayer();

  function addFloater(x, y, text, kind) {
    if (state.floaters.length > 24) state.floaters.shift();
    state.floaters.push({ x, y, text, kind: kind || 'score', life: 0.9, maxLife: 0.9 });
  }

  function burst(x, y, count, speed, life, kind) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: random.range(life * 0.5, life),
        maxLife: life,
        kind,
        size: random.range(2, 4.5),
      });
    }
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  }

  function edgeSpawnPoint() {
    const side = random.int(4);
    const m = 26;
    if (side === 0) return { x: random.range(m, FIELD.width - m), y: -m };
    if (side === 1) return { x: random.range(m, FIELD.width - m), y: FIELD.height + m };
    if (side === 2) return { x: -m, y: random.range(m, FIELD.height - m) };
    return { x: FIELD.width + m, y: random.range(m, FIELD.height - m) };
  }

  function pickEnemyType(wave) {
    const table = [['chaser', 10]];
    if (wave >= 2) table.push(['weaver', 4 + wave * 0.4]);
    if (wave >= 2) table.push(['shooter', 3 + wave * 0.4]);
    if (wave >= 3) table.push(['splitter', 2 + wave * 0.3]);
    let total = 0;
    for (const [, w] of table) total += w;
    let roll = random.next() * total;
    for (const [type, w] of table) {
      roll -= w;
      if (roll <= 0) return type;
    }
    return 'chaser';
  }

  function spawnEnemy(type, at) {
    const spec = ENEMY_TYPES[type];
    const point = at || edgeSpawnPoint();
    const enemy = {
      type,
      x: point.x,
      y: point.y,
      vx: 0,
      vy: 0,
      hp: spec.hp,
      maxHp: spec.hp,
      radius: spec.radius,
      score: spec.score,
      wobble: random.range(0, Math.PI * 2),
      fireTimer: type === 'shooter' ? random.range(0.6, 1.2) : random.range(1.0, 2.2),
      flash: 0,
      strafe: random.chance(0.5) ? 1 : -1,
      age: 0,
      entered: Boolean(at),
    };
    state.enemies.push(enemy);
    return enemy;
  }

  function spawnBoss() {
    const hp = bossHp(state.wave);
    const boss = {
      type: 'boss',
      x: FIELD.width / 2,
      y: -60,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      radius: BOSS.radius,
      score: BOSS.score,
      wobble: 0,
      fireTimer: 2.0,
      burstTimer: 3.4,
      spawnTimer: 4.5,
      flash: 0,
      strafe: 1,
      age: 0,
      entered: false,
    };
    state.enemies.push(boss);
    state.boss = boss;
    state.banner = 'FORGE WARDEN';
    state.bannerTime = 2.2;
    state.events.push('boss');
  }

  function startWave(wave) {
    state.wave = wave;
    state.waveReached = Math.max(state.waveReached, wave);
    state.phase = PHASE_PLAY;
    state.budget = waveBudget(wave);
    state.spawnTimer = 0.5;
    state.banner = 'WAVE ' + wave;
    state.bannerTime = 1.8;
    state.events.push('wave');
    if (wave % BOSS.everyWaves === 0) {
      state.budget = Math.floor(state.budget * 0.35);
      spawnBoss();
    }
  }

  function addScore(base, x, y, close) {
    const overforgeBonus = state.overforge > 0 ? 2 : 1;
    const gained = Math.round(base * state.multiplier * (close ? SCORING.pointBlankBonus : 1) * overforgeBonus);
    state.score += gained;
    state.lastScoreAction = state.time;
    addFloater(x, y, '+' + gained + (close ? ' CLOSE!' : ''), close ? 'close' : 'score');
    if (state.score >= state.nextExtraLife) {
      state.nextExtraLife += PLAYER.extraLifeEvery;
      if (state.lives < PLAYER.maxLives) {
        state.lives += 1;
        addFloater(state.player.x, state.player.y - 30, 'EXTRA LIFE', 'life');
        state.events.push('extraLife');
      }
    }
    return gained;
  }

  function dropPickup(x, y) {
    const kind = random.pick(['spread', 'shield', 'bomb']);
    state.pickups.push({ kind, x, y, vx: random.range(-30, 30), vy: random.range(-30, 30), life: PICKUPS.lifetime, radius: PICKUPS.radius });
  }

  function killEnemy(enemy, byBomb) {
    state.kills += 1;
    const player = state.player;
    const close = !byBomb && dist2(enemy.x, enemy.y, player.x, player.y) < SCORING.pointBlankRange * SCORING.pointBlankRange;
    addScore(enemy.score, enemy.x, enemy.y, close);
    state.multiplier = Math.min(SCORING.maxMultiplier, state.multiplier + SCORING.killMultiplier);
    if (state.overforge <= 0) state.meter = Math.min(100, state.meter + 1.5);
    if (state.meter >= 100 && state.overforge <= 0) {
      state.overforge = SCORING.overforgeTime;
      state.meter = 0;
      addFloater(player.x, player.y - 34, 'OVERFORGE!', 'overforge');
      state.events.push('overforge');
    }
    burst(enemy.x, enemy.y, enemy.type === 'boss' ? 70 : 16, enemy.type === 'boss' ? 340 : 220, 0.6, enemy.type);
    state.events.push(enemy.type === 'boss' ? 'bossDown' : 'explode');
    if (enemy.type === 'splitter') {
      for (let i = 0; i < 3; i += 1) {
        const mini = spawnEnemy('mini', { x: enemy.x + random.range(-14, 14), y: enemy.y + random.range(-14, 14) });
        mini.vx = random.range(-90, 90);
        mini.vy = random.range(-90, 90);
      }
    }
    if (enemy.type === 'boss') {
      state.boss = null;
      state.shake = Math.max(state.shake, 14);
      state.flash = 0.5;
      for (const other of state.enemies) {
        if (other !== enemy && other.hp > 0) {
          other.hp = 0;
          burst(other.x, other.y, 10, 200, 0.5, other.type);
        }
      }
      state.budget = 0;
    } else if (enemy.type !== 'mini' && random.chance(PICKUPS.dropChance)) {
      dropPickup(enemy.x, enemy.y);
    }
  }

  function hurtPlayer(causeType) {
    const player = state.player;
    if (!player.alive || player.invulnerable > 0 || player.dashTimer > 0) return;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = PLAYER.invulnerableTime;
      addFloater(player.x, player.y - 26, 'SHIELD DOWN', 'shield');
      burst(player.x, player.y, 18, 240, 0.45, 'shield');
      state.events.push('shieldBreak');
      return;
    }
    state.lives -= 1;
    state.deathCause = ENEMY_NAMES[causeType] || 'the swarm';
    state.multiplier = Math.max(1, state.multiplier / 2);
    state.meter = Math.floor(state.meter / 2);
    state.shake = Math.max(state.shake, 12);
    state.flash = 0.45;
    burst(player.x, player.y, 26, 280, 0.7, 'player');
    addFloater(player.x, player.y - 30, 'HULL BREACH', 'hurt');
    state.events.push('playerHit');
    if (state.lives <= 0) {
      player.alive = false;
      state.phase = PHASE_OVER;
      state.finalScore = state.score;
      state.waveReached = state.wave;
      state.events.push('gameOver');
    } else {
      player.invulnerable = PLAYER.invulnerableTime;
    }
  }

  function fireBolt(x, y, angle, speed) {
    state.bolts.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: BOLT_RADIUS, grazed: false, life: 5 });
  }

  function stepPlayer(dt, input) {
    const player = state.player;
    if (!player.alive) return;
    player.aim = Math.atan2(input.aimY - player.y, input.aimX - player.x);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.spread = Math.max(0, player.spread - dt);

    let moveX = input.moveX;
    let moveY = input.moveY;
    const moveLen = Math.hypot(moveX, moveY);
    if (moveLen > 1) {
      moveX /= moveLen;
      moveY /= moveLen;
    }
    if (input.dash && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      if (moveLen > 0.1) {
        player.dashX = moveX;
        player.dashY = moveY;
      } else {
        player.dashX = Math.cos(player.aim);
        player.dashY = Math.sin(player.aim);
      }
      state.events.push('dash');
    }
    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.vx = player.dashX * PLAYER.dashSpeed;
      player.vy = player.dashY * PLAYER.dashSpeed;
      state.particles.push({ x: player.x, y: player.y, vx: -player.vx * 0.12, vy: -player.vy * 0.12, life: 0.3, maxLife: 0.3, kind: 'trail', size: 5 });
    } else {
      player.vx = moveX * PLAYER.speed;
      player.vy = moveY * PLAYER.speed;
    }
    player.x = clamp(player.x + player.vx * dt, player.radius, FIELD.width - player.radius);
    player.y = clamp(player.y + player.vy * dt, player.radius, FIELD.height - player.radius);

    player.fireTimer -= dt;
    if (input.firing && player.fireTimer <= 0) {
      const rate = PLAYER.fireRate * (state.overforge > 0 ? SCORING.overforgeFireBoost : 1);
      player.fireTimer = 1 / rate;
      const angles = player.spread > 0 ? [player.aim - 0.15, player.aim, player.aim + 0.15] : [player.aim];
      for (const angle of angles) {
        state.bullets.push({
          x: player.x + Math.cos(angle) * 16,
          y: player.y + Math.sin(angle) * 16,
          vx: Math.cos(angle) * PLAYER.bulletSpeed + player.vx * 0.25,
          vy: Math.sin(angle) * PLAYER.bulletSpeed + player.vy * 0.25,
          radius: PLAYER.bulletRadius,
          life: 1.1,
        });
      }
      state.events.push('shoot');
    }
  }

  function stepEnemy(enemy, dt) {
    const player = state.player;
    const spec = enemy.type === 'boss' ? null : ENEMY_TYPES[enemy.type];
    const scale = enemySpeedScale(state.wave);
    enemy.age += dt;
    enemy.flash = Math.max(0, enemy.flash - dt);
    const toPlayer = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    const dPlayer = Math.hypot(player.x - enemy.x, player.y - enemy.y);

    if (enemy.type === 'boss') {
      if (!enemy.entered) {
        enemy.y += 95 * dt;
        if (enemy.y >= 176) enemy.entered = true;
      } else {
        enemy.x = FIELD.width / 2 + Math.sin(state.time * 0.55) * 250;
        enemy.y = 176 + Math.sin(state.time * 1.1) * 26;
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0) {
          enemy.fireTimer = 1.7;
          for (const spread of [-0.16, 0, 0.16]) fireBolt(enemy.x, enemy.y + 30, toPlayer + spread, BOLT_SPEED * 1.08);
          state.events.push('enemyShoot');
        }
        enemy.burstTimer -= dt;
        if (enemy.burstTimer <= 0) {
          enemy.burstTimer = 3.1;
          const base = random.range(0, Math.PI * 2);
          for (let i = 0; i < 14; i += 1) fireBolt(enemy.x, enemy.y, base + (i / 14) * Math.PI * 2, BOLT_SPEED * 0.82);
          state.events.push('burst');
        }
        enemy.spawnTimer -= dt;
        if (enemy.spawnTimer <= 0) {
          enemy.spawnTimer = 5.2;
          if (state.enemies.length < aliveCap(state.wave) + 4) {
            spawnEnemy('mini', { x: enemy.x - 50, y: enemy.y + 20 });
            spawnEnemy('mini', { x: enemy.x + 50, y: enemy.y + 20 });
          }
        }
      }
      return;
    }

    let angle = toPlayer;
    let speed = spec.speed * scale;
    if (enemy.type === 'weaver') {
      angle += Math.sin(state.time * 3.4 + enemy.wobble) * 0.85;
    } else if (enemy.type === 'shooter' && enemy.entered) {
      // Kites the player: backs off fast when chased, strafes at range,
      // and keeps firing bolt pairs the player must graze or dodge.
      // (Before it has entered the arena it simply approaches, like
      // every other enemy, so it can never orbit outside the walls.)
      if (dPlayer < 275) {
        angle = toPlayer + Math.PI + enemy.strafe * 0.35;
        speed *= 1.65;
      } else if (dPlayer < 345) angle = toPlayer + enemy.strafe * (Math.PI / 2);
      if (random.chance(dt * 0.25)) enemy.strafe *= -1;
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0 && dPlayer < 480 && enemy.x > 0 && enemy.x < FIELD.width && enemy.y > 0 && enemy.y < FIELD.height) {
        enemy.fireTimer = random.range(1.3, 1.9);
        // A pair of bolts with a little lead on the player's drift:
        // dodging one tends to graze the other, which is the game.
        const leadAngle = Math.atan2(player.y + player.vy * 0.32 - enemy.y, player.x + player.vx * 0.32 - enemy.x);
        fireBolt(enemy.x, enemy.y, leadAngle - 0.085, BOLT_SPEED);
        fireBolt(enemy.x, enemy.y, leadAngle + 0.085, BOLT_SPEED);
        state.events.push('enemyShoot');
      }
    } else if (enemy.type === 'mini') {
      angle += Math.sin(state.time * 6 + enemy.wobble) * 0.35;
    }
    const steer = enemy.type === 'mini' ? 3.2 : 2.2;
    enemy.vx += (Math.cos(angle) * speed - enemy.vx) * Math.min(1, steer * dt);
    enemy.vy += (Math.sin(angle) * speed - enemy.vy) * Math.min(1, steer * dt);
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    // Enemies enter from outside, but once inside they stay inside:
    // a kiting shooter must never flee through the wall out of reach.
    if (enemy.x > 0 && enemy.x < FIELD.width && enemy.y > 0 && enemy.y < FIELD.height) enemy.entered = true;
    if (enemy.entered) {
      enemy.x = clamp(enemy.x, 14, FIELD.width - 14);
      enemy.y = clamp(enemy.y, 14, FIELD.height - 14);
    }

    // Soft separation so the swarm reads as individuals, not one blob.
    for (const other of state.enemies) {
      if (other === enemy) continue;
      const d2 = dist2(enemy.x, enemy.y, other.x, other.y);
      const min = enemy.radius + other.radius;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5;
        enemy.x += (enemy.x - other.x) * push * 0.4;
        enemy.y += (enemy.y - other.y) * push * 0.4;
      }
    }
  }

  function stepSpawning(dt) {
    if (state.budget <= 0) return;
    state.spawnTimer -= dt;
    if (state.spawnTimer > 0) return;
    state.spawnTimer = spawnInterval(state.wave);
    if (state.enemies.length >= aliveCap(state.wave)) return;
    const type = pickEnemyType(state.wave);
    const cost = ENEMY_TYPES[type].cost;
    if (cost > state.budget && state.budget > 0) {
      state.budget -= 1;
      spawnEnemy('chaser');
      return;
    }
    state.budget -= cost;
    spawnEnemy(type);
  }

  function stepCombat(dt) {
    const player = state.player;
    for (const bullet of state.bullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
    }
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      for (const bullet of state.bullets) {
        if (bullet.life <= 0) continue;
        const rr = enemy.radius + bullet.radius;
        if (dist2(bullet.x, bullet.y, enemy.x, enemy.y) < rr * rr) {
          bullet.life = 0;
          enemy.hp -= 1;
          enemy.flash = 0.09;
          burst(bullet.x, bullet.y, 3, 140, 0.25, 'spark');
          if (enemy.hp <= 0) killEnemy(enemy, false);
          else state.events.push('hit');
          break;
        }
      }
    }
    state.bullets = state.bullets.filter((b) => b.life > 0 && b.x > -30 && b.x < FIELD.width + 30 && b.y > -30 && b.y < FIELD.height + 30);
    state.enemies = state.enemies.filter((e) => e.hp > 0);

    for (const bolt of state.bolts) {
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (!player.alive) continue;
      const d2 = dist2(bolt.x, bolt.y, player.x, player.y);
      const hitR = player.radius + bolt.radius;
      if (d2 < hitR * hitR) {
        if (player.invulnerable <= 0 && player.dashTimer <= 0) {
          bolt.life = 0;
          hurtPlayer('shooter');
        }
      } else if (!bolt.grazed && d2 < SCORING.grazeRadius * SCORING.grazeRadius) {
        bolt.grazed = true;
        state.grazes += 1;
        state.meter = Math.min(100, state.meter + SCORING.grazeMeter);
        state.multiplier = Math.min(SCORING.maxMultiplier, state.multiplier + SCORING.grazeMultiplier);
        state.lastScoreAction = state.time;
        burst(player.x, player.y, 4, 120, 0.3, 'graze');
        if (state.grazes % 3 === 1) addFloater(player.x + 18, player.y - 18, 'GRAZE', 'graze');
        state.events.push('graze');
        if (state.meter >= 100 && state.overforge <= 0) {
          state.overforge = SCORING.overforgeTime;
          state.meter = 0;
          addFloater(player.x, player.y - 34, 'OVERFORGE!', 'overforge');
          state.events.push('overforge');
        }
      }
    }
    state.bolts = state.bolts.filter((b) => b.life > 0 && b.x > -40 && b.x < FIELD.width + 40 && b.y > -40 && b.y < FIELD.height + 40);

    if (player.alive) {
      for (const enemy of state.enemies) {
        const rr = enemy.radius + player.radius - 2;
        if (dist2(enemy.x, enemy.y, player.x, player.y) < rr * rr) {
          if (player.invulnerable <= 0 && player.dashTimer <= 0) {
            hurtPlayer(enemy.type);
            if (enemy.type !== 'boss') {
              enemy.hp = 0;
              burst(enemy.x, enemy.y, 14, 220, 0.5, enemy.type);
            }
          }
        }
      }
      state.enemies = state.enemies.filter((e) => e.hp > 0);
    }
  }

  function stepPickups(dt) {
    const player = state.player;
    for (const pickup of state.pickups) {
      pickup.life -= dt;
      const d2 = dist2(pickup.x, pickup.y, player.x, player.y);
      if (player.alive && d2 < 90 * 90) {
        const d = Math.sqrt(d2) || 1;
        pickup.vx += ((player.x - pickup.x) / d) * 520 * dt;
        pickup.vy += ((player.y - pickup.y) / d) * 520 * dt;
      }
      pickup.vx *= 1 - 2.4 * dt;
      pickup.vy *= 1 - 2.4 * dt;
      pickup.x += pickup.vx * dt;
      pickup.y += pickup.vy * dt;
      const rr = player.radius + pickup.radius + 4;
      if (player.alive && d2 < rr * rr) {
        pickup.life = 0;
        if (pickup.kind === 'spread') {
          player.spread = PICKUPS.spreadTime;
          addFloater(player.x, player.y - 28, 'TRIPLE SHOT', 'pickup');
        } else if (pickup.kind === 'shield') {
          player.shield = true;
          addFloater(player.x, player.y - 28, 'SHIELD UP', 'pickup');
        } else {
          addFloater(player.x, player.y - 28, 'PULSE BOMB', 'pickup');
          state.flash = 0.6;
          state.shake = Math.max(state.shake, 10);
          state.bolts = [];
          for (const enemy of state.enemies) {
            if (enemy.type === 'boss') {
              enemy.hp -= 15;
              enemy.flash = 0.2;
              if (enemy.hp <= 0) killEnemy(enemy, true);
            } else if (enemy.hp > 0) {
              enemy.hp = 0;
              killEnemy(enemy, true);
            }
          }
          state.enemies = state.enemies.filter((e) => e.hp > 0);
        }
        state.events.push('pickup');
      }
    }
    state.pickups = state.pickups.filter((p) => p.life > 0);
  }

  function stepFx(dt) {
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.8 * dt;
      p.vy *= 1 - 2.8 * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floaters) {
      f.y -= 34 * dt;
      f.life -= dt;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    state.shake = Math.max(0, state.shake - 42 * dt);
    state.flash = Math.max(0, state.flash - 1.8 * dt);
    state.bannerTime = Math.max(0, state.bannerTime - dt);
  }

  /** Advance the run one fixed step under `input`. */
  function step(dt, input) {
    state.events = [];
    state.time += dt;
    if (state.phase === PHASE_OVER) {
      stepFx(dt);
      return state.events;
    }
    if (state.phase === PHASE_WAVE_CLEAR) {
      state.phaseTimer -= dt;
      stepPlayer(dt, input);
      stepPickups(dt);
      stepFx(dt);
      if (state.phaseTimer <= 0) startWave(state.wave + 1);
      return state.events;
    }
    stepPlayer(dt, input);
    stepSpawning(dt);
    for (const enemy of state.enemies) stepEnemy(enemy, dt);
    stepCombat(dt);
    stepPickups(dt);
    if (state.overforge > 0) state.overforge -= dt;
    if (state.time - state.lastScoreAction > SCORING.decayDelay && state.multiplier > 1) {
      state.multiplier = Math.max(1, state.multiplier - SCORING.decayRate * dt);
    }
    stepFx(dt);
    if (state.phase === PHASE_PLAY && state.budget <= 0 && state.enemies.length === 0 && state.player.alive) {
      state.phase = PHASE_WAVE_CLEAR;
      state.phaseTimer = WAVE_CLEAR_TIME;
      state.banner = 'WAVE ' + state.wave + ' CLEAR';
      state.bannerTime = WAVE_CLEAR_TIME;
      addScore(SCORING.waveClearBonus + state.wave * 50, FIELD.width / 2, FIELD.height * 0.4, false);
      state.events.push('waveClear');
    }
    return state.events;
  }

  /** Title-screen drift: decorative enemies wandering, nobody can die. */
  function startDemo() {
    state.phase = PHASE_DEMO;
    state.enemies = [];
    const types = ['chaser', 'weaver', 'shooter', 'splitter', 'chaser', 'mini', 'weaver', 'chaser', 'shooter'];
    for (const type of types) {
      const enemy = spawnEnemy(type, { x: random.range(70, FIELD.width - 70), y: random.range(90, FIELD.height - 90) });
      enemy.vx = random.range(-45, 45);
      enemy.vy = random.range(-45, 45);
    }
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height * 0.66;
  }

  function stepDemo(dt) {
    state.time += dt;
    state.events = [];
    for (const enemy of state.enemies) {
      enemy.wobble += dt * 1.7;
      enemy.x += (enemy.vx + Math.cos(enemy.wobble) * 14) * dt;
      enemy.y += (enemy.vy + Math.sin(enemy.wobble * 1.3) * 14) * dt;
      if (enemy.x < 40 || enemy.x > FIELD.width - 40) enemy.vx *= -1;
      if (enemy.y < 70 || enemy.y > FIELD.height - 50) enemy.vy *= -1;
      enemy.x = clamp(enemy.x, 30, FIELD.width - 30);
      enemy.y = clamp(enemy.y, 60, FIELD.height - 40);
    }
    stepFx(dt);
  }

  startWave(1);
  return { state, step, startDemo, stepDemo, startWave };
}
