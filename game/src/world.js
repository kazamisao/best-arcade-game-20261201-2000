// Neon Runner — the world simulation: rooftops, obstacles, orbs, the
// runner's physics, collisions, scoring and the title/playing/game-over
// state machine. Rendering lives in render.js; this file never draws.

import {
  GROUND_Y, VIEW_WIDTH, VIEW_HEIGHT, PLAYER_X, PLAYER_WIDTH, PLAYER_HEIGHT,
  PLAYER_SLIDE_HEIGHT, GRAVITY, JUMP_VELOCITY, DOUBLE_JUMP_VELOCITY,
  SLIDE_FALL_BOOST, COYOTE_SECONDS, JUMP_BUFFER_SECONDS, START_SPEED,
  MAX_SPEED, SPEED_RAMP_PER_METER, PIXELS_PER_METER, METERS_PER_WAVE,
  SCORE_PER_25PX, ORB_SCORE, NEAR_MISS_SCORE, NEAR_MISS_WINDOW_PX,
  START_LIVES, INVULNERABLE_SECONDS,
} from './config.js';
import { Rng } from './random.js';

const WAVE_PIXELS = METERS_PER_WAVE * PIXELS_PER_METER;
const SPAWN_AHEAD_X = VIEW_WIDTH + 320;

export class World {
  constructor() {
    this.best = 0;
    try {
      this.best = Number(localStorage.getItem('neon-runner-best')) || 0;
    } catch {
      this.best = 0;
    }
    this.reset(1);
    this.state = 'title';
  }

  reset(seed) {
    this.rng = new Rng(seed);
    this.state = 'playing';
    this.paused = false;
    this.frozen = false;
    this.time = 0;
    this.distancePx = 0;
    this.bonusScore = 0;
    this.lives = START_LIVES;
    this.wave = 1;
    this.speed = START_SPEED;
    this.shake = 0;
    this.gameOverAt = -1;
    this.player = {
      bottom: GROUND_Y,
      vy: 0,
      onGround: true,
      sliding: false,
      jumpsUsed: 0,
      coyote: 0,
      jumpBuffer: 0,
      invulnerable: 0,
      runPhase: 0,
    };
    // One long rooftop to start; gaps appear once patterns ask for them.
    this.grounds = [{ x: -80, w: VIEW_WIDTH + 560 }];
    this.obstacles = [];
    this.orbs = [];
    this.particles = [];
    this.texts = [];
    this.nextPatternIn = 520;
    this.pendingGap = 0;
  }

  get meters() {
    return this.distancePx / PIXELS_PER_METER;
  }

  get score() {
    return Math.floor(this.distancePx / 25) * SCORE_PER_25PX + this.bonusScore;
  }

  playerBox() {
    const p = this.player;
    const height = p.sliding ? PLAYER_SLIDE_HEIGHT : PLAYER_HEIGHT;
    return { x: PLAYER_X + 3, y: p.bottom - height, w: PLAYER_WIDTH - 6, h: height - 2 };
  }

  groundUnder(x) {
    return this.grounds.some((g) => x >= g.x && x <= g.x + g.w);
  }

  startRun(seed, sfx) {
    this.reset(seed);
    if (sfx) sfx.start();
  }

  update(dt, input, sfx) {
    this.time += dt;
    if (this.frozen) return;

    if (input.takeMute()) sfx.toggleMute();

    if (this.state === 'title') {
      this.scrollWorld(dt, START_SPEED * 0.42, false);
      this.player.runPhase += dt * 9;
      if (input.takeAction()) this.startRun((Date.now() % 100000) + 1, sfx);
      return;
    }

    if (this.state === 'gameover') {
      this.updateParticles(dt);
      this.updateTexts(dt);
      if (this.time - this.gameOverAt > 0.7 && input.takeAction()) {
        this.startRun((Date.now() % 100000) + 1, sfx);
      }
      return;
    }

    if (input.takePause()) this.paused = !this.paused;
    if (this.paused) return;

    // --- travel, speed and waves -------------------------------------------
    this.speed = Math.min(MAX_SPEED, START_SPEED + this.meters * SPEED_RAMP_PER_METER);
    const dx = this.speed * dt;
    this.distancePx += dx;
    const newWave = 1 + Math.floor(this.distancePx / WAVE_PIXELS);
    if (newWave !== this.wave) {
      this.wave = newWave;
      this.addText(PLAYER_X + 130, GROUND_Y - 190, `WAVE ${this.wave}`, '#4ade80', 30);
      sfx.wave();
    }

    this.scrollWorld(dt, this.speed, true);
    this.updatePlayer(dt, input, sfx);
    this.updateObstacles(dt, sfx);
    this.updateOrbs(sfx);
    this.updateParticles(dt);
    this.updateTexts(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.player.invulnerable > 0) this.player.invulnerable -= dt;
  }

