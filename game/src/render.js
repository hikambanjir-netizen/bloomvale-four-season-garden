// Bloomvale — every pixel is drawn procedurally on one canvas: sky, hills,
// beds, plants at each growth stage, the watering can in hand, the HUD with
// score, season calendar, water and hearts, the seed shop, the harvest
// basket and the overlays. No images, no fonts from the network.

import {
  VIEW_W, VIEW_H, CROPS, SEASONS, SEASON_STYLE, PLOT_COLS, PLOT_ROWS,
  PLOT_X0, PLOT_Y0, PLOT_W, PLOT_H, PLOT_GAP_X, PLOT_GAP_Y,
  TOTAL_DAYS, GOAL_COINS, CAN_MAX, DAY_SECONDS,
  cropById, seasonBonus, sellPrice,
} from './config.js';
import { growthStage, isReady, seasonOfDay, dayInSeason } from './state.js';

// Right panel and bottom strip geometry (kept in one place for input.js).
export const PANEL_X = 930;
export const PANEL_W = 326;
export const SEED_CARD_H = 54;
export const SEED_Y0 = 122;
export const BASKET_Y0 = 424;
export const POWER_Y0 = 560;
export const POWER_H = 42;
export const POND = { x: 64, y: 540, w: 240, h: 96 };
export const END_DAY_BTN = { x: 700, y: 540, w: 202, h: 56 };

