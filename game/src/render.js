// All drawing for PULSEFORGE: the arena, bold readable sprites, the
// HUD (score at the top, lives in the corner, wave number), and the
// title, pause and game-over screens. High contrast on purpose: the
// nearest threat should be obvious at a glance, even shrunk.
import { FIELD } from './config.js';
import { PHASE_OVER } from './world.js';

const COLORS = {
  bgTop: '#0b1026',
  bgBottom: '#141b3d',
  grid: 'rgba(120,150,255,0.10)',
  border: '#3d5bff',
  player: '#35f1ff',
  playerCore: '#ffffff',
  bullet: '#bffcff',
  bolt: '#ffd23e',
  chaser: '#ff4757',
  weaver: '#ff8c2e',
  shooter: '#ff3ec8',
  splitter: '#2ee66b',
  mini: '#8dff57',
  boss: '#b45cff',
  text: '#f4f7ff',
  dim: '#aebbe8',
  gold: '#ffd23e',
};

function shape(ctx, points, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawBackground(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, COLORS.bgTop);
  grad.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = COLORS.grid;
  for (let x = 30; x < FIELD.width; x += 60) {
    for (let y = 30; y < FIELD.height; y += 60) {
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }
  }
  // A slow forge glow in the middle of the arena floor.
  const glow = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 30, FIELD.width / 2, FIELD.height / 2, 330);
  glow.addColorStop(0, 'rgba(70,110,255,0.13)');
  glow.addColorStop(1, 'rgba(70,110,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, FIELD.width - 8, FIELD.height - 8);
  ctx.strokeStyle = 'rgba(140,170,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(10, 10, FIELD.width - 20, FIELD.height - 20);
  void state;
}

