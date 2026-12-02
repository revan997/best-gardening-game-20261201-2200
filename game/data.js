// data.js — one job: every constant the garden runs on.
// Crops, seasons, prices, layout geometry and the palette. No logic here
// except tiny pure lookups; the rules live in garden.js, the drawing in render.js.

export const W = 1280;
export const H = 720;

export const SEASON_DAYS = 10;      // days per season
export const TOTAL_DAYS = 40;       // a full year: 4 seasons x 10 days
export const PLOT_COUNT = 12;
export const TANK_MAX = 10;         // watering-can water capacity
export const WATER_PER_POUR = 1;    // water spent per watering click
export const MOISTURE_PER_POUR = 60;
export const MOISTURE_DRAIN = 25;   // moisture lost each End Day
export const MOISTURE_GROW_MIN = 20;// crops grow only above this moisture
export const START_COINS = 30;
export const START_SEEDS = 2;       // seeds of each crop at the start

// Five crops. days = days of moist growth to reach READY.
// favours = seasons that pay 2x. Anything else pays 0.5x (min 1 coin);
// winter is a poor season for every crop.
export const CROPS = [
  { id: 'radish',    name: 'Radish',    short: 'RAD', days: 2, cost: 2, value: 6,  favours: ['Spring'],          leaf: '#3fae4a', body: '#e23b4e' },
  { id: 'carrot',    name: 'Carrot',    short: 'CAR', days: 3, cost: 3, value: 10, favours: ['Spring', 'Autumn'], leaf: '#2f9e3e', body: '#ff7f1f' },
  { id: 'sunflower', name: 'Sunflower', short: 'SUN', days: 3, cost: 4, value: 12, favours: ['Summer'],          leaf: '#2f9e3e', body: '#ffc91f' },
  { id: 'tomato',    name: 'Tomato',    short: 'TOM', days: 4, cost: 5, value: 18, favours: ['Summer'],          leaf: '#2f9e3e', body: '#e8321f' },
  { id: 'pumpkin',   name: 'Pumpkin',   short: 'PUM', days: 5, cost: 8, value: 30, favours: ['Autumn'],          leaf: '#2f9e3e', body: '#ff8c1a' },
];

export const SEASONS = [
  { name: 'Spring', dot: '#ff7fb0', sky: '#aee6a0', bonus: 'Radish & Carrot pay 2x' },
  { name: 'Summer', dot: '#ffc91f', sky: '#ffe9a8', bonus: 'Sunflower & Tomato pay 2x' },
  { name: 'Autumn', dot: '#e8762b', sky: '#ffcf99', bonus: 'Carrot & Pumpkin pay 2x' },
  { name: 'Winter', dot: '#7fb8e8', sky: '#cfe8ff', bonus: 'Hard season — all crops pay 0.5x' },
];

// Weather: one roll per day, deterministic from the day number so a given
// day always has the same weather (screenshots stay reproducible).
// Sunny 50% · Rainy 30% (free watering: +30 moisture to every bed) ·
// Stormy 20% (one random growing crop wilts and must be cleared).
export const WEATHERS = [
  { id: 'sunny',  label: 'Sunny',  effect: 'Clear skies — a normal growing day.' },
  { id: 'rainy',  label: 'Rainy',  effect: 'Rain waters every bed +30 moisture!' },
  { id: 'stormy', label: 'Stormy', effect: 'Storm! One growing crop wilts — clear it.' },
];

export function weatherForDay(day) {
  const r = (day * 3 + 4) % 10;
  if (r < 5) return WEATHERS[0];
  if (r < 8) return WEATHERS[1];
  return WEATHERS[2];
}

// Stage names, index 0..4. growth counts moist days; stage is derived from it.
export const STAGES = ['Seed', 'Sprout', 'Growing', 'Mature', 'READY!'];

export function cropById(id) {
  return CROPS.find((c) => c.id === id) || null;
}

export function seasonForDay(day) {
  const idx = Math.min(SEASONS.length - 1, Math.max(0, Math.floor((day - 1) / SEASON_DAYS)));
  return { ...SEASONS[idx], index: idx, dayInSeason: Math.min(SEASON_DAYS, day - idx * SEASON_DAYS) };
}

// Coins a harvest pays: 2x in a favoured season, 0.5x (min 1) otherwise.
export function harvestValue(crop, day) {
  const season = seasonForDay(day).name;
  if (crop.favours.includes(season)) return crop.value * 2;
  return Math.max(1, Math.floor(crop.value / 2));
}

export function stageOf(crop, growth) {
  if (growth <= 0) return 0;
  if (growth >= crop.days) return 4;
  const p = growth / crop.days;
  if (p < 0.34) return 1;
  if (p < 0.67) return 2;
  return 3;
}

// ---- layout geometry (shared by render.js and main.js hit-testing) ----
export const LAYOUT = {
  topH: 64,
  bottomY: 656,
  leftW: 224,
  rightX: 1076,
  // centre field: 3 cols x 4 rows of plots
  plotW: 258,
  plotH: 126,
  plotGapX: 18,
  plotGapY: 14,
  fieldX: 246,
  fieldY: 84,
};

export const PALETTE = {
  soilDark: '#6b4423',
  soil: '#8a5a2b',
  soilLight: '#a9743c',
  grass: '#79c94f',
  grassDark: '#5da83a',
  panel: '#fff8e6',
  panelEdge: '#d9b36c',
  ink: '#3a2410',
  inkSoft: '#7a5a34',
  gold: '#ffc91f',
  water: '#2f9fe8',
  red: '#e8321f',
};
