// LUMEN SWARM — game loop, state machine, collisions, scoring and the
// deterministic screenshot states (?shot=start|play|play2|end&seed=N).
// States: start -> playing <-> paused -> gameover -> playing (Enter).
// The loop runs on requestAnimationFrame with delta-time movement.

import {
  BEST_KEY,
  COMBO_MAX,
  COMBO_STEP,
  ENEMIES,
  GRAZE_DIST,
  GRAZE_SCORE,
  MAX_PARTICLES,
  ORB,
  PICKUP_DROP_CHANCE,
  PLAYER,
  RAPID_DURATION,
  VIEW_H,
  VIEW_W,
  WAVE_BONUS,
} from './config.js';
import { mulberry32, randPick, randRange } from './random.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import {
  drawBullet,
  drawEnemy,
  drawFloatText,
  drawOrb,
  drawParticle,
  drawPickup,
  drawPlayer,
  makeBullet,
  makeEnemy,
  makeFloatText,
  makeOrb,
  makeParticleBurst,
  makePickup,
  makePlayer,
  updateEnemy,
} from './entities.js';
import { edgeSpawn, spawnInterval, waveComposition } from './waves.js';
import {
  drawBanner,
  drawGameOverScreen,
  drawHUD,
  drawPauseScreen,
  drawStarfield,
  drawStartScreen,
  makeStars,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const sfx = new Sfx();

// ---------------------------------------------------------------- state

const g = {
  state: 'start', // start | playing | paused | gameover
  time: 0,
  score: 0,
  finalScore: 0,
  lives: PLAYER.maxLives,
  wave: 1,
  comboKills: 0,
  mult: 1,
  bombs: 1,
  shield: false,
  rapidT: 0,
  best: 0,
  cause: '',
  player: makePlayer(),
  enemies: [],
  bullets: [],
  orbs: [],
  particles: [],
  floats: [],
  pickups: [],
  telegraphs: [], // {kind, x, y, t} — warning ring before an enemy appears
  spawnQueue: [],
  spawnT: 0,
  breatherT: 0,
  banner: null,
  shake: 0,
  flash: 0,
  stars: null,
  menuEnemies: [], // decorative drifters behind the title screen
  rng: mulberry32((Math.random() * 0xffffffff) >>> 0),
  frozen: false, // screenshot states: render the staged frame, don't simulate
};

try {
  g.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
} catch {
  g.best = 0;
}
g.stars = makeStars(mulberry32(1337));

function saveBest() {
  try {
    localStorage.setItem(BEST_KEY, String(g.best));
  } catch {
    // Best score is a nicety; a blocked storage must not break the game.
  }
}

function setBanner(text, sub, dur = 1.8) {
  g.banner = { text, sub: sub || '', t: dur, dur };
}

function addScore(n, x, y, label) {
  g.score += n;
  if (x !== undefined) {
    g.floats.push(makeFloatText(x, y, label || `+${n}`, '#ffd23e'));
  }
}

function burst(x, y, color, count, speed) {
  const parts = makeParticleBurst(x, y, color, count, g.rng, speed);
  g.particles.push(...parts);
  if (g.particles.length > MAX_PARTICLES) {
    g.particles.splice(0, g.particles.length - MAX_PARTICLES);
  }
}

// ---------------------------------------------------------------- waves

function startWave(n) {
  g.wave = n;
  g.spawnQueue = waveComposition(n, g.rng);
  g.spawnT = 0.5;
  g.breatherT = 0;
  setBanner(`WAVE ${n}`, n === 1 ? 'survive the swarm' : '');
  sfx.wave();
}

function startRun() {
  g.score = 0;
  g.finalScore = 0;
  g.lives = PLAYER.maxLives;
  g.comboKills = 0;
  g.mult = 1;
  g.bombs = 1;
  g.shield = false;
  g.rapidT = 0;
  g.cause = '';
  g.player = makePlayer();
  g.enemies = [];
  g.bullets = [];
  g.orbs = [];
  g.particles = [];
  g.floats = [];
  g.pickups = [];
  g.telegraphs = [];
  g.shake = 0;
  g.flash = 0;
  g.state = 'playing';
  startWave(1);
}

function waveCleared() {
  addScore(WAVE_BONUS);
  g.floats.push(makeFloatText(VIEW_W / 2, VIEW_H / 2 - 110, `WAVE BONUS +${WAVE_BONUS}`, '#a8ff3e'));
  setBanner('WAVE CLEARED', `+${WAVE_BONUS} BONUS`, 2.0);
  g.breatherT = 2.5;
  sfx.wave();
}

// ---------------------------------------------------------------- combat

function killEnemy(e, award) {
  const idx = g.enemies.indexOf(e);
  if (idx >= 0) g.enemies.splice(idx, 1);
  e.flash = 0;
  burst(e.x, e.y, e.color, e.kind === 'splitter' ? 26 : 14, 300);
  if (award) {
    g.comboKills += 1;
    g.mult = Math.min(COMBO_MAX, 1 + Math.floor(g.comboKills / COMBO_STEP));
    addScore(e.score * g.mult, e.x, e.y, `+${e.score * g.mult}`);
  }
  sfx.explosion();
  // Splitters burst into 3 small Embers.
  if (e.kind === 'splitter') {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const m = makeEnemy('ember', e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 24, g.wave, g.rng);
      m.spawnT = 0.05;
      g.enemies.push(m);
    }
  }
  // Pickups drop from kills.
  if (g.rng() < PICKUP_DROP_CHANCE) {
    const kind = randPick(g.rng, ['shield', 'rapid', 'bomb']);
    g.pickups.push(makePickup(kind, e.x, e.y, g.rng));
  }
}