  scrollWorld(dt, speed, spawn) {
    const dx = speed * dt;
    for (const g of this.grounds) g.x -= dx;
    for (const o of this.obstacles) o.x -= dx;
    for (const o of this.orbs) o.x -= dx;
    this.grounds = this.grounds.filter((g) => g.x + g.w > -120);
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -80);
    this.orbs = this.orbs.filter((o) => !o.taken && o.x > -40);

    // Extend the rooftops to the right edge, honouring a queued gap.
    let right = this.grounds.length
      ? Math.max(...this.grounds.map((g) => g.x + g.w))
      : -80;
    while (right < VIEW_WIDTH + 420) {
      if (this.pendingGap > 0) {
        right += this.pendingGap;
        this.pendingGap = 0;
      }
      const w = this.rng.range(300, 620);
      this.grounds.push({ x: right, w });
      right += w;
    }

    if (spawn) {
      this.nextPatternIn -= dx;
      if (this.nextPatternIn <= 0) this.spawnPattern();
    }
  }

  spawnPattern() {
    const rng = this.rng;
    const x = SPAWN_AHEAD_X;
    const roll = rng.next();
    let width = 300;

    if (roll < 0.2) {
      // Spike strip with an arc of orbs over it.
      const w = rng.range(52, 104);
      this.obstacles.push({ kind: 'spikes', x, w, h: 27, scored: false });
      this.orbArc(x + w / 2, GROUND_Y - 30, w / 2 + 46, 5);
      width = w + 190;
    } else if (roll < 0.38) {
      // A barrier block; the orb line above it pays for a clean jump.
      const w = rng.range(30, 44);
      const h = rng.range(46, 58);
      this.obstacles.push({ kind: 'block', x, w, h, scored: false });
      for (let i = 0; i < 4; i++) {
        this.orbs.push({ x: x - 30 + i * 30, y: GROUND_Y - h - 44, taken: false });
      }
      width = w + 200;
    } else if (roll < 0.56) {
      // Hover drone at head height: slide under it, never jump into it.
      this.obstacles.push({ kind: 'drone', x, w: 52, h: 30, scored: false });
      if (rng.chance(0.55)) {
        this.obstacles.push({ kind: 'spikes', x: x + 190, w: rng.range(40, 64), h: 27, scored: false });
        width = 430;
      } else {
        for (let i = 0; i < 3; i++) {
          this.orbs.push({ x: x + 6 + i * 24, y: GROUND_Y - 22, taken: false });
        }
        width = 300;
      }
    } else if (roll < 0.72) {
      // Twin spike strips with a breath between them.
      const w1 = rng.range(38, 58);
      const w2 = rng.range(38, 58);
      this.obstacles.push({ kind: 'spikes', x, w: w1, h: 27, scored: false });
      this.obstacles.push({ kind: 'spikes', x: x + w1 + 118, w: w2, h: 27, scored: false });
      this.orbArc(x + w1 + 59, GROUND_Y - 26, 66, 3);
      width = w1 + w2 + 300;
    } else if (roll < 0.86) {
      // A rooftop gap coming up; orbs trace the jump across it.
      this.pendingGap = rng.range(104, 168);
      this.orbArc(x + this.pendingGap / 2 + 60, GROUND_Y - 24, this.pendingGap / 2 + 30, 5);
      width = this.pendingGap + 260;
    } else {
      // Breather: a staircase of orbs and no hazard at all.
      for (let i = 0; i < 5; i++) {
        this.orbs.push({ x: x + i * 34, y: GROUND_Y - 40 - Math.sin((i / 4) * Math.PI) * 74, taken: false });
      }
      width = 320;
    }

    const spacing = rng.range(230, 360) * (this.speed / 430);
    this.nextPatternIn = width + spacing;
  }

  orbArc(cx, baseY, radiusX, count) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      this.orbs.push({
        x: cx + (t - 0.5) * 2 * radiusX,
        y: baseY - Math.sin(t * Math.PI) * 86,
        taken: false,
      });
    }
  }

  updatePlayer(dt, input, sfx) {
    const p = this.player;
    const overGround = this.groundUnder(PLAYER_X + PLAYER_WIDTH / 2);

    if (input.takeJump()) p.jumpBuffer = JUMP_BUFFER_SECONDS;
    else if (p.jumpBuffer > 0) p.jumpBuffer -= dt;

    if (p.onGround) p.coyote = COYOTE_SECONDS;
    else if (p.coyote > 0) p.coyote -= dt;

    if (p.jumpBuffer > 0 && (p.onGround || p.coyote > 0 || p.jumpsUsed < 2)) {
      const first = p.onGround || p.coyote > 0;
      p.vy = -(first ? JUMP_VELOCITY : DOUBLE_JUMP_VELOCITY);
      p.jumpsUsed = first ? 1 : 2;
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      if (first) sfx.jump(); else sfx.doubleJump();
      this.burst(PLAYER_X + 16, p.bottom, 6, '#22d3ee');
    }

    p.sliding = false;
    if (!p.onGround) {
      p.vy += GRAVITY * dt;
      if (input.slideHeld) p.vy += SLIDE_FALL_BOOST * dt;
    } else if (input.slideHeld) {
      p.sliding = true;
    }

    p.bottom += p.vy * dt;

    if (overGround && p.bottom >= GROUND_Y) {
      if (!p.onGround && p.vy > 500) this.burst(PLAYER_X + 16, GROUND_Y, 7, '#67e8f9');
      p.bottom = GROUND_Y;
      p.vy = 0;
      p.onGround = true;
      p.jumpsUsed = 0;
    } else if (p.bottom < GROUND_Y || !overGround) {
      p.onGround = false;
    }

    if (p.onGround) p.runPhase += dt * (9 + this.speed / 60);
    this.trail(dt);

    // Fell between the rooftops.
    if (p.bottom - PLAYER_HEIGHT > VIEW_HEIGHT + 30) {
      this.loseLife(sfx, true);
    }
  }

  updateObstacles(dt, sfx) {
    const box = this.playerBox();
    for (const o of this.obstacles) {
      const rect = this.obstacleRect(o);
      const overlap = box.x < rect.x + rect.w && box.x + box.w > rect.x &&
        box.y < rect.y + rect.h && box.y + box.h > rect.y;
      if (overlap) {
        if (this.player.invulnerable <= 0) {
          o.scored = true;
          this.loseLife(sfx, false);
        }
        continue;
      }
      // Near miss: the hazard's centre sweeps past the runner's centre
      // while the vertical gap stays inside the risk window.
      if (!o.scored && Math.abs(rect.x + rect.w / 2 - (PLAYER_X + PLAYER_WIDTH / 2)) < this.speed * dt * 0.75) {
        let gap = Infinity;
        if (o.kind === 'drone') gap = this.player.sliding ? 4 : Infinity;
        else gap = rect.y - (box.y + box.h);
        if (gap >= 0 && gap <= NEAR_MISS_WINDOW_PX) {
          o.scored = true;
          this.bonusScore += NEAR_MISS_SCORE;
          this.addText(PLAYER_X + 8, box.y - 18, `NEAR MISS +${NEAR_MISS_SCORE}`, '#4ade80', 17);
          sfx.nearMiss();
        }
      }
      if (rect.x + rect.w < PLAYER_X) o.scored = true;
    }
  }

  obstacleRect(o) {
    if (o.kind === 'drone') return { x: o.x, y: GROUND_Y - 64, w: o.w, h: o.h };
    return { x: o.x, y: GROUND_Y - o.h, w: o.w, h: o.h };
  }

  updateOrbs(sfx) {
    const box = this.playerBox();
    for (const orb of this.orbs) {
      if (orb.taken) continue;
      if (orb.x > box.x - 14 && orb.x < box.x + box.w + 14 &&
          orb.y > box.y - 14 && orb.y < box.y + box.h + 14) {
        orb.taken = true;
        this.bonusScore += ORB_SCORE;
        this.burst(orb.x, orb.y, 8, '#ffd166');
        sfx.orb();
      }
    }
  }

  loseLife(sfx, fell) {
    this.lives -= 1;
    sfx.hit();
    this.shake = 9;
    this.burst(PLAYER_X + 16, this.player.bottom - 26, 16, '#fb7185');
    if (this.lives <= 0) {
      this.state = 'gameover';
      this.gameOverAt = this.time;
      const final = this.score;
      if (final > this.best) {
        this.best = final;
        try {
          localStorage.setItem('neon-runner-best', String(final));
        } catch {
          // Private mode: the best score simply lasts for the session.
        }
      }
      sfx.gameOver();
      return;
    }
    const p = this.player;
    p.invulnerable = INVULNERABLE_SECONDS;
    if (fell) {
      p.bottom = GROUND_Y;
      p.vy = 0;
      p.onGround = true;
      p.jumpsUsed = 0;
    }
  }

  burst(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const v = this.rng.range(40, 190);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 40,
        life: 0,
        maxLife: this.rng.range(0.25, 0.6),
        color,
        size: this.rng.range(1.6, 3.4),
      });
    }
  }

  trail(dt) {
    if (this.state !== 'playing') return;
    if (this.rng.chance(0.65)) {
      this.particles.push({
        x: PLAYER_X + 2,
        y: this.player.bottom - this.rng.range(6, 40),
        vx: -this.speed * 0.55,
        vy: this.rng.range(-12, 12),
        life: 0,
        maxLife: 0.32,
        color: '#22d3ee',
        size: this.rng.range(1.4, 2.6),
      });
    }
    void dt;
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life < pt.maxLife);
  }

  addText(x, y, str, color, size) {
    this.texts.push({ x, y, str, color, size, life: 0, maxLife: 1.05 });
  }

  updateTexts(dt) {
    for (const t of this.texts) {
      t.life += dt;
      t.y -= 34 * dt;
    }
    this.texts = this.texts.filter((t) => t.life < t.maxLife);
  }
}
