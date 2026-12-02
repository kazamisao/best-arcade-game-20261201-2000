// Neon Runner — shared tuning constants.
// Everything the game draws is measured in a fixed 960x540 stage that the
// page scales to the window, so gameplay feels identical at any size.

export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 540;

// The rooftops the runner crosses all share one surface line.
export const GROUND_Y = 452;

export const PLAYER_X = 176;
export const PLAYER_WIDTH = 34;
export const PLAYER_HEIGHT = 52;
export const PLAYER_SLIDE_HEIGHT = 29;

export const GRAVITY = 2400;
export const JUMP_VELOCITY = 905;
export const DOUBLE_JUMP_VELOCITY = 815;
export const SLIDE_FALL_BOOST = 2500;
export const COYOTE_SECONDS = 0.09;
export const JUMP_BUFFER_SECONDS = 0.12;

export const START_SPEED = 330;
export const MAX_SPEED = 665;
export const SPEED_RAMP_PER_METER = 0.55;

// Distance bookkeeping: 48 pixels of travel count as one metre.
export const PIXELS_PER_METER = 48;
export const METERS_PER_WAVE = 260;

export const SCORE_PER_25PX = 1;
export const ORB_SCORE = 15;
export const NEAR_MISS_SCORE = 25;
export const NEAR_MISS_WINDOW_PX = 30;

export const START_LIVES = 3;
export const INVULNERABLE_SECONDS = 1.6;

export const COLORS = {
  skyTop: '#0a0d24',
  skyBottom: '#05060e',
  farBuilding: '#10142e',
  nearBuilding: '#171c3d',
  windowLit: '#ffd166',
  roofFill: '#0d1020',
  roofEdge: '#22d3ee',
  gridLine: 'rgba(34, 211, 238, 0.16)',
  runner: '#22d3ee',
  runnerDark: '#0e7490',
  visor: '#ecfeff',
  spike: '#f471b5',
  block: '#fb7185',
  drone: '#c084fc',
  droneEye: '#fda4af',
  orb: '#ffd166',
  textMain: '#f8fafc',
  textDim: '#94a3b8',
  accent: '#f471b5',
  bonus: '#4ade80',
};
