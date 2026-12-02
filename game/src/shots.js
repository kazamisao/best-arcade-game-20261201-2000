// Deterministic scenes for the entry's screenshots. Each one arranges a
// real world state — the same objects the game itself plays with — and
// freezes it, so a screenshot is an honest render of the game's own code
// at a moment that could occur in play.

import { GROUND_Y, PLAYER_X } from './config.js';

function longRoof(world) {
  world.grounds = [{ x: -80, w: 1500 }];
  world.obstacles = [];
  world.orbs = [];
  world.particles = [];
  world.texts = [];
}

function trail(world, count) {
  for (let i = 0; i < count; i++) {
    world.particles.push({
      x: PLAYER_X - 12 - i * 17,
      y: world.player.bottom - 14 - (i % 3) * 9,
      vx: 0, vy: 0,
      life: 0.05 * i,
      maxLife: 0.34,
      color: '#22d3ee',
      size: 2.4,
    });
  }
}

export function applyShot(world, name) {
  world.frozen = true;
  world.time = 3.7;
  world.best = 7810;

  if (name === 'title') {
    world.reset(7);
    world.state = 'title';
    world.distancePx = 2600;
    world.player.runPhase = 0.9;
    longRoof(world);
    return;
  }

  if (name === 'play') {
    world.reset(7);
    world.state = 'playing';
    world.distancePx = 17100; // wave 2
    world.wave = 2;
    world.bonusScore = 556; // score reads 1240
    world.speed = 526;
    longRoof(world);
    const p = world.player;
    p.bottom = GROUND_Y - 96;
    p.vy = -180;
    p.onGround = false;
    p.jumpsUsed = 1;
    world.obstacles.push({ kind: 'spikes', x: 148, w: 88, h: 27, scored: false });
    world.obstacles.push({ kind: 'block', x: 520, w: 38, h: 54, scored: false });
    world.obstacles.push({ kind: 'drone', x: 756, w: 52, h: 30, scored: false });
    world.orbArc(192, GROUND_Y - 30, 94, 5);
    for (let i = 0; i < 4; i++) {
      world.orbs.push({ x: 492 + i * 30, y: GROUND_Y - 98, taken: false });
    }
    trail(world, 5);
    return;
  }

  if (name === 'risk') {
    world.reset(7);
    world.state = 'playing';
    world.distancePx = 42300; // wave 4
    world.wave = 4;
    world.bonusScore = 1268; // score reads 2960
    world.lives = 2;
    world.speed = 665;
    longRoof(world);
    const p = world.player;
    p.bottom = GROUND_Y;
    p.onGround = true;
    p.sliding = true;
    world.obstacles.push({ kind: 'spikes', x: 36, w: 58, h: 27, scored: true });
    world.obstacles.push({ kind: 'drone', x: PLAYER_X - 8, w: 52, h: 30, scored: false });
    world.obstacles.push({ kind: 'block', x: 648, w: 40, h: 50, scored: false });
    for (let i = 0; i < 3; i++) {
      world.orbs.push({ x: 316 + i * 26, y: GROUND_Y - 22, taken: false });
    }
    world.orbArc(668, GROUND_Y - 24, 70, 3);
    world.texts.push({
      x: PLAYER_X + 10, y: GROUND_Y - 128,
      str: 'NEAR MISS +25', color: '#4ade80', size: 17, life: 0.25, maxLife: 1.05,
    });
    trail(world, 7);
    return;
  }

  // 'over': the run has ended on wave 8.
  world.reset(7);
  world.state = 'gameover';
  world.distancePx = 94800;
  world.wave = 8;
  world.bonusScore = 1628; // final score reads 5420
  world.lives = 0;
  world.gameOverAt = world.time;
  longRoof(world);
  world.obstacles.push({ kind: 'spikes', x: 300, w: 64, h: 27, scored: true });
  world.obstacles.push({ kind: 'drone', x: 628, w: 52, h: 30, scored: true });
  world.player.bottom = GROUND_Y;
  world.player.onGround = true;
}
