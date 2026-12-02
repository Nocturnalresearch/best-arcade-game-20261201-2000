// LUMEN SWARM — entities: player, enemies (4 kinds), bullets, enemy orbs,
// particles, pickups and floating score text. Creation, update and draw
// for each kind live here; the game loop in main.js owns the lists and
// the collisions between them.

import { ENEMIES, ORB, PLAYER, VIEW_W, VIEW_H } from './config.js';
import { randRange } from './random.js';

// ---------------------------------------------------------------- player

export function makePlayer() {
  return {
    x: VIEW_W / 2,
    y: VIEW_H / 2 + 60,
    vx: 0,
    vy: 0,
    r: PLAYER.radius,
    angle: -Math.PI / 2,
    fireT: 0,
    dashT: 0,
    dashCd: 0,
    dashX: 0,
    dashY: 0,
    invulnT: 0,
  };
}

export function drawPlayer(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Flicker while invulnerable so the mercy window is visible.
  if (p.invulnT > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.rotate(p.angle);
  ctx.shadowColor = '#7df9ff';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#dffaff';
  ctx.strokeStyle = '#37e6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Engine flame.
  const flame = 8 + Math.sin(time * 30) * 3;
  ctx.shadowColor = '#ff9a3c';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-6 - flame, 0);
  ctx.lineTo(-6, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- enemies

export function makeEnemy(kind, x, y, wave, rng) {
  const def = ENEMIES[kind];
  const speedBoost = 1 + (wave - 1) * 0.05;
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    r: def.radius,
    hp: def.hp,
    speed: def.speed * speedBoost,
    score: def.score,
    color: def.color,
    glow: def.glow,
    t: randRange(rng, 0, 10),
    angle: randRange(rng, 0, Math.PI * 2),
    orbitAngle: randRange(rng, 0, Math.PI * 2),
    orbitDir: rng() < 0.5 ? -1 : 1,
    lungeT: 0,
    lungeCd: randRange(rng, 1.2, 2.4),
    lungeX: 0,
    lungeY: 0,
    fireT: randRange(rng, 1.2, 2.6),
    grazed: false,
    flash: 0,
    spawnT: 0.25, // scale-in after the telegraph ring
  };
}

// ctx: { player, rng, spawnOrb(x, y, vx, vy) }
export function updateEnemy(e, dt, ctx) {
  e.t += dt;
  if (e.flash > 0) e.flash -= dt;
  if (e.spawnT > 0) {
    e.spawnT -= dt;
    return; // still materialising, does not move or shoot yet
  }
  const p = ctx.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  if (e.kind === 'ember' || e.kind === 'splitter') {
    // Drifts toward the player, steering smoothly.
    e.vx += (nx * e.speed - e.vx) * Math.min(1, dt * 3);
    e.vy += (ny * e.speed - e.vy) * Math.min(1, dt * 3);
    e.angle = Math.atan2(e.vy, e.vx);
  } else if (e.kind === 'dart') {
    if (e.lungeT > 0) {
      e.lungeT -= dt;
      e.vx = e.lungeX * 430;
      e.vy = e.lungeY * 430;
    } else {
      e.lungeCd -= dt;
      // Creep toward the player while winding up.
      e.vx += (nx * e.speed * 0.55 - e.vx) * Math.min(1, dt * 3);
      e.vy += (ny * e.speed * 0.55 - e.vy) * Math.min(1, dt * 3);
      if (e.lungeCd <= 0) {
        e.lungeX = nx;
        e.lungeY = ny;
        e.lungeT = 0.45;
        e.lungeCd = randRange(ctx.rng, 1.8, 2.8);
      }
    }
    e.angle = Math.atan2(e.vy, e.vx);
  } else if (e.kind === 'orbiter') {
    // Circles the player at range and fires slow orbs.
    e.orbitAngle += e.orbitDir * dt * 0.85;
    const tx = p.x + Math.cos(e.orbitAngle) * 230;
    const ty = p.y + Math.sin(e.orbitAngle) * 230;
    const gx = tx - e.x;
    const gy = ty - e.y;
    const gd = Math.hypot(gx, gy) || 1;
    e.vx = (gx / gd) * e.speed;
    e.vy = (gy / gd) * e.speed;
    e.angle += dt * 2;
    e.fireT -= dt;
    if (e.fireT <= 0 && dist < 520) {
      e.fireT = randRange(ctx.rng, 2.0, 2.8);
      ctx.spawnOrb(e.x, e.y, nx * ORB.speed, ny * ORB.speed);
    }
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
  // Soft bounce off the arena walls so nothing gets stuck outside.
  if (e.x < e.r) { e.x = e.r; e.vx = Math.abs(e.vx); }
  if (e.x > VIEW_W - e.r) { e.x = VIEW_W - e.r; e.vx = -Math.abs(e.vx); }
  if (e.y < e.r) { e.y = e.r; e.vy = Math.abs(e.vy); }
  if (e.y > VIEW_H - e.r) { e.y = VIEW_H - e.r; e.vy = -Math.abs(e.vy); }
}

function traceShape(ctx, e) {
  const r = e.r;
  ctx.beginPath();
  if (e.kind === 'ember') {
    ctx.moveTo(r, 0);
    ctx.lineTo(-r * 0.8, r * 0.75);
    ctx.lineTo(-r * 0.4, 0);
    ctx.lineTo(-r * 0.8, -r * 0.75);
    ctx.closePath();
  } else if (e.kind === 'dart') {
    ctx.moveTo(r * 1.25, 0);
    ctx.lineTo(0, r * 0.7);
    ctx.lineTo(-r * 1.25, 0);
    ctx.lineTo(0, -r * 0.7);
    ctx.closePath();
  } else if (e.kind === 'splitter') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    // orbiter: ring
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  }
}

export function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  let scale = 1;
  if (e.spawnT > 0) scale = Math.max(0.15, 1 - e.spawnT / 0.25);
  ctx.scale(scale, scale);
  ctx.rotate(e.angle);
  ctx.shadowColor = e.glow;
  ctx.shadowBlur = 16;
  traceShape(ctx, e);
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Inner detail so kinds read apart even when small.
  if (e.kind === 'splitter') {
    ctx.fillStyle = 'rgba(4,6,15,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'orbiter') {
    ctx.fillStyle = '#eaffb0';
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'dart' && e.lungeT <= 0 && e.lungeCd < 0.5) {
    // Telegraph the lunge: the diamond flashes white just before it fires.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- bullets & orbs

export function makeBullet(x, y, angle) {
  const speed = 780;
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: 4,
    life: 1.1,
  };
}

export function drawBullet(ctx, b) {
  ctx.save();
  ctx.shadowColor = '#7df9ff';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#bff6ff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function makeOrb(x, y, vx, vy) {
  return { x, y, vx, vy, r: ORB.radius, life: ORB.life };
}

export function drawOrb(ctx, o, time) {
  ctx.save();
  const pulse = 1 + Math.sin(time * 10 + o.x) * 0.15;
  ctx.translate(o.x, o.y);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = '#ff2e88';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ff5da2';
  ctx.beginPath();
  ctx.arc(0, 0, o.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd7ea';
  ctx.beginPath();
  ctx.arc(0, 0, o.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- particles

export function makeParticleBurst(x, y, color, count, rng, speed = 260) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = randRange(rng, speed * 0.25, speed);
    out.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: randRange(rng, 0.35, 0.8),
      maxLife: 0.8,
      color,
      size: randRange(rng, 2, 5),
    });
  }
  return out;
}

