// Bloomvale — deterministic scenes for screenshots (?shot=...&seed=...).
// Each scene builds a fixed garden state so the cover and the other shots
// show the game at its most complete: beds at several growth stages, the
// watering can in hand, seed and harvest inventories, and the season
// calendar. The live game never calls this; the scenes freeze the day clock
// so a capture is stable.

import { CROPS, SEASONS } from './config.js';
import { createState, seasonOfDay, startGame } from './state.js';
import { mulberry32 } from './rng.js';

function plant(state, col, row, cropId, growth, moisture = 80) {
  const plot = state.plots[row * 8 + col];
  plot.tilled = true;
  plot.crop = cropId;
  plot.growth = growth;
  plot.moisture = moisture;
  plot.wilt = 0;
}

function till(state, col, row) {
  state.plots[row * 8 + col].tilled = true;
}

function weed(state, col, row) {
  const plot = state.plots[row * 8 + col];
  plot.tilled = true;
  plot.weed = true;
}

// A lush menu backdrop: the title screen sits over a garden already growing.
export function demoMenuGarden(state) {
  plant(state, 0, 0, 'sunpetal', 1, 90);
  plant(state, 1, 0, 'sunpetal', 1, 90);
  plant(state, 2, 0, 'starcarrot', 1, 70);
  plant(state, 3, 0, 'starcarrot', 2, 80);
  plant(state, 4, 0, 'emberpepper', 1, 60);
  plant(state, 5, 0, 'moonberry', 2, 70);
  plant(state, 6, 0, 'sunpetal', 1, 90);
  plant(state, 7, 0, 'frostmelon', 1, 50);
  plant(state, 0, 1, 'starcarrot', 2, 80);
  plant(state, 1, 1, 'emberpepper', 2, 90);
  plant(state, 2, 1, 'emberpepper', 2, 90);
  plant(state, 3, 1, 'moonberry', 3, 70);
  plant(state, 4, 1, 'sunpetal', 1, 90);
  plant(state, 5, 1, 'starcarrot', 1, 60);
  plant(state, 6, 1, 'moonberry', 2, 80);
  plant(state, 7, 1, 'frostmelon', 2, 60);
  plant(state, 1, 2, 'sunpetal', 1, 80);
  plant(state, 3, 2, 'starcarrot', 2, 90);
  plant(state, 5, 2, 'emberpepper', 2, 80);
  till(state, 0, 2);
  till(state, 2, 2);
  till(state, 4, 2);
  till(state, 6, 2);
  till(state, 7, 2);
  state.day = 8;
  state.season = seasonOfDay(8);
  state.weather = 'sunny';
  state.coins = 132;
  state.earned = 132;
  state.water = 7;
  state.seeds = { sunpetal: 4, starcarrot: 3, emberpepper: 2, moonberry: 1, frostmelon: 1 };
  state.harvests = { sunpetal: 5, starcarrot: 3, emberpepper: 2, moonberry: 0, frostmelon: 0 };
  state.frozen = true;
}

export function applyShot(state, name, seed) {
  const rng = mulberry32(seed || 1);
  state.rng = rng;
  startGame(state);
  state.frozen = true;
  state.dayTimeLeft = 40;

  if (name === 'cover') {
    // Summer, day 8: every growth stage visible, can in hand over a plot.
    demoMenuGarden(state);
    state.mouse = { x: 330, y: 260, down: false };
    state.wateringAnim = 0.3;
  } else if (name === 'action') {
    // Autumn, day 12: mid-watering, a weed and aphids to manage, rain coming.
    state.day = 12;
    state.season = seasonOfDay(12);
    state.weather = 'cloudy';
    plant(state, 0, 0, 'moonberry', 2, 60);
    plant(state, 1, 0, 'moonberry', 3, 40);
    plant(state, 2, 0, 'moonberry', 1, 30);
    plant(state, 3, 0, 'starcarrot', 2, 90);
    plant(state, 4, 0, 'emberpepper', 2, 20);
    plant(state, 5, 0, 'sunpetal', 1, 80);
    plant(state, 6, 0, 'moonberry', 2, 50);
    plant(state, 7, 0, 'frostmelon', 1, 70);
    plant(state, 0, 1, 'starcarrot', 2, 10);
    plant(state, 1, 1, 'emberpepper', 2, 85);
    plant(state, 2, 1, 'moonberry', 3, 55);
    plant(state, 3, 1, 'sunpetal', 1, 75);
    plant(state, 4, 1, 'starcarrot', 1, 25);
    plant(state, 5, 1, 'moonberry', 2, 65);
    plant(state, 6, 1, 'emberpepper', 2, 95);
    plant(state, 7, 1, 'frostmelon', 2, 45);
    plant(state, 0, 2, 'moonberry', 3, 35);
    plant(state, 1, 2, 'starcarrot', 2, 60);
    plant(state, 2, 2, 'sunpetal', 1, 85);
    plant(state, 3, 2, 'emberpepper', 2, 15);
    weed(state, 5, 2);
    till(state, 4, 2);
    till(state, 6, 2);
    till(state, 7, 2);
    state.plots[1 * 8 + 1].aphids = true;
    state.plots[2 * 8 + 0].aphids = true;
    state.plots[0 * 8 + 4].wilt = 1;
    state.coins = 96;
    state.earned = 214;
    state.water = 4;
    state.seeds = { sunpetal: 2, starcarrot: 4, emberpepper: 3, moonberry: 5, frostmelon: 2 };
    state.harvests = { sunpetal: 9, starcarrot: 6, emberpepper: 4, moonberry: 3, frostmelon: 1 };
    state.mouse = { x: 470, y: 240, down: false };
    state.wateringAnim = 0.35;
  } else if (name === 'harvest') {
    // Winter edge, day 16: beds full of mature crops, basket full, goal near.
    state.day = 16;
    state.season = seasonOfDay(16);
    state.weather = 'sunny';
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 8; col++) {
        const crop = CROPS[(col + row * 2) % CROPS.length];
        plant(state, col, row, crop.id, crop.growDays, 70);
      }
    }
    state.plots[2 * 8 + 3].growth = 1; // one still growing, for contrast
    state.plots[0 * 8 + 6].growth = 2;
    state.coins = 301;
    state.earned = 342;
    state.water = 9;
    state.seeds = { sunpetal: 6, starcarrot: 5, emberpepper: 4, moonberry: 3, frostmelon: 4 };
    state.harvests = { sunpetal: 14, starcarrot: 11, emberpepper: 8, moonberry: 6, frostmelon: 4 };
    state.mouse = { x: 250, y: 350, down: false };
  } else if (name === 'end') {
    // The Harvest Festival: the year ended, goal beaten, final score shown.
    state.day = 20;
    state.season = 3;
    state.weather = 'sunny';
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 8; col++) {
        const crop = CROPS[(col + row) % CROPS.length];
        plant(state, col, row, crop.id, crop.growDays, 60);
      }
    }
    state.coins = 418;
    state.earned = 418;
    state.harvests = { sunpetal: 18, starcarrot: 14, emberpepper: 11, moonberry: 9, frostmelon: 7 };
    state.screen = 'over';
    state.won = true;
    state.best = 418;
  }
  // No day banner over a capture, and the basket total matches the counts.
  state.banner = null;
  state.stats.harvested = Object.values(state.harvests).reduce((a, b) => a + b, 0);
  return state;
}
