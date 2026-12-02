// Neon Runner — every drawing routine. The world simulation hands over
// plain state; this file turns it into the neon skyline look: layered
// parallax buildings, glowing rooftops, vector sprites and the HUD.

import {
  VIEW_WIDTH, VIEW_HEIGHT, GROUND_Y, PLAYER_X, PLAYER_WIDTH, PLAYER_HEIGHT,
  PLAYER_SLIDE_HEIGHT, COLORS,
} from './config.js';
import { Rng, hash01 } from './random.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

const STARS = (() => {
  const rng = new Rng(99);
  return Array.from({ length: 90 }, () => ({
    x: rng.range(0, VIEW_WIDTH),
    y: rng.range(0, 330),
    r: rng.range(0.6, 1.9),
    tw: rng.range(0, Math.PI * 2),
  }));
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScene(ctx, world) {
  const t = world.time;
  ctx.save();
  if (world.shake > 0) {
    ctx.translate(Math.sin(t * 91) * world.shake, Math.cos(t * 83) * world.shake * 0.7);
  }
  drawSky(ctx, t);
  drawSkyline(ctx, world.distancePx * 0.22, 150, 92, COLORS.farBuilding, t, false);
  drawSkyline(ctx, world.distancePx * 0.5, 96, 128, COLORS.nearBuilding, t, true);
  drawGrounds(ctx, world);
  drawOrbs(ctx, world, t);
  drawObstacles(ctx, world, t);
  drawParticles(ctx, world);
  drawPlayer(ctx, world, t);
  drawTexts(ctx, world);
  ctx.restore();

  drawVignette(ctx);
  if (world.state === 'title') drawTitle(ctx, world, t);
  else {
    drawHud(ctx, world);
    if (world.state === 'gameover') drawGameOver(ctx, world, t);
    if (world.paused) drawPaused(ctx);
  }
}

function drawSky(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  for (const s of STARS) {
    ctx.globalAlpha = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2 + s.tw));
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  // A low neon moon.
  ctx.save();
  ctx.shadowColor = '#f471b5';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#fdf4ff';
  ctx.beginPath();
  ctx.arc(838, 84, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.skyTop;
  ctx.beginPath();
  ctx.arc(850, 76, 24, 0, Math.PI * 2);
  ctx.fill();
}

// Buildings of a fixed width per layer; heights and lit windows come from
// a hash of the building index, so the skyline is endless and stable.
function drawSkyline(ctx, scroll, baseHeight, buildingWidth, color, t, signs) {
  const startIndex = Math.floor(scroll / buildingWidth);
  const offset = -(scroll % buildingWidth);
  ctx.fillStyle = color;
  for (let i = -1; i < VIEW_WIDTH / buildingWidth + 2; i++) {
    const index = startIndex + i;
    const h = baseHeight + hash01(index * 7 + 3) * 150;
    const x = offset + i * buildingWidth;
    const top = GROUND_Y - h;
    ctx.fillRect(x, top, buildingWidth - 6, h);
    // Antenna on some roofs.
    if (hash01(index * 13 + 5) > 0.62) {
      ctx.fillRect(x + buildingWidth / 2 - 1, top - 22, 2, 22);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(x + buildingWidth / 2 - 2, top - 26, 4, 4);
      ctx.fillStyle = color;
    }
    // Lit windows.
    ctx.fillStyle = COLORS.windowLit;
    for (let wnd = 0; wnd < 7; wnd++) {
      if (hash01(index * 31 + wnd * 17) < 0.45) continue;
      const wx = x + 8 + hash01(index * 41 + wnd) * (buildingWidth - 26);
      const wy = top + 12 + hash01(index * 43 + wnd) * (h - 30);
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 1.4 + index + wnd);
      ctx.fillRect(wx, wy, 5, 7);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    // A neon billboard on the near layer now and then.
    if (signs && hash01(index * 19 + 1) > 0.72) {
      const bw = 54;
      const bh = 26;
      const bx = x + (buildingWidth - bw) / 2 - 3;
      const by = top + 26;
      ctx.save();
      ctx.strokeStyle = hash01(index * 23) > 0.5 ? '#22d3ee' : '#f471b5';
      ctx.lineWidth = 2;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 9;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.restore();
    }
  }
}

function drawGrounds(ctx, world) {
  for (const g of world.grounds) {
    ctx.fillStyle = COLORS.roofFill;
    ctx.fillRect(g.x, GROUND_Y, g.w, VIEW_HEIGHT - GROUND_Y);
    // Glowing roof edge.
    ctx.save();
    ctx.shadowColor = COLORS.roofEdge;
    ctx.shadowBlur = 12;
    ctx.fillStyle = COLORS.roofEdge;
    ctx.fillRect(g.x, GROUND_Y, g.w, 3);
    ctx.restore();
    ctx.fillStyle = '#a5f3fc';
    ctx.fillRect(g.x, GROUND_Y, g.w, 1);
    // Perspective grid under the edge.
    ctx.strokeStyle = COLORS.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const firstTick = Math.ceil(g.x / 46) * 46;
    for (let x = firstTick; x < g.x + g.w; x += 46) {
      ctx.moveTo(x, GROUND_Y + 4);
      ctx.lineTo(x - 14, VIEW_HEIGHT);
    }
    for (let row = 0; row < 3; row++) {
      const y = GROUND_Y + 18 + row * 24;
      ctx.moveTo(g.x, y);
      ctx.lineTo(g.x + g.w, y);
    }
    ctx.stroke();
    // Warning caps where a rooftop ends at a gap.
    ctx.fillStyle = COLORS.accent;
    if (g.x > -40) ctx.fillRect(g.x, GROUND_Y - 7, 4, 10);
    if (g.x + g.w < VIEW_WIDTH + 40) ctx.fillRect(g.x + g.w - 4, GROUND_Y - 7, 4, 10);
  }
}

function drawOrbs(ctx, world, t) {
  for (const orb of world.orbs) {
    if (orb.taken) continue;
    const pulse = 1 + 0.14 * Math.sin(t * 5 + orb.x * 0.08);
    const r = 8 * pulse;
    ctx.save();
    ctx.translate(orb.x, orb.y);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = COLORS.orb;
    ctx.shadowBlur = 14;
    ctx.fillStyle = COLORS.orb;
    ctx.fillRect(-r / 1.6, -r / 1.6, r * 1.25, r * 1.25);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff7d6';
    ctx.fillRect(-r / 4, -r / 4, r / 2, r / 2);
    ctx.restore();
  }
}

function drawObstacles(ctx, world, t) {
  for (const o of world.obstacles) {
    if (o.kind === 'spikes') drawSpikes(ctx, o);
    else if (o.kind === 'block') drawBlock(ctx, o);
    else if (o.kind === 'drone') drawDrone(ctx, o, t);
  }
}

function drawSpikes(ctx, o) {
  const top = GROUND_Y - o.h;
  ctx.save();
  ctx.shadowColor = COLORS.spike;
  ctx.shadowBlur = 10;
  ctx.fillStyle = COLORS.spike;
  ctx.beginPath();
  const tooth = 13;
  ctx.moveTo(o.x, GROUND_Y);
  for (let x = o.x; x < o.x + o.w; x += tooth) {
    ctx.lineTo(x + tooth / 2, top);
    ctx.lineTo(Math.min(x + tooth, o.x + o.w), GROUND_Y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(253, 242, 248, 0.75)';
  ctx.fillRect(o.x, GROUND_Y - 3, o.w, 2);
}

function drawBlock(ctx, o) {
  const top = GROUND_Y - o.h;
  ctx.fillStyle = '#1e2438';
  ctx.fillRect(o.x, top, o.w, o.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(o.x, top, o.w, o.h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.5)';
  ctx.lineWidth = 5;
  for (let x = o.x - o.h; x < o.x + o.w; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x + o.h, top);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.shadowColor = COLORS.block;
  ctx.shadowBlur = 9;
  ctx.strokeStyle = COLORS.block;
  ctx.lineWidth = 2;
  ctx.strokeRect(o.x + 1, top + 1, o.w - 2, o.h - 2);
  ctx.restore();
}

function drawDrone(ctx, o, t) {
  const bob = Math.sin(t * 3 + o.x * 0.05) * 3;
  const y = GROUND_Y - 64 + bob;
  // Under-glow.
  ctx.fillStyle = 'rgba(34, 211, 238, 0.13)';
  ctx.beginPath();
  ctx.ellipse(o.x + o.w / 2, GROUND_Y - 2, o.w * 0.62, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rotors.
  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = 2;
  const spin = Math.sin(t * 40) * 4;
  ctx.beginPath();
  ctx.moveTo(o.x + 2 - spin, y - 6);
  ctx.lineTo(o.x + 16 + spin, y - 6);
  ctx.moveTo(o.x + o.w - 16 - spin, y - 6);
  ctx.lineTo(o.x + o.w - 2 + spin, y - 6);
  ctx.stroke();
  // Body.
  ctx.save();
  ctx.shadowColor = COLORS.drone;
  ctx.shadowBlur = 13;
  ctx.fillStyle = COLORS.drone;
  roundRect(ctx, o.x, y, o.w, o.h, 9);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#7e22ce';
  roundRect(ctx, o.x + 5, y + o.h - 10, o.w - 10, 6, 3);
  ctx.fill();
  // Eye.
  ctx.fillStyle = COLORS.droneEye;
  ctx.beginPath();
  ctx.arc(o.x + o.w / 2, y + 12, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff1f2';
  ctx.beginPath();
  ctx.arc(o.x + o.w / 2, y + 12, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, world, t) {
  const p = world.player;
  if (p.invulnerable > 0 && world.state === 'playing' && Math.floor(t * 14) % 2 === 0) {
    ctx.globalAlpha = 0.35;
  }
  const sliding = p.sliding;
  const height = sliding ? PLAYER_SLIDE_HEIGHT : PLAYER_HEIGHT;
  const top = p.bottom - height;
  const cx = PLAYER_X + PLAYER_WIDTH / 2;

  ctx.save();
  // Legs: swinging while running, tucked in the air, stretched on a slide.
  ctx.strokeStyle = COLORS.runnerDark;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (sliding) {
    ctx.moveTo(cx, p.bottom - 10);
    ctx.lineTo(cx + 22, p.bottom - 3);
    ctx.moveTo(cx - 2, p.bottom - 10);
    ctx.lineTo(cx + 12, p.bottom - 1);
  } else if (!p.onGround) {
    ctx.moveTo(cx - 3, top + height - 12);
    ctx.lineTo(cx - 9, p.bottom - 4);
    ctx.moveTo(cx + 4, top + height - 12);
    ctx.lineTo(cx + 13, p.bottom - 9);
  } else {
    const swing = Math.sin(p.runPhase) * 11;
    ctx.moveTo(cx - 2, top + height - 14);
    ctx.lineTo(cx - 2 + swing, p.bottom);
    ctx.moveTo(cx + 3, top + height - 14);
    ctx.lineTo(cx + 3 - swing, p.bottom);
  }
  ctx.stroke();

  // Body with a neon glow.
  ctx.shadowColor = COLORS.runner;
  ctx.shadowBlur = 16;
  const bodyGrad = ctx.createLinearGradient(PLAYER_X, top, PLAYER_X, p.bottom);
  bodyGrad.addColorStop(0, '#67e8f9');
  bodyGrad.addColorStop(1, COLORS.runnerDark);
  ctx.fillStyle = bodyGrad;
  const lean = sliding ? 6 : 0;
  roundRect(ctx, PLAYER_X + lean, top, PLAYER_WIDTH - lean, height - 12, 8);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Visor.
  ctx.fillStyle = '#083344';
  roundRect(ctx, PLAYER_X + PLAYER_WIDTH - 17 + lean, top + 6, 13, 8, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.visor;
  ctx.fillRect(PLAYER_X + PLAYER_WIDTH - 9 + lean, top + 9, 4, 3);

  // Antenna with a glowing tip.
  ctx.strokeStyle = COLORS.runnerDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PLAYER_X + 9 + lean, top);
  ctx.lineTo(PLAYER_X + 6 + lean, top - 8);
  ctx.stroke();
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.arc(PLAYER_X + 6 + lean, top - 10, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = 1 - pt.life / pt.maxLife;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawTexts(ctx, world) {
  for (const t of world.texts) {
    ctx.globalAlpha = 1 - t.life / t.maxLife;
    ctx.font = `700 ${t.size}px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = t.color;
    ctx.fillText(t.str, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('S C O R E', VIEW_WIDTH / 2, 24);
  ctx.fillStyle = COLORS.textMain;
  ctx.font = `700 32px ${MONO}`;
  ctx.shadowColor = COLORS.roofEdge;
  ctx.shadowBlur = 10;
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW_WIDTH / 2, 58);
  ctx.shadowBlur = 0;

  // Lives as little runner heads, top-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('L I V E S', 22, 24);
  for (let i = 0; i < world.lives; i++) {
    const x = 24 + i * 30;
    ctx.fillStyle = COLORS.runner;
    roundRect(ctx, x, 32, 20, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#083344';
    roundRect(ctx, x + 10, 37, 8, 6, 3);
    ctx.fill();
  }

  // Wave and best, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textMain;
  ctx.font = `700 24px ${MONO}`;
  ctx.fillText(`WAVE ${world.wave}`, VIEW_WIDTH - 22, 40);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `600 13px ${MONO}`;
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, VIEW_WIDTH - 22, 62);
}

function drawTitle(ctx, world, t) {
  ctx.fillStyle = 'rgba(4, 5, 14, 0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = `800 88px ${FONT}`;
  ctx.shadowColor = COLORS.roofEdge;
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#a5f3fc';
  ctx.fillText('NEON', VIEW_WIDTH / 2, 168);
  ctx.shadowColor = COLORS.accent;
  ctx.fillStyle = '#fbcfe8';
  ctx.fillText('RUNNER', VIEW_WIDTH / 2, 256);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.textMain;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText('S K Y L I N E   D A S H', VIEW_WIDTH / 2, 292);
  if (Math.floor(t * 1.6) % 2 === 0) {
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = COLORS.orb;
    ctx.fillText('PRESS SPACE OR TAP TO RUN', VIEW_WIDTH / 2, 348);
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `500 15px ${FONT}`;
  ctx.fillText('SPACE jump — twice for a double jump · ↓ slide under drones · skim hazards for NEAR MISS +25', VIEW_WIDTH / 2, 384);
  ctx.fillText('P pause · M mute', VIEW_WIDTH / 2, 408);
  if (world.best > 0) {
    ctx.fillStyle = COLORS.textMain;
    ctx.font = `600 15px ${MONO}`;
    ctx.fillText(`BEST ${world.best}`, VIEW_WIDTH / 2, 438);
  }
}

function drawGameOver(ctx, world, t) {
  ctx.fillStyle = 'rgba(4, 5, 14, 0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const panelW = 430;
  const panelH = 252;
  const px = (VIEW_WIDTH - panelW) / 2;
  const py = 130;
  ctx.fillStyle = 'rgba(10, 13, 32, 0.92)';
  roundRect(ctx, px, py, panelW, panelH, 16);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = COLORS.accent;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 2;
  roundRect(ctx, px, py, panelW, panelH, 16);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fecdd3';
  ctx.font = `800 50px ${FONT}`;
  ctx.fillText('GAME OVER', VIEW_WIDTH / 2, py + 72);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('F I N A L   S C O R E', VIEW_WIDTH / 2, py + 116);
  ctx.fillStyle = COLORS.textMain;
  ctx.font = `700 42px ${MONO}`;
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW_WIDTH / 2, py + 160);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `600 15px ${MONO}`;
  ctx.fillText(`BEST ${world.best} · REACHED WAVE ${world.wave}`, VIEW_WIDTH / 2, py + 192);
  if (Math.floor(t * 1.6) % 2 === 0) {
    ctx.fillStyle = COLORS.orb;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('SPACE — RUN AGAIN', VIEW_WIDTH / 2, py + 228);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 5, 14, 0.5)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textMain;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
}

function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.42,
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.95,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}