function drawPlayer(ctx, state) {
  const p = state.player;
  if (!p.alive) return;
  if (p.invulnerable > 0 && Math.floor(state.time * 14) % 2 === 0 && p.dashTimer <= 0) {
    ctx.globalAlpha = 0.35;
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.aim);
  // Engine flame.
  const flame = 10 + Math.sin(state.time * 31) * 3 + (p.dashTimer > 0 ? 14 : 0);
  shape(ctx, [[-12, -5], [-12 - flame, 0], [-12, 5]], p.dashTimer > 0 ? '#ffd23e' : '#ff8c2e');
  // Hull: a bright dart with a white forge core.
  shape(ctx, [[17, 0], [-11, -11], [-6, 0], [-11, 11]], COLORS.player, '#e8feff');
  ctx.beginPath();
  ctx.arc(2, 0, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = state.overforge > 0 ? COLORS.gold : COLORS.playerCore;
  ctx.fill();
  ctx.restore();
  if (p.shield) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 9 + Math.sin(state.time * 5) * 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(90,200,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawEnemy(ctx, enemy, state) {
  const flash = enemy.flash > 0;
  const player = state.player;
  const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  if (enemy.type === 'chaser') {
    ctx.rotate(angle);
    shape(ctx, [[16, 0], [-10, -11], [-5, 0], [-10, 11]], flash ? '#ffffff' : COLORS.chaser, '#ffd7db');
    ctx.beginPath();
    ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  } else if (enemy.type === 'weaver') {
    ctx.rotate(state.time * 2.4 + enemy.wobble);
    shape(ctx, [[0, -15], [11, 0], [0, 15], [-11, 0]], flash ? '#ffffff' : COLORS.weaver, '#ffe3c4');
    shape(ctx, [[0, -7], [5, 0], [0, 7], [-5, 0]], '#7a2d00');
  } else if (enemy.type === 'shooter') {
    ctx.rotate(angle);
    shape(ctx, [[-13, -13], [13, -13], [13, 13], [-13, 13]], flash ? '#ffffff' : COLORS.shooter, '#ffd2f2');
    shape(ctx, [[16, -4], [24, 0], [16, 4]], '#ffd2f2');
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#2b0030';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.bolt;
    ctx.fill();
  } else if (enemy.type === 'splitter') {
    ctx.rotate(state.time * 0.9 + enemy.wobble);
    const pts = [];
    for (let i = 0; i < 6; i += 1) pts.push([Math.cos((i / 6) * Math.PI * 2) * 19, Math.sin((i / 6) * Math.PI * 2) * 19]);
    shape(ctx, pts, flash ? '#ffffff' : COLORS.splitter, '#d2ffe0');
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#063d1a';
    ctx.fill();
  } else if (enemy.type === 'mini') {
    ctx.rotate(angle);
    shape(ctx, [[11, 0], [-7, -7], [-7, 7]], flash ? '#ffffff' : COLORS.mini, '#eaffd9');
  } else if (enemy.type === 'boss') {
    ctx.rotate(state.time * 0.5);
    const pts = [];
    for (let i = 0; i < 6; i += 1) pts.push([Math.cos((i / 6) * Math.PI * 2) * 46, Math.sin((i / 6) * Math.PI * 2) * 46]);
    shape(ctx, pts, flash ? '#ffffff' : COLORS.boss, '#ecd9ff');
    ctx.rotate(-state.time * 1.1);
    const inner = [];
    for (let i = 0; i < 6; i += 1) inner.push([Math.cos((i / 6) * Math.PI * 2) * 28, Math.sin((i / 6) * Math.PI * 2) * 28]);
    shape(ctx, inner, '#3a1166', '#ecd9ff');
    ctx.beginPath();
    ctx.arc(0, 0, 11 + Math.sin(state.time * 6) * 2, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.bolt;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
  }
  ctx.restore();
  if (enemy.maxHp > 2 && enemy.type !== 'boss') {
    const w = enemy.radius * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(enemy.x - w / 2, enemy.y - enemy.radius - 11, w, 4);
    ctx.fillStyle = '#7dff8a';
    ctx.fillRect(enemy.x - w / 2, enemy.y - enemy.radius - 11, w * (enemy.hp / enemy.maxHp), 4);
  }
}

function drawPickup(ctx, pickup, state) {
  const pulse = 1 + Math.sin(state.time * 6 + pickup.x) * 0.12;
  const blink = pickup.life < 2 && Math.floor(state.time * 8) % 2 === 0;
  if (blink) return;
  ctx.save();
  ctx.translate(pickup.x, pickup.y);
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (pickup.kind === 'spread') {
    shape(ctx, [[0, -11], [4, 2], [11, -6], [7, 9], [0, 4], [-7, 9], [-11, -6], [-4, 2]], '#35f1ff', '#e8feff');
  } else if (pickup.kind === 'shield') {
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.strokeStyle = '#5ac8ff';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#dff4ff';
    ctx.fill();
  } else {
    const pts = [];
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? 12 : 5;
      pts.push([Math.cos((i / 8) * Math.PI * 2) * r, Math.sin((i / 8) * Math.PI * 2) * r]);
    }
    shape(ctx, pts, '#ffb02e', '#fff1d6');
  }
  ctx.restore();
  ctx.font = '700 10px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  const label = pickup.kind === 'spread' ? 'TRIPLE' : pickup.kind === 'shield' ? 'SHIELD' : 'BOMB';
  ctx.fillText(label, pickup.x, pickup.y + 28);
}

function drawParticles(ctx, state) {
  const kindColors = {
    chaser: '#ff6b78', weaver: '#ffab5e', shooter: '#ff7ae0', splitter: '#5eff8f',
    mini: '#b6ff8a', boss: '#cf9dff', player: '#7df6ff', shield: '#8adcff',
    spark: '#ffffff', graze: '#ffe97a', trail: '#35f1ff',
  };
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = kindColors[p.kind] || '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife) + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / (f.maxLife * 0.6));
    if (f.kind === 'hurt') {
      ctx.font = '900 20px Arial, sans-serif';
      ctx.fillStyle = '#ff5b6a';
    } else if (f.kind === 'overforge') {
      ctx.font = '900 24px Arial, sans-serif';
      ctx.fillStyle = COLORS.gold;
    } else if (f.kind === 'graze') {
      ctx.font = '800 13px Arial, sans-serif';
      ctx.fillStyle = '#ffe97a';
    } else if (f.kind === 'close') {
      ctx.font = '800 15px Arial, sans-serif';
      ctx.fillStyle = '#ffb02e';
    } else if (f.kind === 'life' || f.kind === 'pickup' || f.kind === 'shield') {
      ctx.font = '800 15px Arial, sans-serif';
      ctx.fillStyle = '#7dff8a';
    } else {
      ctx.font = '700 14px Arial, sans-serif';
      ctx.fillStyle = COLORS.text;
    }
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHeart(ctx, x, y, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-11, -4, -5, -13, 0, -6);
  ctx.bezierCurveTo(5, -13, 11, -4, 0, 6);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ff4757';
    ctx.fill();
    ctx.strokeStyle = '#ffd7db';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, state, best, showBossBar) {
  // Score at the top, big enough to read in a thumbnail.
  ctx.textAlign = 'center';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('S C O R E', FIELD.width / 2, 24);
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 56);
  // Multiplier and forge meter under the score.
  const multText = 'x' + state.multiplier.toFixed(1);
  ctx.font = '900 19px Arial, sans-serif';
  ctx.fillStyle = state.overforge > 0 ? COLORS.gold : state.multiplier >= 3 ? '#ffb02e' : COLORS.dim;
  ctx.fillText(state.overforge > 0 ? 'OVERFORGE ' + multText : multText, FIELD.width / 2, 78);
  const barW = 190;
  const barX = FIELD.width / 2 - barW / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(barX, 84, barW, 8);
  const fill = state.overforge > 0 ? state.overforge / 6 : state.meter / 100;
  ctx.fillStyle = state.overforge > 0 ? COLORS.gold : '#35f1ff';
  ctx.fillRect(barX, 84, barW * Math.max(0, Math.min(1, fill)), 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(barX, 84, barW, 8);
  ctx.font = '700 9px Arial, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('F O R G E', FIELD.width / 2, 103);

  // Lives counted in the top-left corner.
  ctx.textAlign = 'left';
  ctx.font = '700 12px Arial, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('LIVES', 22, 26);
  for (let i = 0; i < 5; i += 1) {
    if (i < Math.max(3, state.lives)) drawHeart(ctx, 36 + i * 26, 48, i < state.lives);
  }
  if (state.player.shield) {
    ctx.font = '800 12px Arial, sans-serif';
    ctx.fillStyle = '#8adcff';
    ctx.fillText('SHIELD', 22, 74);
  }
  if (state.player.spread > 0) {
    ctx.font = '800 12px Arial, sans-serif';
    ctx.fillStyle = '#35f1ff';
    ctx.fillText('TRIPLE ' + Math.ceil(state.player.spread) + 's', 22, 90);
  }

  // Wave number in the top-right corner, enemies left beneath it.
  ctx.textAlign = 'right';
  ctx.font = '700 12px Arial, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('WAVE', FIELD.width - 22, 26);
  ctx.font = '900 32px Arial, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(state.wave), FIELD.width - 22, 56);
  ctx.font = '700 12px Arial, sans-serif';
  ctx.fillStyle = COLORS.dim;
  const left = state.enemies.length + (state.budget > 0 ? Math.ceil(state.budget / 2) : 0);
  ctx.fillText(left + ' HOSTILES', FIELD.width - 22, 74);
  if (best > 0) {
    ctx.fillText('BEST ' + best, FIELD.width - 22, 90);
  }

  // Boss health across the top, under the HUD (never on the
  // game-over screen, where it would stripe through the headline).
  if (state.boss && showBossBar) {
    const w = 420;
    const x = FIELD.width / 2 - w / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x, 110, w, 12);
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(x, 110, w * Math.max(0, state.boss.hp / state.boss.maxHp), 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(x, 110, w, 12);
    ctx.textAlign = 'center';
    ctx.font = '800 12px Arial, sans-serif';
    ctx.fillStyle = '#ffd7db';
    ctx.fillText('FORGE WARDEN', FIELD.width / 2, 138);
  }

  // Dash readiness, bottom-left: a small honest cooldown readout.
  const dashReady = state.player.dashCooldown <= 0;
  ctx.textAlign = 'left';
  ctx.font = '700 11px Arial, sans-serif';
  ctx.fillStyle = dashReady ? '#7dff8a' : 'rgba(255,255,255,0.4)';
  ctx.fillText(dashReady ? 'DASH READY' : 'DASH ...', 22, FIELD.height - 16);
}

function drawBanner(ctx, state) {
  if (state.bannerTime <= 0 || !state.banner) return;
  const alpha = Math.min(1, state.bannerTime / 0.4);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = '900 46px Arial, sans-serif';
  ctx.fillStyle = state.banner.includes('CLEAR') ? '#7dff8a' : state.banner.includes('WARDEN') ? '#ff5b6a' : COLORS.text;
  ctx.fillText(state.banner, FIELD.width / 2, FIELD.height * 0.36);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, state, best) {
  ctx.textAlign = 'center';
  ctx.font = '900 62px Arial, sans-serif';
  ctx.fillStyle = COLORS.player;
  ctx.fillText('PULSEFORGE', FIELD.width / 2, 116);
  ctx.font = '700 17px Arial, sans-serif';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('Graze their fire. Forge your multiplier.', FIELD.width / 2, 146);
  const boxW = 540;
  const boxH = 196;
  const boxX = FIELD.width / 2 - boxW / 2;
  const boxY = 168;
  ctx.fillStyle = 'rgba(6,9,24,0.94)';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX, boxY, boxW, boxH);
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = COLORS.text;
  const lines = [
    'WASD / Arrows — move        Mouse — aim, hold to fire',
    'SHIFT / Right-click — dash through danger',
    'Skim enemy bolts to GRAZE: multiplier up, forge fills',
    'Point-blank kills pay extra. Three hits end the run.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, boxY + 42 + i * 30));
  ctx.font = '900 22px Arial, sans-serif';
  ctx.fillStyle = Math.floor(state.time * 2) % 2 === 0 ? '#7dff8a' : COLORS.text;
  ctx.fillText('PRESS ENTER OR CLICK TO START', FIELD.width / 2, boxY + 172);
  if (best > 0) {
    ctx.font = '700 14px Arial, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('BEST SCORE ' + best, FIELD.width / 2, boxY + boxH + 26);
  }
}

function drawGameOver(ctx, state, best) {
  ctx.fillStyle = 'rgba(8,4,14,0.82)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = '900 58px Arial, sans-serif';
  ctx.fillStyle = '#ff4757';
  ctx.fillText('GAME OVER', FIELD.width / 2, 170);
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Downed by ' + (state.deathCause || 'the swarm'), FIELD.width / 2, 200);
  ctx.font = '700 14px Arial, sans-serif';
  ctx.fillText('F I N A L   S C O R E', FIELD.width / 2, 242);
  ctx.font = '900 52px Arial, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(state.finalScore).padStart(6, '0'), FIELD.width / 2, 292);
  ctx.font = '800 19px Arial, sans-serif';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('WAVE REACHED ' + state.waveReached + '    KILLS ' + state.kills + '    GRAZES ' + state.grazes, FIELD.width / 2, 332);
  if (best > 0) {
    ctx.font = '700 15px Arial, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('BEST ' + best + (state.finalScore >= best ? ' — NEW BEST!' : ''), FIELD.width / 2, 362);
  }
  ctx.font = '900 21px Arial, sans-serif';
  ctx.fillStyle = Math.floor(state.time * 2) % 2 === 0 ? '#7dff8a' : COLORS.text;
  ctx.fillText('PRESS R TO RESTART', FIELD.width / 2, 412);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,9,24,0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = '900 44px Arial, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 6);
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('P or ESC to resume · R to restart', FIELD.width / 2, FIELD.height / 2 + 28);
}

/**
 * Draw one frame. `screen` is 'title', 'play', 'over' or 'paused';
 * `best` is the stored best score shown in the corners.
 */
export function render(ctx, state, screen, best) {
  ctx.save();
  if (state.shake > 0.2) {
    const sx = Math.sin(state.time * 91) * state.shake * 0.5;
    const sy = Math.cos(state.time * 113) * state.shake * 0.5;
    ctx.translate(sx, sy);
  }
  drawBackground(ctx, state);
  for (const pickup of state.pickups) drawPickup(ctx, pickup, state);
  for (const enemy of state.enemies) drawEnemy(ctx, enemy, state);
  // Enemy bolts: bright orbs with a hot core, impossible to miss.
  for (const bolt of state.bolts) {
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, bolt.radius + 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,160,40,0.35)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, bolt.radius, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.bolt;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 2, 0, Math.PI * 2);
    ctx.fillStyle = '#fffbe8';
    ctx.fill();
  }
  for (const bullet of state.bullets) {
    ctx.strokeStyle = state.overforge > 0 ? COLORS.gold : COLORS.bullet;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(bullet.x - bullet.vx * 0.016, bullet.y - bullet.vy * 0.016);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.stroke();
  }
  drawPlayer(ctx, state);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();

  if (state.flash > 0.02) {
    ctx.fillStyle = 'rgba(255,50,60,' + (state.flash * 0.32).toFixed(3) + ')';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  if (screen === 'title') {
    drawTitle(ctx, state, best);
    return;
  }
  drawHud(ctx, state, best, screen === 'play' || screen === 'paused');
  if (screen === 'play') {
    drawBanner(ctx, state);
    ctx.textAlign = 'center';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillStyle = 'rgba(200,212,255,0.55)';
    ctx.fillText('WASD move · Mouse aim + fire · SHIFT dash · P pause · M mute', FIELD.width / 2, FIELD.height - 16);
  } else if (screen === 'over' || state.phase === PHASE_OVER) {
    drawGameOver(ctx, state, best);
  } else if (screen === 'paused') {
    drawPaused(ctx);
  }
}
