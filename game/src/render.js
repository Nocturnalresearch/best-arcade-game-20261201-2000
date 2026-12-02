// LUMEN SWARM — rendering: starfield background, HUD, banners and the
// start / pause / game-over screens. All art is drawn in code; nothing
// here loads a file. HUD layout is fixed so it stays readable when the
// game is shrunk to a small screenshot: SCORE big and centred at the top,
// lives as ship icons top-left, WAVE number top-right, combo under the
// score, dash bar under the lives.

import { PLAYER, VIEW_W, VIEW_H } from './config.js';

export function makeStars(rng, count = 130) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * VIEW_W,
      y: rng() * VIEW_H,
      size: 0.6 + rng() * 1.8,
      speed: 4 + rng() * 14,
      phase: rng() * Math.PI * 2,
    });
  }
  return stars;
}

export function drawStarfield(ctx, stars, dt, time) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Faint nebula blobs for depth.
  const nebulae = [
    { x: 260, y: 180, r: 260, c: 'rgba(40,60,180,0.10)' },
    { x: 1020, y: 540, r: 300, c: 'rgba(120,40,160,0.08)' },
    { x: 900, y: 120, r: 200, c: 'rgba(20,140,160,0.07)' },
  ];
  for (const n of nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }

  for (const s of stars) {
    s.y += s.speed * dt;
    if (s.y > VIEW_H + 2) {
      s.y = -2;
      s.x = (s.x + 40) % VIEW_W;
    }
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.6 + s.phase));
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#cfe6ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawShipIcon(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#dffaff';
  ctx.strokeStyle = '#37e6ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBombIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ff4f5e';
  ctx.shadowColor = '#ff4f5e';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(0, 1, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-1, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// g: the game state object owned by main.js.
export function drawHUD(ctx, g) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // Score: label small, digits large, centred at the very top.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fa8d8';
  ctx.font = 'bold 15px monospace, monospace';
  ctx.fillText('S C O R E', VIEW_W / 2, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px monospace, monospace';
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 14;
  ctx.fillText(String(g.score).padStart(6, '0'), VIEW_W / 2, 62);
  ctx.shadowBlur = 0;

  // Combo multiplier under the score.
  if (g.mult > 1) {
    ctx.fillStyle = g.mult >= 4 ? '#ffd23e' : '#a8ff3e';
    ctx.font = 'bold 19px monospace, monospace';
    ctx.fillText(`COMBO x${g.mult}`, VIEW_W / 2, 88);
  }

  // Lives as ship icons, top-left.
  ctx.textAlign = 'left';
  for (let i = 0; i < g.lives; i++) {
    drawShipIcon(ctx, 30 + i * 30, 30);
  }
  // Nova bombs held, right after the lives.
  const bombX = 30 + g.lives * 30 + 8;
  for (let i = 0; i < g.bombs; i++) {
    drawBombIcon(ctx, bombX + i * 24, 30);
  }
  if (g.bombs > 0) {
    ctx.fillStyle = '#ff8f98';
    ctx.font = 'bold 14px monospace, monospace';
    ctx.fillText(`x${g.bombs}`, bombX + g.bombs * 24 + 2, 35);
  }

  // Dash cooldown bar under the lives.
  const barW = 100;
  const barX = 22;
  const barY = 50;
  const frac = 1 - Math.max(0, g.player.dashCd) / PLAYER.dashCooldown;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(barX, barY, barW, 6);
  ctx.fillStyle = frac >= 1 ? '#37e6ff' : '#2b7ea8';
  ctx.fillRect(barX, barY, barW * frac, 6);
  ctx.fillStyle = '#8fa8d8';
  ctx.font = 'bold 11px monospace, monospace';
  ctx.fillText('DASH', barX, barY + 18);

  // Active power-ups, under the dash bar.
  let statusY = 84;
  if (g.shield) {
    ctx.fillStyle = '#37e6ff';
    ctx.font = 'bold 14px monospace, monospace';
    ctx.fillText('SHIELD', 22, statusY);
    statusY += 18;
  }
  if (g.rapidT > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 14px monospace, monospace';
    ctx.fillText(`RAPID ${g.rapidT.toFixed(1)}s`, 22, statusY);
    statusY += 18;
  }

  // Wave number, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fa8d8';
  ctx.font = 'bold 15px monospace, monospace';
  ctx.fillText('W A V E', VIEW_W - 24, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px monospace, monospace';
  ctx.shadowColor = '#a8ff3e';
  ctx.shadowBlur = 12;
  ctx.fillText(String(g.wave), VIEW_W - 24, 62);
  ctx.shadowBlur = 0;

  if (g.sfx && g.sfx.muted) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fa8d8';
    ctx.font = 'bold 13px monospace, monospace';
    ctx.fillText('MUTED (M)', VIEW_W - 24, VIEW_H - 16);
  }
  ctx.restore();
}

// Centre-screen banner with a fade in/out. g.banner = {text, sub, t, dur}.
export function drawBanner(ctx, g) {
  const b = g.banner;
  if (!b || b.t <= 0) return;
  const p = 1 - b.t / b.dur; // 0 at start, 1 at end
  const alpha = p < 0.15 ? p / 0.15 : p > 0.7 ? (1 - p) / 0.3 : 1;
  const scale = 1 + (1 - Math.min(1, p * 4)) * 0.25;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(VIEW_W / 2, VIEW_H / 2 - 40);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px monospace, monospace';
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 26;
  ctx.fillText(b.text, 0, 0);
  if (b.sub) {
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px monospace, monospace';
    ctx.fillText(b.sub, 0, 44);
  }
  ctx.restore();
}

function blinkAlpha(time) {
  // Soft pulse: the prompt is always at least partly visible, so a
  // screenshot taken at any moment still shows it.
  return 0.55 + 0.45 * Math.sin(time * 3);
}

export function drawStartScreen(ctx, g) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,15,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px monospace, monospace';
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 30;
  ctx.fillText('LUMEN', VIEW_W / 2, 210);
  ctx.fillStyle = '#a8ff3e';
  ctx.shadowColor = '#a8ff3e';
  ctx.fillText('SWARM', VIEW_W / 2, 292);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe6ff';
  ctx.font = '20px monospace, monospace';
  ctx.fillText('a neon arena survival shooter — outlast the swarm', VIEW_W / 2, 336);

  ctx.fillStyle = '#8fa8d8';
  ctx.font = '17px monospace, monospace';
  const lines = [
    'WASD / ARROWS — move        MOUSE — aim',
    'HOLD CLICK / SPACE — fire   SHIFT / RIGHT-CLICK — dash',
    'E / DOUBLE-CLICK — nova bomb     P — pause     M — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 400 + i * 28));

  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px monospace, monospace';
  ctx.fillText(`BEST  ${String(g.best).padStart(6, '0')}`, VIEW_W / 2, 516);

  ctx.globalAlpha = blinkAlpha(g.time);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace, monospace';
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY', VIEW_W / 2, 580);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawPauseScreen(ctx, g) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,15,0.65)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px monospace, monospace';
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 22;
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe6ff';
  ctx.font = '20px monospace, monospace';
  ctx.fillText('P to resume', VIEW_W / 2, VIEW_H / 2 + 36);
  ctx.restore();
}

export function drawGameOverScreen(ctx, g) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,4,10,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4f5e';
  ctx.font = 'bold 72px monospace, monospace';
  ctx.shadowColor = '#ff4f5e';
  ctx.shadowBlur = 28;
  ctx.fillText('GAME OVER', VIEW_W / 2, 190);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#8fa8d8';
  ctx.font = 'bold 17px monospace, monospace';
  ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, 258);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px monospace, monospace';
  ctx.shadowColor = '#ffd23e';
  ctx.shadowBlur = 20;
  ctx.fillText(String(g.finalScore).padStart(6, '0'), VIEW_W / 2, 330);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ff8f98';
  ctx.font = 'bold 22px monospace, monospace';
  ctx.fillText(g.cause ? `HIT BY ${g.cause}` : '', VIEW_W / 2, 384);

  ctx.fillStyle = '#cfe6ff';
  ctx.font = '20px monospace, monospace';
  ctx.fillText(`WAVE REACHED  ${g.wave}        BEST  ${String(g.best).padStart(6, '0')}`, VIEW_W / 2, 436);

  ctx.globalAlpha = blinkAlpha(g.time);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace, monospace';
  ctx.fillText('PRESS ENTER TO PLAY AGAIN', VIEW_W / 2, 520);
  ctx.globalAlpha = 1;
  ctx.restore();
}
