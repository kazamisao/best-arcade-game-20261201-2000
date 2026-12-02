// Neon Runner — boot and the frame loop. Wires the canvas, input, sound
// and world together, steps the simulation with a clamped delta so a slow
// frame never tunnels the runner through a hazard, and draws every frame.
// A ?shot=<scene>&seed=<n> query switches to a frozen screenshot scene.

import { World } from './world.js';
import { Input } from './input.js';
import { SoundFX } from './audio.js';
import { drawScene } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const world = new World();
const input = new Input(canvas);
const sfx = new SoundFX();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  world.reset(Number(params.get('seed')) || 7);
  applyShot(world, shot);
  // applyShot composes the scene through reset(), which clears the frozen
  // flag — set it again here so the composed frame is what renders.
  world.frozen = true;
} else if (params.has('seed')) {
  world.reset(Number(params.get('seed')) || 1);
  world.state = 'title';
}

let lastState = '';
function announce() {
  if (world.state === lastState) return;
  lastState = world.state;
  if (status) {
    status.textContent =
      world.state === 'title'
        ? 'Neon Runner. Press space or tap to run.'
        : world.state === 'gameover'
          ? `Game over. Final score ${world.score}. Press space to run again.`
          : 'Running.';
  }
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - previous) / 1000);
  previous = now;
  if (!world.frozen) world.update(dt, input, sfx);
  announce();
  drawScene(ctx, world);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
