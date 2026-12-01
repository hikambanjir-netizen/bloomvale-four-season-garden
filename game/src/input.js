// Bloomvale — input: mouse clicks do the context action on a plot
// (till → plant → water → harvest, weeds/aphids/dead plants clear on click),
// the seed shop and power-ups live in the right panel, the pond refills the
// can, and the keyboard covers everything the mouse does.

import { CROPS, PLOT_COLS, PLOT_ROWS } from './config.js';
import {
  plotAt, tillPlot, plantSeed, waterPlot, harvestPlot, clearPlot,
  buySeed, buyPowerup, refillCan, endDay, isReady, startGame,
} from './state.js';
import {
  PANEL_X, PANEL_W, SEED_CARD_H, SEED_Y0, BASKET_Y0, POWER_Y0, POWER_H,
  POND, END_DAY_BTN, plotRect,
} from './render.js';

function inside(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function plotFromPoint(state, x, y) {
  for (let row = 0; row < PLOT_ROWS; row++) {
    for (let col = 0; col < PLOT_COLS; col++) {
      const r = plotRect(col, row);
      if (inside(x, y, r)) return { plot: plotAt(state, col, row), col, row };
    }
  }
  return null;
}

// One click on a plot does whatever that plot needs next, so the game is
// playable with the mouse alone and every action answers at once.
export function clickPlot(state, plot, sound) {
  if (!plot.tilled) {
    if (tillPlot(state, plot) === 'ok') sound.till();
    else sound.error();
    return;
  }
  if (plot.weed || plot.dead || plot.aphids) {
    if (clearPlot(state, plot) === 'ok') sound.pull();
    else sound.error();
    return;
  }
  if (plot.crop) {
    if (isReady(plot)) {
      if (harvestPlot(state, plot) === 'ok') { sound.harvest(); sound.coin(); }
      else sound.error();
    } else if (plot.moisture < 100) {
      if (waterPlot(state, plot) === 'ok') sound.water();
      else sound.error();
    } else {
      sound.error();
    }
    return;
  }
  // Empty tilled bed: plant the selected seed.
  if (plantSeed(state, plot) === 'ok') sound.plant();
  else sound.error();
}

export function handleClick(state, x, y, sound) {
  if (state.screen === 'menu') { startGame(state); sound.ensure(); return; }
  if (state.screen === 'over') { startGame(state); return; }
  if (state.screen !== 'playing') return;

  // Pond refills the can.
  if (inside(x, y, POND)) {
    if (refillCan(state) === 'ok') sound.water();
    else sound.error();
    return;
  }
  // End Day button.
  if (inside(x, y, END_DAY_BTN)) { endDay(state, sound); return; }

  // Seed shop cards (right panel).
  for (let i = 0; i < CROPS.length; i++) {
    const r = { x: PANEL_X + 10, y: SEED_Y0 + i * SEED_CARD_H, w: PANEL_W - 20, h: SEED_CARD_H - 8 };
    if (inside(x, y, r)) {
      const crop = CROPS[i];
      if (state.selectedSeed === crop.id && (state.seeds[crop.id] || 0) > 0) return; // already picked
      if ((state.seeds[crop.id] || 0) > 0 && state.selectedSeed !== crop.id) {
        state.selectedSeed = crop.id;
        return;
      }
      if (buySeed(state, crop.id) === 'ok') sound.buy();
      else sound.error();
      return;
    }
  }

  // Power-up buttons.
  const ups = ['fertilizer', 'ladybug', 'goldencan'];
  for (let i = 0; i < ups.length; i++) {
    const r = { x: PANEL_X + 10, y: POWER_Y0 + i * (POWER_H + 6), w: PANEL_W - 20, h: POWER_H };
    if (inside(x, y, r)) {
      if (buyPowerup(state, ups[i]) === 'ok') sound.buy();
      else sound.error();
      return;
    }
  }

  // Garden plots.
  const hit = plotFromPoint(state, x, y);
  if (hit) clickPlot(state, hit.plot, sound);
}

export function handleKey(state, code, sound) {
  if (code === 'Enter') {
    if (state.screen === 'menu' || state.screen === 'over') { startGame(state); sound.ensure(); }
    return;
  }
  if (code === 'KeyM') { sound.setMuted(!sound.muted); return; }
  if (state.screen === 'paused') {
    if (code === 'KeyP') state.screen = 'playing';
    return;
  }
  if (state.screen !== 'playing') return;
  if (code === 'KeyP') { state.screen = 'paused'; return; }
  if (code === 'Space') { endDay(state, sound); return; }
  if (code === 'KeyR') {
    if (refillCan(state) === 'ok') sound.water();
    else sound.error();
    return;
  }
  const crop = CROPS.find((c) => `Digit${c.key}` === code || `Numpad${c.key}` === code);
  if (crop) state.selectedSeed = crop.id;
}