export function drawParticle(ctx, p) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
  ctx.fillStyle = p.color;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- pickups

export function makePickup(kind, x, y, rng) {
  return {
    kind,
    x,
    y,
    vx: randRange(rng, -20, 20),
    vy: randRange(rng, -20, 20),
    t: randRange(rng, 0, Math.PI * 2),
    life: 12,
  };
}

const PICKUP_COLORS = { shield: '#37e6ff', rapid: '#ffd23e', bomb: '#ff4f5e' };

export function drawPickup(ctx, p, time) {
  const color = PICKUP_COLORS[p.kind];
  const bob = Math.sin(time * 3 + p.t) * 3;
  const blink = p.life < 3 ? (Math.floor(time * 8) % 2 === 0 ? 0.4 : 1) : 1;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.globalAlpha = blink;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(4,6,15,0.9)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (p.kind === 'shield') {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'rapid') {
    ctx.beginPath();
    ctx.moveTo(2, -8);
    ctx.lineTo(-4, 1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-2, 8);
    ctx.lineTo(4, -1);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fill();
  } else {
    // bomb: filled circle with a fuse spark
    ctx.beginPath();
    ctx.arc(0, 1, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-1, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- floating text

export function makeFloatText(x, y, text, color) {
  return { x, y, vy: -46, text, color, life: 1, maxLife: 1 };
}

export function drawFloatText(ctx, f) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
  ctx.font = 'bold 17px monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = f.color;
  ctx.shadowColor = f.color;
  ctx.shadowBlur = 8;
  ctx.fillText(f.text, f.x, f.y);
  ctx.restore();
}
