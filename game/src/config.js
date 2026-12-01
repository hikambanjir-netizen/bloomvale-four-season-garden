// Bloomvale — game tuning: crops, seasons, weather, economy.
// Every number the game balances on lives here, so a reader can see the
// whole design (five crops on different schedules, four seasons that reward
// planting in-season, water that carries between days) without digging
// through the logic files.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const DAY_SECONDS = 45; // real seconds in one garden day
export const DAYS_PER_SEASON = 5;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length; // 20 days = one year
export const GOAL_COINS = 400; // coins earned by the end of day 20 wins the festival
export const START_COINS = 25;
export const START_HEARTS = 3;
export const CAN_MAX = 10; // watering-can capacity in water units
export const PLOT_COLS = 8;
export const PLOT_ROWS = 3;
export const PLOT_X0 = 64; // garden grid origin (shared by state + render)
export const PLOT_Y0 = 112;
export const PLOT_W = 96;
export const PLOT_H = 104;
export const PLOT_GAP_X = 10;
export const PLOT_GAP_Y = 12;

// A crop: what it costs, how long it takes, what it pays, which season loves it.
export const CROPS = [
  {
    id: 'sunpetal', name: 'Sunpetal', key: '1',
    cost: 2, sell: 6, growDays: 1, season: 0,
    petal: '#ffd93b', leaf: '#3f9e4d', blurb: 'Fast and sunny',
  },
  {
    id: 'starcarrot', name: 'Star Carrot', key: '2',
    cost: 3, sell: 10, growDays: 2, season: 1,
    petal: '#ff8c42', leaf: '#57a773', blurb: 'Sweet roots',
  },
  {
    id: 'emberpepper', name: 'Ember Pepper', key: '3',
    cost: 5, sell: 16, growDays: 2, season: 1,
    petal: '#e63946', leaf: '#2a9d8f', blurb: 'Hot in the sun',
  },
  {
    id: 'moonberry', name: 'Moonberry', key: '4',
    cost: 8, sell: 26, growDays: 3, season: 2,
    petal: '#9b5de5', leaf: '#6a994e', blurb: 'Autumn moons',
  },
  {
    id: 'frostmelon', name: 'Frost Melon', key: '5',
    cost: 10, sell: 34, growDays: 3, season: 3,
    petal: '#80ed99', leaf: '#386641', blurb: 'Loves the cold',
  },
];

// Season palettes: sky, hills, soil tint and light, so the garden visibly
// changes as the calendar turns.
export const SEASON_STYLE = [
  { skyTop: '#aee7ff', skyBot: '#e8f9d8', hill: '#7ec850', sun: '#ffd93b', name: 'Spring' },
  { skyTop: '#7ec8f7', skyBot: '#fff3b0', hill: '#4da34d', sun: '#ffbe0b', name: 'Summer' },
  { skyTop: '#f7b267', skyBot: '#ffe8c2', hill: '#c97b2d', sun: '#fb8500', name: 'Autumn' },
  { skyTop: '#b8d0e8', skyBot: '#eef3f7', hill: '#8fa8bf', sun: '#fff3b0', name: 'Winter' },
];

export const WEATHERS = ['sunny', 'cloudy', 'rainy'];

// Power-ups sold in the garden shop (right panel).
export const POWERUPS = [
  { id: 'fertilizer', name: 'Fertilizer', cost: 8, blurb: 'All crops +1 growth now' },
  { id: 'ladybug', name: 'Ladybug Crew', cost: 10, blurb: 'Clears aphids, guards tomorrow' },
  { id: 'goldencan', name: 'Golden Can', cost: 15, blurb: 'Waters every plot to full' },
];

export function cropById(id) {
  return CROPS.find((c) => c.id === id);
}

// A crop planted in its favourite season grows twice as fast and sells for
// half as much again: the real choice is what to plant now vs what the
// season rewards.
export function seasonBonus(crop, seasonIndex) {
  return crop.season === seasonIndex;
}

export function growthPerDay(crop, seasonIndex) {
  return seasonBonus(crop, seasonIndex) ? 2 : 1;
}

export function sellPrice(crop, seasonIndex) {
  return seasonBonus(crop, seasonIndex) ? Math.round(crop.sell * 1.5) : crop.sell;
}
