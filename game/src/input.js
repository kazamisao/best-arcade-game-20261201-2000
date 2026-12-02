// Keyboard, mouse and touch input. The world polls edges (a fresh press)
// separately from held state (sliding), so a jump can be buffered while a
// slide is simply held down.

const JUMP_CODES = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE_CODES = new Set(['ArrowDown', 'KeyS']);
const PAUSE_CODES = new Set(['KeyP', 'Escape']);
const MUTE_CODES = new Set(['KeyM']);
const GAME_CODES = new Set([...JUMP_CODES, ...SLIDE_CODES, ...PAUSE_CODES, 'Enter']);

export class Input {
  constructor(surface) {
    this.held = new Set();
    this.jumpEdge = false;
    this.actionEdge = false;
    this.pauseEdge = false;
    this.muteEdge = false;
    this.touchStartY = null;

    window.addEventListener('keydown', (event) => {
      if (GAME_CODES.has(event.code)) event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (JUMP_CODES.has(event.code)) {
        this.jumpEdge = true;
        this.actionEdge = true;
      }
      if (event.code === 'Enter' || event.code === 'Space') this.actionEdge = true;
      if (PAUSE_CODES.has(event.code)) this.pauseEdge = true;
      if (MUTE_CODES.has(event.code)) this.muteEdge = true;
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
    });
    window.addEventListener('blur', () => this.held.clear());

    surface.addEventListener('pointerdown', (event) => {
      this.touchStartY = event.clientY;
      this.jumpEdge = true;
      this.actionEdge = true;
      this.pointerHeld = true;
    });
    surface.addEventListener('pointermove', (event) => {
      if (this.touchStartY === null) return;
      // A downward drag while touching means slide.
      this.pointerSlide = event.clientY - this.touchStartY > 36;
    });
    const release = () => {
      this.touchStartY = null;
      this.pointerHeld = false;
      this.pointerSlide = false;
    };
    surface.addEventListener('pointerup', release);
    surface.addEventListener('pointercancel', release);
    this.pointerHeld = false;
    this.pointerSlide = false;
  }

  get slideHeld() {
    for (const code of SLIDE_CODES) if (this.held.has(code)) return true;
    return this.pointerSlide;
  }

  takeJump() {
    const was = this.jumpEdge;
    this.jumpEdge = false;
    return was;
  }

  takeAction() {
    const was = this.actionEdge;
    this.actionEdge = false;
    return was;
  }

  takePause() {
    const was = this.pauseEdge;
    this.pauseEdge = false;
    return was;
  }

  takeMute() {
    const was = this.muteEdge;
    this.muteEdge = false;
    return was;
  }
}