function useBomb() {
  if (g.state !== 'playing' || g.bombs <= 0) return;
  g.bombs -= 1;
  g.shake = 16;
  g.flash = 0.35;
  sfx.bomb();
  // Clear the screen: every enemy dies for full score, orbs vanish.
  for (const e of [...g.enemies]) killEnemy(e, true);
  g.orbs = [];
  burst(g.player.x, g.player.y, '#ffffff', 40, 520);
  g.floats.push(makeFloatText(g.player.x, g.player.y - 40, 'NOVA BOMB!', '#ff4f5e'));
}

function hitPlayer(kindName) {
  const p = g.player;
  if (p.invulnT > 0 || p.dashT > 0 || g.state !== 'playing') return;
  if (g.shield) {
    g.shield = false;
    p.invulnT = 1.5;
    g.shake = 6;
    g.floats.push(makeFloatText(p.x, p.y - 30, 'SHIELD DOWN', '#37e6ff'));
    sfx.hit();
    return;
  }
  g.lives -= 1;
  g.comboKills = 0;
  g.mult = 1;
  g.cause = kindName;
  p.invulnT = PLAYER.invulnTime;
  g.shake = 12;
  g.flash = 0.4;
  burst(p.x, p.y, '#ff4f5e', 24, 340);
  sfx.hit();
  if (g.lives <= 0) {
    gameOver();
  }
}

function gameOver() {
  g.state = 'gameover';
  g.finalScore = g.score;
  if (g.score > g.best) {
    g.best = g.score;
    saveBest();
  }
  sfx.gameover();
}

// ---------------------------------------------------------------- update

