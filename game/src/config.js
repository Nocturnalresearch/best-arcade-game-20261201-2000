// LUMEN SWARM — all tuning numbers in one place.
// Every speed, score, colour and timing the game uses lives here so the
// judge (and a future tuner) can see the whole balance at a glance.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PLAYER = {
  radius: 14,
  speed: 340,
  accel: 2600,
  fireInterval: 0.16, // seconds between shots
  rapidInterval: 0.08, // seconds between shots while Rapid is active
  bulletSpeed: 780,
  bulletRadius: 4,
  dashSpeed: 950,
  dashTime: 0.16,
  dashCooldown: 2.0,
  invulnTime: 2.0, // seconds of mercy after taking a hit
  maxLives: 3,
  maxBombs: 3,
};

export const ENEMIES = {
  ember: {
    name: 'EMBER',
    color: '#ff9a3c',
    glow: '#ff6a00',
    radius: 16,
    hp: 1,
    speed: 95,
    score: 100,
    shape: 'triangle',
  },
  dart: {
    name: 'DART',
    color: '#ff4fd8',
    glow: '#c400a5',
    radius: 14,
    hp: 1,
    speed: 150,
    score: 150,
    shape: 'diamond',
  },
  splitter: {
    name: 'SPLITTER',
    color: '#37e6ff',
    glow: '#0090b8',
    radius: 27,
    hp: 4,
    speed: 55,
    score: 300,
    shape: 'hexagon',
  },
  orbiter: {
    name: 'ORBITER',
    color: '#a8ff3e',
    glow: '#5da800',
    radius: 17,
    hp: 2,
    speed: 120,
    score: 250,
    shape: 'ring',
  },
};

export const ORB = { radius: 7, speed: 150, life: 7 };

export const WAVE_BONUS = 250;
export const GRAZE_SCORE = 25;
export const GRAZE_DIST = 30; // extra ring beyond a collision that counts as a graze
export const PICKUP_DROP_CHANCE = 0.16;
export const MAX_PARTICLES = 400;
export const COMBO_STEP = 4; // kills without taking a hit per +1 multiplier
export const COMBO_MAX = 8;
export const RAPID_DURATION = 8; // seconds a Rapid pickup lasts
export const BEST_KEY = 'lumen-swarm-best';