export function plotRect(col, row) {
  return {
    x: PLOT_X0 + col * (PLOT_W + PLOT_GAP_X),
    y: PLOT_Y0 + row * (PLOT_H + PLOT_GAP_Y),
    w: PLOT_W, h: PLOT_H,
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

// ---- plants -------------------------------------------------------------

function drawSprout(ctx, cx, baseY, s, leaf) {
  ctx.strokeStyle = '#2d6a2e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx - 2, baseY - 14 * s, cx, baseY - 18 * s);
  ctx.stroke();
  ctx.fillStyle = leaf;
  ctx.beginPath();
  ctx.ellipse(cx - 7 * s, baseY - 12 * s, 7 * s, 3.5 * s, -0.5, 0, Math.PI * 2);
  ctx.ellipse(cx + 7 * s, baseY - 12 * s, 7 * s, 3.5 * s, 0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawGrowing(ctx, cx, baseY, s, crop) {
  ctx.strokeStyle = '#2d6a2e';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx + 4, baseY - 20 * s, cx, baseY - 34 * s);
  ctx.stroke();
  ctx.fillStyle = crop.leaf;
  for (const [dx, dy, rot] of [[-11, -16, -0.7], [11, -22, 0.7], [-9, -28, -0.4], [9, -30, 0.4]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx * s, baseY + dy * s, 9 * s, 4 * s, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = crop.petal;
  ctx.beginPath();
  ctx.arc(cx, baseY - 38 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawMature(ctx, cx, baseY, s, crop, t, ready) {
  const sway = Math.sin(t * 1.6 + cx * 0.05) * 2;
  const pulse = ready ? 1 + Math.sin(t * 5) * 0.06 : 1;
  ctx.save();
  ctx.translate(cx + sway, baseY);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = '#2d6a2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6, -26 * s, 0, -46 * s);
  ctx.stroke();
  ctx.fillStyle = crop.leaf;
  for (const [dx, dy, rot] of [[-14, -20, -0.7], [14, -28, 0.7], [-12, -38, -0.4], [12, -40, 0.4]]) {
    ctx.beginPath();
    ctx.ellipse(dx * s, dy * s, 11 * s, 5 * s, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  // The crop's own fruit/flower: a different silhouette per crop.
  ctx.fillStyle = crop.petal;
  if (crop.id === 'sunpetal') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 11 * s, -50 * s + Math.sin(a) * 11 * s, 6 * s, 3.5 * s, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.arc(0, -50 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
  } else if (crop.id === 'starcarrot') {
    ctx.beginPath(); ctx.moveTo(-6 * s, -52 * s); ctx.lineTo(6 * s, -52 * s); ctx.lineTo(0, -34 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-3 * s, -46 * s); ctx.lineTo(3 * s, -46 * s); ctx.stroke();
  } else if (crop.id === 'emberpepper') {
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath(); ctx.ellipse(dx * s, -48 * s, 4.5 * s, 8 * s, dx * 0.06, 0, Math.PI * 2); ctx.fill();
    }
  } else if (crop.id === 'moonberry') {
    for (const [dx, dy] of [[-9, -46], [0, -52], [9, -46], [-4, -40], [5, -40]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(1 * s, -53 * s, 1.5 * s, 0, Math.PI * 2); ctx.fill();
  } else { // frostmelon
    ctx.beginPath(); ctx.ellipse(0, -46 * s, 12 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2f6b3a'; ctx.lineWidth = 2;
    for (const dx of [-6, 0, 6]) {
      ctx.beginPath(); ctx.moveTo(dx * s, -54 * s); ctx.quadraticCurveTo(dx * s + 3, -46 * s, dx * s, -38 * s); ctx.stroke();
    }
  }
  ctx.restore();
  if (ready) {
    // A golden ring says "harvest me" at a glance, even shrunk.
    ctx.strokeStyle = `rgba(255, 217, 59, ${0.55 + Math.sin(t * 5) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 28 * s, 30, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWeed(ctx, cx, baseY) {
  ctx.strokeStyle = '#1b4332';
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + i * 7, baseY - 18, cx + i * 9, baseY - 26 - Math.abs(i) * -4);
    ctx.stroke();
  }
}

function drawPlot(ctx, state, plot, col, row, t) {
  const r = plotRect(col, row);
  const cx = r.x + r.w / 2;
  const baseY = r.y + r.h - 14;
  // Wooden bed frame.
  ctx.fillStyle = '#8b5e34';
  rr(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 8);
  ctx.fill();
  // Soil: dark when wet, pale when dry.
  const wet = plot.moisture / 100;
  const soilR = Math.round(96 + (1 - wet) * 50);
  const soilG = Math.round(64 + (1 - wet) * 38);
  const soilB = Math.round(40 + (1 - wet) * 22);
  ctx.fillStyle = plot.dead ? '#5a5a5a' : `rgb(${soilR},${soilG},${soilB})`;
  rr(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  // Furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(r.x + 6, r.y + (i * r.h) / 4);
    ctx.lineTo(r.x + r.w - 6, r.y + (i * r.h) / 4);
    ctx.stroke();
  }
  if (!plot.tilled) {
    // Untilled grass.
    ctx.fillStyle = '#6ab04c';
    for (let i = 0; i < 5; i++) {
      const gx = r.x + 14 + i * 16;
      ctx.beginPath();
      ctx.moveTo(gx, r.y + r.h - 10);
      ctx.lineTo(gx + 4, r.y + r.h - 26);
      ctx.lineTo(gx + 8, r.y + r.h - 10);
      ctx.fill();
    }
    text(ctx, 'till me', cx, r.y + 26, 11, 'rgba(255,255,255,0.85)', 'center');
    return;
  }
  if (plot.weed) drawWeed(ctx, cx - 18, baseY);
  if (plot.dead) {
    ctx.strokeStyle = '#3d3d3d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 10, baseY); ctx.lineTo(cx + 6, baseY - 24);
    ctx.moveTo(cx + 10, baseY); ctx.lineTo(cx - 4, baseY - 20);
    ctx.stroke();
    text(ctx, 'withered — click to clear', cx, r.y + 18, 10, '#ffccd5', 'center');
    return;
  }
  if (plot.crop) {
    const crop = cropById(plot.crop);
    const stage = growthStage(plot);
    const wilted = plot.wilt > 0;
    ctx.save();
    if (wilted) { ctx.globalAlpha = 0.65; ctx.filter = 'saturate(0.4)'; }
    if (stage === 0) {
      ctx.fillStyle = crop.petal;
      for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.arc(cx + dx, baseY - 6, 3, 0, Math.PI * 2); ctx.fill(); }
    } else if (stage === 1) drawSprout(ctx, cx, baseY, 1, crop.leaf);
    else if (stage === 2) drawGrowing(ctx, cx, baseY, 1, crop);
    else drawMature(ctx, cx, baseY, 1, crop, t, true);
    ctx.restore();
    if (wilted) text(ctx, 'thirsty!', cx, r.y + 16, 11, '#ffd166', 'center');
    if (plot.aphids) {
      ctx.fillStyle = '#222';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(cx - 14 + i * 5 + Math.sin(t * 2 + i) * 1.5, baseY - 34 - (i % 2) * 6, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, 'aphids!', cx, r.y + 16, 11, '#ff8fa3', 'center');
    }
    if (isReady(plot)) text(ctx, 'READY', cx, r.y + 16, 12, '#ffd93b', 'center');
  } else if (!plot.weed) {
    text(ctx, 'empty bed', cx, r.y + 24, 11, 'rgba(255,255,255,0.6)', 'center');
  }
  // Dry soil warning: a blue droplet when the crop is thirsty.
  if (plot.crop && plot.moisture < 30 && !isReady(plot)) {
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.moveTo(r.x + r.w - 14, r.y + 8);
    ctx.quadraticCurveTo(r.x + r.w - 6, r.y + 20, r.x + r.w - 14, r.y + 24);
    ctx.quadraticCurveTo(r.x + r.w - 22, r.y + 20, r.x + r.w - 14, r.y + 8);
    ctx.fill();
  }
}

// ---- watering can (the tool in hand) ------------------------------------

function drawWateringCan(ctx, x, y, pouring) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pouring ? -0.5 : -0.15);
  ctx.fillStyle = '#2a9d8f';
  rr(ctx, -16, -12, 30, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#21867a';
  ctx.fillRect(-18, -16, 34, 6);
  ctx.strokeStyle = '#2a9d8f';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(30, 6); ctx.stroke();
  ctx.fillStyle = '#8ecae6';
  ctx.beginPath(); ctx.arc(31, 8, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#21867a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-16, -8); ctx.quadraticCurveTo(-26, -14, -24, 2); ctx.stroke();
  ctx.restore();
  if (pouring) {
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.9)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const dx = 34 + i * 5;
      ctx.beginPath();
      ctx.moveTo(x + dx, y + 14);
      ctx.lineTo(x + dx - 3, y + 34 + (i % 2) * 6);
      ctx.stroke();
    }
  }
}

// ---- HUD ------------------------------------------------------------------

function drawHeart(ctx, x, y, filled) {
  ctx.fillStyle = filled ? '#ef476f' : 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x, y + 6);
  ctx.bezierCurveTo(x - 9, y - 3, x - 4, y - 10, x, y - 4);
  ctx.bezierCurveTo(x + 4, y - 10, x + 9, y - 3, x, y + 6);
  ctx.fill();
}

function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(20, 48, 28, 0.92)';
  ctx.fillRect(0, 0, VIEW_W, 70);
  ctx.fillStyle = '#ffd93b';
  ctx.fillRect(0, 70, VIEW_W, 3);

  text(ctx, 'BLOOMVALE', 20, 30, 22, '#ffd93b');
  text(ctx, 'four-season garden', 20, 52, 11, '#b7e4c7');

  text(ctx, 'SCORE', 200, 22, 11, '#b7e4c7');
  text(ctx, String(state.earned).padStart(4, '0'), 200, 50, 26, '#ffffff');

  text(ctx, 'COINS', 320, 22, 11, '#b7e4c7');
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath(); ctx.arc(332, 42, 9, 0, Math.PI * 2); ctx.fill();
  text(ctx, '¢', 332, 46, 12, '#7a5b00', 'center');
  text(ctx, String(state.coins), 348, 50, 24, '#ffffff');

  // Day + season calendar: 20 cells, coloured per season, today outlined.
  const season = SEASONS[state.season];
  text(ctx, `DAY ${state.day}/${TOTAL_DAYS} · ${season}`, 470, 22, 13, '#ffffff');
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const cx = 470 + (d - 1) * 15;
    const sIdx = Math.floor((d - 1) / 5);
    ctx.fillStyle = d < state.day ? '#5c7a5c' : SEASON_STYLE[sIdx].hill;
    if (d === state.day) ctx.fillStyle = '#ffd93b';
    rr(ctx, cx, 30, 13, 16, 3);
    ctx.fill();
    if (d === state.day) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      rr(ctx, cx, 30, 13, 16, 3);
      ctx.stroke();
    }
  }
  text(ctx, state.weather === 'rainy' ? '☂ rain — free water!' : state.weather, 470, 62, 11, '#b7e4c7');

  // Water can gauge.
  text(ctx, 'WATER', 800, 22, 11, '#b7e4c7');
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  rr(ctx, 800, 30, 110, 16, 8);
  ctx.fill();
  ctx.fillStyle = state.water > 0 ? '#4cc9f0' : '#e63946';
  const wfrac = state.water / CAN_MAX;
  if (wfrac > 0) { rr(ctx, 800, 30, 110 * wfrac, 16, 8); ctx.fill(); }
  text(ctx, `${state.water}/${CAN_MAX}`, 916, 44, 13, '#ffffff');

  // Hearts.
  text(ctx, 'GARDEN', 970, 22, 11, '#b7e4c7');
  for (let i = 0; i < 3; i++) drawHeart(ctx, 986 + i * 22, 42, i < state.hearts);

  // Festival goal.
  text(ctx, `FESTIVAL GOAL ${state.earned}/${GOAL_COINS}`, 1080, 22, 11, '#b7e4c7');
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  rr(ctx, 1080, 30, 180, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd93b';
  const gfrac = Math.min(1, state.earned / GOAL_COINS);
  if (gfrac > 0) { rr(ctx, 1080, 30, 180 * gfrac, 16, 8); ctx.fill(); }
}

// ---- right panel ----------------------------------------------------------

function drawPanel(ctx, state, t) {
  ctx.fillStyle = 'rgba(20, 48, 28, 0.88)';
  rr(ctx, PANEL_X, 84, PANEL_W, 616, 12);
  ctx.fill();

  text(ctx, 'SEED SHOP — click to buy, 1–5 to pick', PANEL_X + 14, SEED_Y0 - 8, 12, '#ffd93b');
  CROPS.forEach((crop, i) => {
    const y = SEED_Y0 + i * SEED_CARD_H;
    const owned = state.seeds[crop.id] || 0;
    const selected = state.selectedSeed === crop.id;
    const afford = state.coins >= crop.cost;
    ctx.fillStyle = selected ? 'rgba(255, 217, 59, 0.25)' : 'rgba(255,255,255,0.08)';
    rr(ctx, PANEL_X + 10, y, PANEL_W - 20, SEED_CARD_H - 8, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffd93b';
      ctx.lineWidth = 2;
      rr(ctx, PANEL_X + 10, y, PANEL_W - 20, SEED_CARD_H - 8, 8);
      ctx.stroke();
    }
    // Crop swatch: a tiny mature plant.
    ctx.fillStyle = crop.petal;
    ctx.beginPath(); ctx.arc(PANEL_X + 32, y + 22, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.ellipse(PANEL_X + 32, y + 36, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${crop.key} · ${crop.name}${seasonBonus(crop, state.season) ? ' ★' : ''}`, PANEL_X + 52, y + 20, 14, '#ffffff');
    text(ctx, `${crop.blurb} · ${crop.growDays}d`, PANEL_X + 52, y + 38, 11, '#b7e4c7');
    text(ctx, `¢${crop.cost}`, PANEL_X + PANEL_W - 62, y + 20, 14, afford ? '#ffd93b' : '#e63946', 'right');
    text(ctx, `sells ${sellPrice(crop, state.season)}¢ · own ${owned}`, PANEL_X + PANEL_W - 62, y + 38, 11, '#ffffff', 'right');
  });

  // Harvest basket.
  text(ctx, 'HARVEST BASKET', PANEL_X + 14, BASKET_Y0 - 6, 12, '#ffd93b');
  let bx = PANEL_X + 14;
  CROPS.forEach((crop) => {
    const n = state.harvests[crop.id] || 0;
    ctx.fillStyle = crop.petal;
    ctx.beginPath(); ctx.arc(bx + 8, BASKET_Y0 + 18, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, `×${n}`, bx + 20, BASKET_Y0 + 22, 12, '#ffffff');
    bx += 62;
  });
  text(ctx, `Harvested this year: ${state.stats.harvested}`, PANEL_X + 14, BASKET_Y0 + 46, 11, '#b7e4c7');

  // Power-ups.
  text(ctx, 'GARDEN SHOP', PANEL_X + 14, POWER_Y0 - 8, 12, '#ffd93b');
  const ups = [
    { id: 'fertilizer', label: 'Fertilizer', blurb: 'All planted crops +1 growth now', cost: 8 },
    { id: 'ladybug', label: 'Ladybug Crew', blurb: 'Clears aphids, guards tomorrow', cost: 10 },
    { id: 'goldencan', label: 'Golden Can', blurb: 'Waters every plot to full', cost: 15 },
  ];
  ups.forEach((u, i) => {
    const y = POWER_Y0 + i * (POWER_H + 6);
    const afford = state.coins >= u.cost;
    ctx.fillStyle = afford ? 'rgba(76, 201, 240, 0.18)' : 'rgba(255,255,255,0.06)';
    rr(ctx, PANEL_X + 10, y, PANEL_W - 20, POWER_H, 8);
    ctx.fill();
    text(ctx, u.label, PANEL_X + 22, y + 18, 12, '#ffffff');
    text(ctx, `¢${u.cost}`, PANEL_X + PANEL_W - 24, y + 18, 13, afford ? '#4cc9f0' : '#e63946', 'right');
    text(ctx, u.blurb, PANEL_X + 22, y + 34, 10, '#b7e4c7');
  });
  text(ctx, 'P pause · M mute · Space end day · R refill can', PANEL_X + 14, POWER_Y0 + 3 * (POWER_H + 6) + 8, 11, '#b7e4c7');
}

// ---- bottom strip: pond, day timer, end-day -------------------------------

function drawBottom(ctx, state, t) {
  // Pond: click to refill the watering can.
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.ellipse(POND.x + POND.w / 2, POND.y + POND.h / 2, POND.w / 2, POND.h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#457b9d';
  ctx.beginPath();
  ctx.ellipse(POND.x + POND.w / 2, POND.y + POND.h / 2 - 6, POND.w / 2 - 14, POND.h / 2 - 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(POND.x + POND.w / 2, POND.y + POND.h / 2 - 6, POND.w / 2 - 30, POND.h / 2 - 22, 0, 0.3, Math.PI * 0.8);
  ctx.stroke();
  text(ctx, 'POND — click to refill can', POND.x + POND.w / 2, POND.y + POND.h - 8, 12, '#ffffff', 'center');

  // Day timer: the sun arc drains as the day runs out.
  const frac = state.dayTimeLeft / DAY_SECONDS;
  text(ctx, `Day ${state.day} — ${state.weather}`, 340, 560, 14, '#ffffff');
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  rr(ctx, 340, 570, 320, 12, 6);
  ctx.fill();
  ctx.fillStyle = state.weather === 'rainy' ? '#4cc9f0' : '#ffb703';
  rr(ctx, 340, 570, 320 * frac, 12, 6);
  ctx.fill();
  text(ctx, 'sunlight left today', 340, 602, 11, 'rgba(255,255,255,0.8)');

  // End Day button.
  ctx.fillStyle = '#ffd93b';
  rr(ctx, END_DAY_BTN.x, END_DAY_BTN.y, END_DAY_BTN.w, END_DAY_BTN.h, 10);
  ctx.fill();
  text(ctx, 'END DAY  ⏎', END_DAY_BTN.x + END_DAY_BTN.w / 2, END_DAY_BTN.y + 36, 18, '#1d3557', 'center');

  text(ctx, 'Click a plot: till → plant → water → harvest · weeds & aphids: click to clear', 64, 668, 12, 'rgba(255,255,255,0.85)');
  text(ctx, `Best score: ${state.best}`, 700, 668, 12, 'rgba(255,255,255,0.85)');
}

// ---- overlays ---------------------------------------------------------------

function dim(ctx) {
  ctx.fillStyle = 'rgba(10, 25, 15, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawMenu(ctx, state) {
  dim(ctx);
  ctx.fillStyle = 'rgba(20, 48, 28, 0.92)';
  rr(ctx, 290, 120, 700, 480, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd93b';
  ctx.lineWidth = 3;
  rr(ctx, 290, 120, 700, 480, 16);
  ctx.stroke();
  text(ctx, 'BLOOMVALE', 640, 200, 54, '#ffd93b', 'center');
  text(ctx, 'a four-season garden game', 640, 236, 20, '#b7e4c7', 'center');
  const lines = [
    'Till the beds, plant seeds, keep them watered.',
    'Each crop loves one season: plant in season to grow twice as fast',
    'and sell for half as much again. Rain waters everything for free.',
    'Pull weeds, shoo aphids, and never let a crop go thirsty two days',
    'in a row — a withered crop costs the garden a heart.',
    'Earn 400 coins by the end of Day 20 to win the Harvest Festival!',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 290 + i * 26, 15, '#ffffff', 'center'));
  text(ctx, 'Mouse: click plots, seeds & shop  ·  1–5 seeds · Space end day · P pause · M mute', 640, 470, 13, '#b7e4c7', 'center');
  const blink = 0.6 + Math.sin(Date.now() / 300) * 0.4;
  ctx.fillStyle = `rgba(255, 217, 59, ${blink})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click or press Enter to start', 640, 540);
  if (state.best > 0) text(ctx, `Best score: ${state.best}`, 640, 575, 14, '#ffffff', 'center');
}

function drawPaused(ctx) {
  dim(ctx);
  text(ctx, 'PAUSED', 640, 340, 48, '#ffffff', 'center');
  text(ctx, 'Press P to keep gardening', 640, 380, 18, '#b7e4c7', 'center');
}

function drawOver(ctx, state) {
  dim(ctx);
  ctx.fillStyle = 'rgba(20, 48, 28, 0.95)';
  rr(ctx, 340, 150, 600, 420, 16);
  ctx.fill();
  ctx.strokeStyle = state.won ? '#ffd93b' : '#e63946';
  ctx.lineWidth = 3;
  rr(ctx, 340, 150, 600, 420, 16);
  ctx.stroke();
  if (state.won) {
    text(ctx, 'HARVEST FESTIVAL!', 640, 230, 40, '#ffd93b', 'center');
    text(ctx, 'You did it — the garden fed the whole village.', 640, 268, 16, '#ffffff', 'center');
  } else {
    text(ctx, 'THE GARDEN WITHERED', 640, 230, 36, '#ff8fa3', 'center');
    text(ctx, state.hearts <= 0
      ? 'Too many crops withered. The garden lost its last heart.'
      : 'The year ended short of the festival goal.', 640, 268, 16, '#ffffff', 'center');
  }
  text(ctx, 'FINAL SCORE', 640, 330, 14, '#b7e4c7', 'center');
  text(ctx, String(state.earned), 640, 390, 64, '#ffffff', 'center');
  text(ctx, `Day ${state.day} of ${TOTAL_DAYS} · ${SEASONS[state.season]}`, 640, 432, 16, '#ffffff', 'center');
  text(ctx, `Harvested ${state.stats.harvested} crops · pulled ${state.stats.weedsPulled} weeds`, 640, 460, 14, '#b7e4c7', 'center');
  text(ctx, `BEST: ${state.best}`, 640, 494, 16, '#ffd93b', 'center');
  const blink = 0.6 + Math.sin(Date.now() / 300) * 0.4;
  ctx.fillStyle = `rgba(255, 217, 59, ${blink})`;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press Enter to plant again', 640, 540);
}

// ---- main draw --------------------------------------------------------------

export function draw(ctx, state, t) {
  const style = SEASON_STYLE[state.season];
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, style.skyTop);
  sky.addColorStop(1, style.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun.
  ctx.fillStyle = style.sun;
  ctx.beginPath(); ctx.arc(1150, 90, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(1150, 90, 46, 0, Math.PI * 2); ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of state.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 34 * c.s, c.y + 6 * c.s, 36 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hills + fence.
  ctx.fillStyle = style.hill;
  ctx.beginPath();
  ctx.moveTo(0, 480);
  ctx.quadraticCurveTo(320, 400, 640, 470);
  ctx.quadraticCurveTo(960, 540, 1280, 460);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8b5e34';
  for (let x = 40; x < 1280; x += 90) ctx.fillRect(x, 452, 8, 34);
  ctx.fillRect(0, 462, 1280, 6);
  ctx.fillRect(0, 478, 1280, 5);
  // Garden lawn.
  ctx.fillStyle = '#5da24a';
  rr(ctx, 40, 92, 880, 560, 14);
  ctx.fill();
  text(ctx, 'YOUR GARDEN', 64, 108, 13, 'rgba(255,255,255,0.9)');
  text(ctx, `${SEASONS[state.season]} · Day ${dayInSeason(state.day)} of 5`, 880, 108, 13, 'rgba(255,255,255,0.9)', 'right');

  // Plots.
  state.plots.forEach((plot, i) => {
    drawPlot(ctx, state, plot, i % PLOT_COLS, Math.floor(i / PLOT_COLS), t);
  });

  // Butterflies.
  for (const b of state.butterflies) {
    ctx.fillStyle = '#ff8fa3';
    const flap = Math.sin(t * 10 + b.phase) * 4;
    ctx.beginPath(); ctx.ellipse(b.x - 4, b.y + flap, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(b.x + 4, b.y - flap, 5, 3, 0.5, 0, Math.PI * 2); ctx.fill();
  }

  drawBottom(ctx, state, t);
  drawPanel(ctx, state, t);
  drawHud(ctx, state);

  // Particles + floaters.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.text, f.x, f.y, 16, f.color, 'center');
  }
  ctx.globalAlpha = 1;

  // Watering can in hand: follows the mouse over the garden.
  if (state.screen === 'playing' && state.mouse.y > 90 && state.mouse.x < 920) {
    drawWateringCan(ctx, state.mouse.x, state.mouse.y - 10, state.wateringAnim > 0);
  }

  // Day banner.
  if (state.banner) {
    const a = Math.min(1, state.banner.until);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(20, 48, 28, 0.85)';
    rr(ctx, 380, 300, 520, 92, 12);
    ctx.fill();
    text(ctx, state.banner.text, 640, 340, 30, '#ffd93b', 'center');
    text(ctx, state.banner.sub, 640, 370, 15, '#ffffff', 'center');
    ctx.globalAlpha = 1;
  }

  if (state.screen === 'menu') drawMenu(ctx, state);
  if (state.screen === 'paused') drawPaused(ctx);
  if (state.screen === 'over') drawOver(ctx, state);
}