function updatePlaying(dt) {
  const p = g.player;

  // --- movement
  const ax = input.axis();
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.dashX * PLAYER.dashSpeed;
    p.vy = p.dashY * PLAYER.dashSpeed;
  } else {
    p.vx += (ax.x * PLAYER.speed - p.vx) * Math.min(1, dt * 10);
    p.vy += (ax.y * PLAYER.speed - p.vy) * Math.min(1, dt * 10);
  }
  p.x = Math.max(p.r + 6, Math.min(VIEW_W - p.r - 6, p.x + p.vx * dt));
  p.y = Math.max(p.r + 6, Math.min(VIEW_H - p.r - 6, p.y + p.vy * dt));
  p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
  if (p.dashCd > 0) p.dashCd -= dt;
  if (p.invulnT > 0) p.invulnT -= dt;
  if (g.rapidT > 0) g.rapidT -= dt;

  // --- dash
  if (input.dashQueued && p.dashCd <= 0 && p.dashT <= 0) {
    const dx = ax.x !== 0 || ax.y !== 0 ? ax.x : Math.cos(p.angle);
    const dy = ax.x !== 0 || ax.y !== 0 ? ax.y : Math.sin(p.angle);
    const len = Math.hypot(dx, dy) || 1;
    p.dashX = dx / len;
    p.dashY = dy / len;
    p.dashT = PLAYER.dashTime;
    p.dashCd = PLAYER.dashCooldown;
    burst(p.x, p.y, '#37e6ff', 10, 200);
    sfx.dash();
  }

  // --- fire
  p.fireT -= dt;
  if (input.firing && p.fireT <= 0) {
    p.fireT = g.rapidT > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
    const nx = p.x + Math.cos(p.angle) * (p.r + 8);
    const ny = p.y + Math.sin(p.angle) * (p.r + 8);
    g.bullets.push(makeBullet(nx, ny, p.angle));
    sfx.laser();
  }

  // --- nova bomb
  if (input.wasPressed('KeyE') || input.doubleClicked) useBomb();

  // --- spawning: queue -> telegraph ring -> enemy
  if (g.spawnQueue.length > 0) {
    g.spawnT -= dt;
    if (g.spawnT <= 0) {
      g.spawnT = spawnInterval(g.wave);
      const kind = g.spawnQueue.shift();
      const pos = edgeSpawn(g.rng);
      g.telegraphs.push({ kind, x: pos.x, y: pos.y, t: 0.7 });
    }
  }
  for (let i = g.telegraphs.length - 1; i >= 0; i--) {
    const t = g.telegraphs[i];
    t.t -= dt;
    if (t.t <= 0) {
      g.telegraphs.splice(i, 1);
      const x = Math.max(20, Math.min(VIEW_W - 20, t.x));
      const y = Math.max(20, Math.min(VIEW_H - 20, t.y));
      g.enemies.push(makeEnemy(t.kind, x, y, g.wave, g.rng));
    }
  }

  // --- enemies
  const enemyCtx = {
    player: p,
    rng: g.rng,
    spawnOrb: (x, y, vx, vy) => g.orbs.push(makeOrb(x, y, vx, vy)),
  };
  for (const e of g.enemies) updateEnemy(e, dt, enemyCtx);

  // --- bullets
  for (let i = g.bullets.length - 1; i >= 0; i--) {
    const b = g.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > VIEW_W + 20 || b.y < -20 || b.y > VIEW_H + 20) {
      g.bullets.splice(i, 1);
    }
  }

  // --- orbs
  for (let i = g.orbs.length - 1; i >= 0; i--) {
    const o = g.orbs[i];
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.life -= dt;
    if (o.life <= 0 || o.x < -20 || o.x > VIEW_W + 20 || o.y < -20 || o.y > VIEW_H + 20) {
      g.orbs.splice(i, 1);
    }
  }

  // --- particles / floating text
  for (let i = g.particles.length - 1; i >= 0; i--) {
    const pt = g.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 1 - dt * 2;
    pt.vy *= 1 - dt * 2;
    pt.life -= dt;
    if (pt.life <= 0) g.particles.splice(i, 1);
  }
  for (let i = g.floats.length - 1; i >= 0; i--) {
    const f = g.floats[i];
    f.y += f.vy * dt;
    f.life -= dt;
    if (f.life <= 0) g.floats.splice(i, 1);
  }

  // --- pickups: drift, magnet toward the player, collect
  for (let i = g.pickups.length - 1; i >= 0; i--) {
    const pk = g.pickups[i];
    pk.t += dt;
    pk.life -= dt;
    const dx = p.x - pk.x;
    const dy = p.y - pk.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 130) {
      pk.vx += (dx / d) * 500 * dt;
      pk.vy += (dy / d) * 500 * dt;
    }
    pk.x += pk.vx * dt;
    pk.y += pk.vy * dt;
    pk.vx *= 1 - dt * 1.5;
    pk.vy *= 1 - dt * 1.5;
    if (pk.life <= 0) {
      g.pickups.splice(i, 1);
      continue;
    }
    if (d < p.r + 18) {
      g.pickups.splice(i, 1);
      if (pk.kind === 'shield') {
        g.shield = true;
        g.floats.push(makeFloatText(p.x, p.y - 30, 'SHIELD UP', '#37e6ff'));
      } else if (pk.kind === 'rapid') {
        g.rapidT = RAPID_DURATION;
        g.floats.push(makeFloatText(p.x, p.y - 30, 'RAPID FIRE!', '#ffd23e'));
      } else {
        if (g.bombs < PLAYER.maxBombs) g.bombs += 1;
        else addScore(500, p.x, p.y - 30, '+500');
        g.floats.push(makeFloatText(p.x, p.y - 30, 'NOVA BOMB +1', '#ff4f5e'));
      }
      sfx.pickup();
    }
  }

  // --- collisions: bullets vs enemies
  for (let i = g.bullets.length - 1; i >= 0; i--) {
    const b = g.bullets[i];
    let hit = false;
    for (const e of [...g.enemies]) {
      if (e.spawnT > 0) continue;
      const d = Math.hypot(e.x - b.x, e.y - b.y);
      if (d < e.r + b.r) {
        hit = true;
        e.hp -= 1;
        e.flash = 0.12;
        burst(b.x, b.y, e.color, 4, 160);
        if (e.hp <= 0) killEnemy(e, true);
        break;
      }
    }
    if (hit) g.bullets.splice(i, 1);
  }

  // --- collisions: enemies vs player (hit + graze) and orbs vs player
  for (const e of [...g.enemies]) {
    if (e.spawnT > 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < e.r + p.r) {
      e.flash = 0.15;
      hitPlayer(ENEMIES[e.kind].name);
      // The killing enemy is knocked back so the hit reads clearly.
      e.vx = ((e.x - p.x) / (d || 1)) * 300;
      e.vy = ((e.y - p.y) / (d || 1)) * 300;
      if (g.state !== 'playing') break;
    } else if (!e.grazed && d < e.r + p.r + GRAZE_DIST) {
      e.grazed = true;
      addScore(GRAZE_SCORE, e.x, e.y - e.r - 8, `GRAZE +${GRAZE_SCORE}`);
    }
  }
  if (g.state === 'playing') {
    for (let i = g.orbs.length - 1; i >= 0; i--) {
      const o = g.orbs[i];
      if (Math.hypot(o.x - p.x, o.y - p.y) < o.r + p.r) {
        g.orbs.splice(i, 1);
        hitPlayer('ORB');
        if (g.state !== 'playing') break;
      }
    }
  }

  // --- wave clear: queue empty, no telegraphs, no enemies left
  if (g.state === 'playing' && g.spawnQueue.length === 0 && g.telegraphs.length === 0 && g.enemies.length === 0) {
    if (g.breatherT <= 0) {
      waveCleared();
    } else {
      g.breatherT -= dt;
      if (g.breatherT <= 0) startWave(g.wave + 1);
    }
  }
}

