// Bloomvale — game state and rules: plots, planting, watering, growth,
// weeds, aphids, the day/season calendar, coins, hearts and the win/lose
// conditions. Rendering never mutates state; input calls these functions.

import {
  CROPS, PLOT_COLS, PLOT_ROWS, PLOT_X0, PLOT_Y0, PLOT_W, PLOT_H, PLOT_GAP_X, PLOT_GAP_Y,
  DAY_SECONDS, DAYS_PER_SEASON, SEASONS,
  TOTAL_DAYS, GOAL_COINS, START_COINS, START_HEARTS, CAN_MAX,
  cropById, growthPerDay, sellPrice, seasonBonus, WEATHERS,
} from './config.js';
import { mulberry32, pick, chance } from './rng.js';

export function seasonOfDay(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

function emptyPlot() {
  return {
    tilled: false, crop: null, growth: 0, moisture: 0,
    weed: false, aphids: false, wilt: 0, dead: false,
  };
}

export function createState(seed) {
  const rng = mulberry32(seed ?? (Date.now() % 2147483647));
  const plots = [];
  for (let i = 0; i < PLOT_COLS * PLOT_ROWS; i++) plots.push(emptyPlot());
  return {
    screen: 'menu', // menu | playing | paused | over
    won: false,
    day: 1,
    dayTimeLeft: DAY_SECONDS,
    weather: 'sunny',
    season: 0,
    coins: START_COINS,
    earned: 0, // lifetime coins earned: the score
    hearts: START_HEARTS,
    water: CAN_MAX,
    seeds: { sunpetal: 3, starcarrot: 2, emberpepper: 0, moonberry: 0, frostmelon: 0 },
    selectedSeed: 'sunpetal',
    harvests: { sunpetal: 0, starcarrot: 0, emberpepper: 0, moonberry: 0, frostmelon: 0 },
    plots,
    ladybugGuard: false,
    goldenCan: false,
    particles: [],
    floaters: [],
    butterflies: [],
    clouds: [],
    banner: null, // { text, sub, until }
    stats: { planted: 0, watered: 0, harvested: 0, weedsPulled: 0, daysPlayed: 0 },
    rng,
    best: 0,
    frozen: false, // screenshot scenes freeze the day clock
    mouse: { x: -100, y: -100, down: false },
    wateringAnim: 0, // >0 while the can is pouring (rendered droplets)
  };
}

export function startGame(state) {
  const fresh = createState();
  fresh.best = state.best;
  fresh.screen = 'playing';
  Object.assign(state, fresh);
  state.banner = { text: 'Day 1 — Spring', sub: 'Till a plot, plant a seed, keep it watered', until: 3 };
}

// ---- plot helpers -------------------------------------------------------

export function plotAt(state, col, row) {
  if (col < 0 || col >= PLOT_COLS || row < 0 || row >= PLOT_ROWS) return null;
  return state.plots[row * PLOT_COLS + col];
}

export function growthStage(plot) {
  if (!plot.crop) return -1;
  const crop = cropById(plot.crop);
  if (plot.growth >= crop.growDays) return 3; // mature, ready to harvest
  return Math.min(2, Math.floor((plot.growth / crop.growDays) * 3));
}

export function isReady(plot) {
  return plot.crop && growthStage(plot) === 3;
}

// ---- player actions (each returns 'ok' | a reason string) ---------------

export function tillPlot(state, plot) {
  if (plot.tilled) return 'already-tilled';
  if (plot.weed) return 'weed-first';
  plot.tilled = true;
  return 'ok';
}

export function plantSeed(state, plot) {
  if (!plot.tilled) return 'till-first';
  if (plot.weed) return 'weed-first';
  if (plot.crop) return 'occupied';
  if (plot.dead) return 'clear-dead';
  const id = state.selectedSeed;
  if ((state.seeds[id] || 0) <= 0) return 'no-seeds';
  state.seeds[id]--;
  plot.crop = id;
  plot.growth = 0;
  plot.moisture = 25; // a freshly planted seed starts a little damp
  plot.wilt = 0;
  state.stats.planted++;
  return 'ok';
}

export function waterPlot(state, plot) {
  if (!plot.tilled) return 'till-first';
  if (!plot.crop) return 'nothing-planted';
  if (plot.moisture >= 100) return 'already-wet';
  if (state.water <= 0 && !state.goldenCan) return 'can-empty';
  if (!state.goldenCan) state.water--;
  plot.moisture = 100;
  plot.wilt = 0;
  state.wateringAnim = 0.35;
  state.stats.watered++;
  spawnDroplets(state, plot);
  return 'ok';
}

export function harvestPlot(state, plot) {
  if (!isReady(plot)) return 'not-ready';
  const crop = cropById(plot.crop);
  const price = sellPrice(crop, state.season);
  state.coins += price;
  state.earned += price;
  state.harvests[plot.crop]++;
  state.stats.harvested++;
  spawnSparkles(state, plot, price);
  state.plots[state.plots.indexOf(plot)] = { ...emptyPlot(), tilled: true, moisture: 40 };
  return 'ok';
}

export function clearPlot(state, plot) {
  if (plot.weed) {
    plot.weed = false;
    state.stats.weedsPulled++;
    return 'ok';
  }
  if (plot.dead) {
    Object.assign(plot, emptyPlot(), { tilled: true });
    return 'ok';
  }
  if (plot.aphids) {
    plot.aphids = false;
    return 'ok';
  }
  return 'nothing-to-clear';
}

export function buySeed(state, id) {
  const crop = cropById(id);
  if (state.coins < crop.cost) return 'too-poor';
  state.coins -= crop.cost;
  state.seeds[id] = (state.seeds[id] || 0) + 1;
  state.selectedSeed = id;
  return 'ok';
}

export function buyPowerup(state, id) {
  const cost = { fertilizer: 8, ladybug: 10, goldencan: 15 }[id];
  if (state.coins < cost) return 'too-poor';
  state.coins -= cost;
  if (id === 'fertilizer') {
    for (const p of state.plots) {
      if (p.crop && !isReady(p)) p.growth = Math.min(cropById(p.crop).growDays, p.growth + 1);
    }
  } else if (id === 'ladybug') {
    for (const p of state.plots) p.aphids = false;
    state.ladybugGuard = true;
  } else if (id === 'goldencan') {
    for (const p of state.plots) if (p.tilled) p.moisture = 100;
    state.goldenCan = true;
  }
  return 'ok';
}

export function refillCan(state) {
  if (state.water >= CAN_MAX) return 'already-full';
  state.water = CAN_MAX;
  return 'ok';
}

// ---- day cycle ----------------------------------------------------------

function rollWeather(state) {
  const r = state.rng();
  state.weather = r < 0.55 ? 'sunny' : r < 0.8 ? 'cloudy' : 'rainy';
  if (state.weather === 'rainy') {
    for (const p of state.plots) if (p.tilled) p.moisture = 100;
  }
}

export function endDay(state, sound) {
  state.stats.daysPlayed++;
  // Growth: a crop drinks only while its soil is wet.
  for (const p of state.plots) {
    if (p.crop && !p.dead) {
      if (p.moisture > 0) {
        p.growth += growthPerDay(cropById(p.crop), state.season);
        p.wilt = 0;
      } else {
        p.wilt++;
        if (p.wilt >= 2) {
          // A thirsty crop withers: the garden loses a heart.
          p.dead = true;
          p.crop = null;
          state.hearts--;
          state.floaters.push({ text: 'A crop withered! -1 ♥', x: 480, y: 180, life: 2, color: '#e63946' });
        }
      }
      if (p.aphids) p.growth = Math.max(0, p.growth - 0.5);
    }
    // Soil dries out overnight unless it rained.
    p.moisture = Math.max(0, p.moisture - 45);
  }
  // Weeds and aphids move in overnight.
  for (const p of state.plots) {
    if (p.tilled && !p.crop && !p.weed && chance(state.rng, 0.18)) p.weed = true;
    if (p.crop && !p.aphids && !state.ladybugGuard && chance(state.rng, 0.14)) p.aphids = true;
  }
  state.ladybugGuard = false;
  state.goldenCan = false;

  if (state.hearts <= 0) {
    finishGame(state, false, sound);
    return;
  }
  if (state.day >= TOTAL_DAYS) {
    finishGame(state, state.earned >= GOAL_COINS, sound);
    return;
  }
  state.day++;
  state.season = seasonOfDay(state.day);
  state.dayTimeLeft = DAY_SECONDS;
  rollWeather(state);
  const seasonName = SEASONS[state.season];
  state.banner = {
    text: `Day ${state.day} — ${seasonName}`,
    sub: state.weather === 'rainy'
      ? 'Rain! Every plot is watered for free.'
      : state.weather === 'cloudy'
        ? 'Cloudy skies. Water your thirsty crops.'
        : 'A sunny day. Keep the soil damp.',
    until: 3,
  };
  if (sound) sound.dayBell();
}

function finishGame(state, won, sound) {
  state.screen = 'over';
  state.won = won;
  state.best = Math.max(state.best, state.earned);
  try { localStorage.setItem('bloomvale-best', String(state.best)); } catch { /* private mode */ }
  if (sound) { if (won) sound.win(); else sound.lose(); }
}

// ---- particles ----------------------------------------------------------

function plotCenter(state, plot) {
  const idx = state.plots.indexOf(plot);
  const col = idx % PLOT_COLS;
  const row = Math.floor(idx / PLOT_COLS);
  return {
    x: PLOT_X0 + col * (PLOT_W + PLOT_GAP_X) + PLOT_W / 2,
    y: PLOT_Y0 + row * (PLOT_H + PLOT_GAP_Y) + PLOT_H / 2,
  };
}

function spawnDroplets(state, plot) {
  const c = plotCenter(state, plot);
  for (let i = 0; i < 10; i++) {
    state.particles.push({
      x: c.x + (state.rng() - 0.5) * 50, y: c.y - 30 - state.rng() * 20,
      vx: (state.rng() - 0.5) * 20, vy: 60 + state.rng() * 60,
      life: 0.6, max: 0.6, color: '#4cc9f0', size: 3 + state.rng() * 2, kind: 'drop',
    });
  }
}

function spawnSparkles(state, plot, price) {
  const c = plotCenter(state, plot);
  for (let i = 0; i < 12; i++) {
    state.particles.push({
      x: c.x + (state.rng() - 0.5) * 60, y: c.y + (state.rng() - 0.5) * 40,
      vx: (state.rng() - 0.5) * 40, vy: -40 - state.rng() * 40,
      life: 0.9, max: 0.9, color: i % 3 === 0 ? '#ffd93b' : '#ffffff', size: 2 + state.rng() * 3, kind: 'spark',
    });
  }
  state.floaters.push({ text: `+${price} coins`, x: c.x, y: c.y - 30, life: 1.4, color: '#ffd93b' });
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.y -= 24 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.banner) {
    state.banner.until -= dt;
    if (state.banner.until <= 0) state.banner = null;
  }
  if (state.wateringAnim > 0) state.wateringAnim -= dt;
}

// Ambient life: butterflies by day, clouds drifting across the sky.
export function updateAmbient(state, dt, t) {
  if (state.butterflies.length < 3 && chance(state.rng, 0.004)) {
    state.butterflies.push({ x: -20, y: 120 + state.rng() * 120, vx: 25 + state.rng() * 20, phase: state.rng() * 6 });
  }
  for (const b of state.butterflies) {
    b.x += b.vx * dt;
    b.y += Math.sin(t * 3 + b.phase) * 12 * dt;
  }
  state.butterflies = state.butterflies.filter((b) => b.x < 1300);
  if (state.clouds.length < 4 && chance(state.rng, 0.002)) {
    state.clouds.push({ x: -160, y: 40 + state.rng() * 90, vx: 8 + state.rng() * 10, s: 0.7 + state.rng() * 0.6 });
  }
  for (const c of state.clouds) c.x += c.vx * dt;
  state.clouds = state.clouds.filter((c) => c.x < 1400);
}

export { CROPS, SEASONS, TOTAL_DAYS, GOAL_COINS, CAN_MAX, PLOT_COLS, PLOT_ROWS };
