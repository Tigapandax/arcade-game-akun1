// PULSEFORGE tuning: every number that shapes a run lives here so the
// balance can be read at a glance. The arena is a fixed 960x540 logical
// field; the renderer scales it to whatever window the game opens in.
export const FIELD = { width: 960, height: 540 };
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 13,
  speed: 268,
  dashSpeed: 640,
  dashTime: 0.16,
  dashCooldown: 1.1,
  fireRate: 7,
  bulletSpeed: 640,
  bulletRadius: 4,
  invulnerableTime: 1.6,
  startLives: 3,
  maxLives: 5,
  extraLifeEvery: 25000,
};

export const ENEMY_TYPES = {
  chaser: { hp: 2, radius: 14, speed: 118, score: 100, cost: 1 },
  weaver: { hp: 2, radius: 13, speed: 152, score: 150, cost: 2 },
  shooter: { hp: 4, radius: 15, speed: 96, score: 250, cost: 3 },
  splitter: { hp: 4, radius: 19, speed: 74, score: 200, cost: 3 },
  mini: { hp: 1, radius: 9, speed: 196, score: 50, cost: 0 },
};

export const BOSS = { radius: 46, score: 5000, everyWaves: 5 };

export const SCORING = {
  grazeRadius: 44,
  grazeMeter: 8,
  grazeMultiplier: 0.25,
  killMultiplier: 0.06,
  maxMultiplier: 8,
  decayDelay: 2.2,
  decayRate: 0.35,
  pointBlankRange: 96,
  pointBlankBonus: 1.5,
  waveClearBonus: 500,
  overforgeTime: 6,
  overforgeFireBoost: 1.8,
};

export const PICKUPS = {
  dropChance: 0.09,
  spreadTime: 12,
  radius: 12,
  lifetime: 9,
};

/** Enemy budget points a wave may spend; grows so later waves last longer. */
export function waveBudget(wave) {
  return 14 + wave * 7;
}

/** Seconds between spawns inside a wave; tightens as waves climb. */
export function spawnInterval(wave) {
  return Math.max(0.3, 0.85 - wave * 0.045);
}

/** Most enemies alive at once; the arena stays readable, never a wall. */
export function aliveCap(wave) {
  return Math.min(22, 11 + wave);
}

/** Speed multiplier for enemies on a wave; capped so kiting stays possible. */
export function enemySpeedScale(wave) {
  return Math.min(1.55, 1 + (wave - 1) * 0.045);
}

/** Boss hit points on its wave. */
export function bossHp(wave) {
  return 80 + wave * 14;
}