function updateMenu(dt) {
  // Decorative enemies drift behind the title screen.
  if (g.menuEnemies.length < 7) {
    const kinds = ['ember', 'dart', 'splitter', 'orbiter'];
    const kind = kinds[g.menuEnemies.length % kinds.length];
    const e = makeEnemy(kind, 100 + g.menuEnemies.length * 170, 120 + (g.menuEnemies.length % 3) * 200, 1, g.rng);
    e.vx = 24 + g.menuEnemies.length * 6;
    e.vy = 10;
    e.spawnT = 0;
    g.menuEnemies.push(e);
  }
  for (const e of g.menuEnemies) {
    e.t += dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt + Math.sin(e.t) * 8 * dt;
    e.angle += dt * 0.5;
    if (e.x > VIEW_W + 40) e.x = -40;
    if (e.y > VIEW_H + 40) e.y = -40;
  }
}

// ---------------------------------------------------------------- render

function render() {
  ctx.save();
  if (g.shake > 0.3) {
    ctx.translate((g.rng() - 0.5) * g.shake, (g.rng() - 0.5) * g.shake);
  }
  drawStarfield(ctx, g.stars, 1 / 60, g.time);

  if (g.state === 'start') {
    for (const e of g.menuEnemies) drawEnemy(ctx, e);
    drawStartScreen(ctx, g);
  } else {
    // Telegraph rings first (under everything).
    for (const t of g.telegraphs) {
      const p = 1 - t.t / 0.7;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.65 * p;
      ctx.strokeStyle = ENEMIES[t.kind].color;
      ctx.shadowColor = ENEMIES[t.kind].color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y, ENEMIES[t.kind].radius * (1.6 - 0.6 * p), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const pk of g.pickups) drawPickup(ctx, pk, g.time);
    for (const e of g.enemies) drawEnemy(ctx, e);
    for (const o of g.orbs) drawOrb(ctx, o, g.time);
    for (const b of g.bullets) drawBullet(ctx, b);
    for (const pt of g.particles) drawParticle(ctx, pt);
    if (g.state !== 'gameover') drawPlayer(ctx, g.player, g.time);
    for (const f of g.floats) drawFloatText(ctx, f);
    drawHUD(ctx, g);
    drawBanner(ctx, g);
    if (g.state === 'paused') drawPauseScreen(ctx, g);
    if (g.state === 'gameover') drawGameOverScreen(ctx, g);
  }

  // Hit flash overlay.
  if (g.flash > 0) {
    ctx.fillStyle = `rgba(255,60,80,${Math.min(0.35, g.flash)})`;
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- screenshot states

// Staged, seeded states for real renders of the game's own code.
// The frame is frozen (no simulation) so the screenshot is stable.
function setupShot(shot, seed) {
  const rng = mulberry32(seed >>> 0);
  g.rng = rng;
  g.frozen = true;
  if (shot === 'start') {
    g.state = 'start';
    updateMenu(0.5);
    return;
  }
  if (shot === 'end') {
    g.state = 'gameover';
    g.score = 12450;
    g.finalScore = 12450;
    g.wave = 7;
    g.cause = 'DART';
    g.lives = 0;
    g.bombs = 1;
    if (g.best < 12450) g.best = 12450;
    return;
  }
  // play / play2: mid-action frames.
  const intense = shot === 'play2';
  g.state = 'playing';
  g.wave = intense ? 6 : 3;
  g.score = intense ? 9875 : 2450;
  g.lives = intense ? 2 : 3;
  g.bombs = intense ? 2 : 1;
  g.comboKills = intense ? 12 : 4;
  g.mult = Math.min(COMBO_MAX, 1 + Math.floor(g.comboKills / COMBO_STEP));
  g.shield = false;
  g.rapidT = intense ? 5.4 : 0;
  g.player = makePlayer();
  g.player.x = 520;
  g.player.y = 430;
  g.player.angle = -0.35;
  input.mouse.x = 980;
  input.mouse.y = 300;
  const spots = intense
    ? [
        ['ember', 880, 220], ['dart', 1020, 380], ['splitter', 700, 180],
        ['orbiter', 1120, 540], ['ember', 300, 200], ['dart', 240, 520],
        ['ember', 760, 560], ['splitter', 1080, 160], ['orbiter', 420, 620],
        ['dart', 620, 300], ['ember', 980, 470], ['orbiter', 180, 330],
      ]
    : [
        ['ember', 880, 220], ['dart', 1010, 380], ['splitter', 700, 180],
        ['orbiter', 1120, 540], ['ember', 300, 200], ['dart', 240, 520],
      ];
  for (const [kind, x, y] of spots) {
    const e = makeEnemy(kind, x + randRange(rng, -30, 30), y + randRange(rng, -20, 20), g.wave, rng);
    e.spawnT = 0;
    g.enemies.push(e);
  }
  // Bullets mid-flight toward the swarm.
  for (let i = 0; i < (intense ? 7 : 5); i++) {
    const bx = 560 + i * 62;
    const by = 420 - i * 16;
    g.bullets.push(makeBullet(bx, by, -0.35));
  }
  // Kill bursts and floating score text.
  burst(880, 220, '#ff9a3c', 12, 260);
  burst(1010, 380, '#ff4fd8', 10, 240);
  g.floats.push(makeFloatText(880, 190, '+300', '#ffd23e'));
  g.floats.push(makeFloatText(1010, 350, '+150', '#ffd23e'));
  if (intense) {
    burst(700, 180, '#37e6ff', 16, 300);
    g.floats.push(makeFloatText(700, 150, 'GRAZE +25', '#a8ff3e'));
    // A Nova Bomb pickup on the field.
    g.pickups.push(makePickup('bomb', 640, 560, rng));
    g.pickups[0].life = 12;
  }
  setBanner(`WAVE ${g.wave}`, '', 1.8);
  g.banner.t = 1.2; // banner mid-flash
}

// ---------------------------------------------------------------- main loop

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.033, Math.max(0.0001, (now - last) / 1000));
  last = now;

  // Global keys.
  if (input.wasPressed('KeyM')) {
    sfx.ensure();
    sfx.toggleMute();
  }
  if (input.wasPressed('Enter') || (input.clicked && (g.state === 'start' || g.state === 'gameover'))) {
    if (g.state === 'start' || g.state === 'gameover') {
      sfx.ensure();
      startRun();
    }
  }
  if (input.wasPressed('KeyP') && (g.state === 'playing' || g.state === 'paused')) {
    g.state = g.state === 'playing' ? 'paused' : 'playing';
  }
  if (input.clicked) sfx.ensure();

  if (!g.frozen) {
    g.time += dt;
    if (g.banner && g.banner.t > 0) g.banner.t -= dt;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 30);
    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 1.4);
    if (g.state === 'start') updateMenu(dt);
    else if (g.state === 'playing') updatePlaying(dt);
    // paused / gameover: world holds still, starfield keeps twinkling.
  } else {
    // Frozen screenshot frame: only the clock advances for twinkle/blink.
    g.time += dt;
  }

  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// Read-only snapshot for scripted play-testing (aiming, wave checks).
// It observes the game; it cannot change it.
window.__lumen = {
  snapshot() {
    return {
      state: g.state,
      score: g.score,
      wave: g.wave,
      lives: g.lives,
      bombs: g.bombs,
      mult: g.mult,
      player: { x: g.player.x, y: g.player.y },
      enemies: g.enemies.map((e) => ({ kind: e.kind, x: e.x, y: e.y, r: e.r })),
    };
  },
};

// Boot: screenshot state from the URL, else the title screen.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || 7);
  setupShot(shot, Number.isFinite(seed) ? seed : 7);
}
requestAnimationFrame(frame);
