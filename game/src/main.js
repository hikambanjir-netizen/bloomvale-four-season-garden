// Bloomvale — entry point: canvas setup, the game loop, input wiring and
// the ?shot= scenes. The day clock only ticks while playing; screenshots
// freeze it so a capture is stable.

import { VIEW_W, VIEW_H, DAY_SECONDS } from './config.js';
import { createState, endDay, updateParticles, updateAmbient } from './state.js';
import { draw } from './render.js';
import { handleClick, handleKey } from './input.js';
import { SoundEngine } from './audio.js';
import { applyShot, demoMenuGarden } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1');

const state = createState(seed);
try {
  state.best = Number(localStorage.getItem('bloomvale-best') || '0');
} catch { /* private mode */ }

const sound = new SoundEngine();
if (shot) {
  applyShot(state, shot, seed);
} else {
  demoMenuGarden(state); // the title screen sits over a growing garden
}

// Exposed for the local playability probe (never used by the game itself).
window.__bloomvale = {
  get screen() { return state.screen; },
  get score() { return state.earned; },
  get coins() { return state.coins; },
  get day() { return state.day; },
  get hearts() { return state.hearts; },
  get water() { return state.water; },
  get season() { return state.season; },
  state,
  endDay: () => endDay(state, sound),
};

function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  state.mouse.x = p.x;
  state.mouse.y = p.y;
});

canvas.addEventListener('pointerdown', (e) => {
  sound.ensure();
  const p = toLogical(e);
  state.mouse.x = p.x;
  state.mouse.y = p.y;
  state.mouse.down = true;
  handleClick(state, p.x, p.y, sound);
});

window.addEventListener('pointerup', () => { state.mouse.down = false; });

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  sound.ensure();
  handleKey(state, e.code, sound);
});

let last = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  const t = elapsed;

  if (state.screen === 'playing' && !state.frozen) {
    state.dayTimeLeft -= dt;
    if (state.dayTimeLeft <= 0) endDay(state, sound);
    sound.seasonIndex = state.season;
  }
  updateParticles(state, dt);
  updateAmbient(state, dt, t);
  draw(ctx, state, t);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
