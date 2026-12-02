// LUMEN SWARM — wave composition and spawn pacing.
// Each wave spawns more enemies and slightly faster ones (speed ramps in
// config via the wave number). The mix shifts toward harder kinds as the
// waves climb: Splitters from wave 2, Orbiters from wave 3, Darts growing
// steadily. A wave is a shuffled queue of kinds dealt out on a timer.

import { VIEW_W, VIEW_H } from './config.js';
import { randRange } from './random.js';

export function waveComposition(n, rng) {
  const total = 6 + n * 3;
  const dartW = Math.min(0.35, 0.05 + n * 0.03);
  const splitW = n >= 2 ? Math.min(0.2, 0.03 + n * 0.02) : 0;
  const orbW = n >= 3 ? Math.min(0.2, 0.02 + n * 0.02) : 0;
  const list = [];
  for (let i = 0; i < total; i++) {
    const roll = rng();
    let kind = 'ember';
    if (roll < orbW) kind = 'orbiter';
    else if (roll < orbW + splitW) kind = 'splitter';
    else if (roll < orbW + splitW + dartW) kind = 'dart';
    list.push(kind);
  }
  // Shuffle so kinds do not arrive in clumps.
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

export function spawnInterval(n) {
  return Math.max(0.35, 0.95 - n * 0.05);
}

// A point just outside a random arena edge, for a telegraph ring.
export function edgeSpawn(rng) {
  const side = Math.floor(rng() * 4);
  const m = 26;
  if (side === 0) return { x: randRange(rng, m, VIEW_W - m), y: -m };
  if (side === 1) return { x: VIEW_W + m, y: randRange(rng, m, VIEW_H - m) };
  if (side === 2) return { x: randRange(rng, m, VIEW_W - m), y: VIEW_H + m };
  return { x: -m, y: randRange(rng, m, VIEW_H - m) };
}
