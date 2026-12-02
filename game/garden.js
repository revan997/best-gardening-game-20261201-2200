// garden.js — one job: the game state and its rules.
// Planting, watering, growth, harvest, End Day and the demo scenes.
// It knows nothing about canvas drawing; render.js reads this state.

import {
  CROPS, PLOT_COUNT, TANK_MAX, WATER_PER_POUR, MOISTURE_PER_POUR,
  MOISTURE_DRAIN, MOISTURE_GROW_MIN, START_COINS, START_SEEDS,
  cropById, harvestValue, stageOf, weatherForDay, LAYOUT,
} from './data.js';

export function createState() {
  const seeds = {};
  const harvestInv = {};
  for (const c of CROPS) { seeds[c.id] = START_SEEDS; harvestInv[c.id] = 0; }
  return {
    day: 1,
    coins: START_COINS,
    coinsEarned: 0,
    harvestCount: 0,
    water: TANK_MAX,
    seeds,
    harvestInv,
    plots: Array.from({ length: PLOT_COUNT }, () => ({ crop: null, growth: 0, moisture: 0, pop: 0, wilted: false })),
    tool: 'can',          // 'can' (watering can) or a crop id (seed selected)
    selectedSeed: null,
    gameOver: false,
    weather: weatherForDay(1), // today's weather: Sunny / Rainy / Stormy
    beePlot: null,        // plot index the pollinator bee visits today (2x harvest)
    demoRain: null,       // plot index the can keeps watering (demo scenes)
    demoCan: null,        // {x,y} fixed can position for screenshots (no mouse)
    message: 'Welcome to Goldenrow Garden! Pick a seed, plant it, water it.',
    particles: [],        // {x,y,vx,vy,life,maxLife,color,size,kind}
    floats: [],           // {x,y,text,life,color}
    shake: 0,
  };
}

export function plotAt(state, i) { return state.plots[i]; }

export function isReady(state, i) {
  const p = state.plots[i];
  if (!p.crop || p.wilted) return false;
  return stageOf(cropById(p.crop), p.growth) === 4;
}

// Click a wilted bed to clear it: the dead crop is gone, the bed is empty.
export function clearWilted(state, i) {
  const p = state.plots[i];
  if (!p.wilted) return false;
  const c = cropById(p.crop);
  state.plots[i] = { crop: null, growth: 0, moisture: p.moisture, pop: 1, wilted: false };
  state.message = `Cleared the wilted ${c ? c.name : 'crop'} — the bed is free to plant again.`;
  return true;
}

export function selectSeed(state, cropId) {
  state.selectedSeed = cropId;
  state.tool = cropId;
  const c = cropById(cropId);
  state.message = c ? `Planting ${c.name} — click an empty bed. (${c.days} days, ${c.cost} coins a seed)` : '';
}

export function selectCan(state) {
  state.tool = 'can';
  state.selectedSeed = null;
  state.message = 'Watering can in hand — click a bed to water it (+60 moisture).';
}

// Plant the selected seed on an empty plot. Returns true on success.
export function plant(state, i) {
  const p = state.plots[i];
  if (state.gameOver || !state.selectedSeed || p.crop) return false;
  const c = cropById(state.selectedSeed);
  if (!c || state.seeds[c.id] <= 0) { state.message = `Out of ${c ? c.name : ''} seeds!`; return false; }
  state.seeds[c.id] -= 1;
  p.crop = c.id;
  p.growth = 0;
  p.moisture = 60;
  p.pop = 1;
  p.wilted = false;
  burst(state, plotCenter(i).x, plotCenter(i).y - 10, '#7ec850', 10, 'leaf');
  state.message = `${c.name} planted! Water it to help it grow.`;
  return true;
}

// Water a plot with the can. Returns true on success.
export function water(state, i) {
  const p = state.plots[i];
  if (state.gameOver || !p.crop || p.wilted || state.water < WATER_PER_POUR) {
    if (p.wilted) state.message = 'That crop wilted in the storm — click it to clear the bed.';
    else if (state.water < WATER_PER_POUR) state.message = 'Can is empty! Click the WELL to refill.';
    return false;
  }
  state.water -= WATER_PER_POUR;
  p.moisture = Math.min(100, p.moisture + MOISTURE_PER_POUR);
  p.pop = 1;
  const c = plotCenter(i);
  for (let k = 0; k < 14; k++) {
    state.particles.push({
      x: c.x + (Math.random() - 0.5) * 70, y: c.y - 70 - Math.random() * 20,
      vx: (Math.random() - 0.5) * 30, vy: 120 + Math.random() * 90,
      life: 0.55, maxLife: 0.55, color: '#3aa7ff', size: 4 + Math.random() * 3, kind: 'drop',
    });
  }
  state.message = `Watered! Moisture ${Math.round(p.moisture)}%.`;
  return true;
}

// Harvest a ready crop. Returns coins gained (0 if not ready).
export function harvest(state, i) {
  const p = state.plots[i];
  if (state.gameOver || !p.crop || !isReady(state, i)) return 0;
  const c = cropById(p.crop);
  let coins = harvestValue(c, state.day);
  const bee = state.beePlot === i;
  if (bee) coins *= 2; // the pollinator bee doubles this bed's payout
  state.coins += coins;
  state.coinsEarned += coins;
  state.harvestCount += 1;
  state.harvestInv[c.id] += 1;
  const ctr = plotCenter(i);
  burst(state, ctr.x, ctr.y - 20, '#ffc91f', 16, 'star');
  state.floats.push({ x: ctr.x, y: ctr.y - 40, text: `+${coins} coins`, life: 1.2, color: '#b8860b' });
  if (bee) state.beePlot = null;
  state.message = `Harvested ${c.name} for ${coins} coins${bee ? ' — bee pollinated 2x!' : coins === c.value * 2 ? ' — season bonus 2x!' : ''}!`;
  state.plots[i] = { crop: null, growth: 0, moisture: p.moisture, pop: 1, wilted: false };
  return coins;
}

export function refillWell(state) {
  if (state.gameOver) return;
  state.water = TANK_MAX;
  state.message = 'Well refilled — can is full again (10 water).';
}

// Advance one day: crops grow if moist, moisture drains, calendar moves,
// then the new day's weather rolls and the bee picks a ready bed to visit.
export function endDay(state) {
  if (state.gameOver) return;
  for (const p of state.plots) {
    if (p.crop && !p.wilted) {
      if (p.moisture > MOISTURE_GROW_MIN) p.growth += 1;
      p.moisture = Math.max(0, p.moisture - MOISTURE_DRAIN);
    } else {
      p.moisture = Math.max(0, p.moisture - MOISTURE_DRAIN);
    }
  }
  state.day += 1;
  if (state.day > 40) {
    state.gameOver = true;
    state.message = 'Season over!';
    return;
  }
  rollWeather(state);
  state.message = `Day ${state.day} — ${state.weather.label}: ${state.weather.effect}`;
}

// Roll today's weather, apply its effect, and send the bee to a ready bed.
export function rollWeather(state) {
  state.weather = weatherForDay(state.day);
  if (state.weather.id === 'rainy') {
    for (const p of state.plots) p.moisture = Math.min(100, p.moisture + 30);
  } else if (state.weather.id === 'stormy') {
    const growing = state.plots
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.crop && !p.wilted);
    if (growing.length > 0) {
      const pick = growing[Math.floor(Math.random() * growing.length)];
      pick.p.wilted = true;
    }
  }
  // The pollinator bee visits one random READY bed today: harvest it for 2x.
  const ready = state.plots
    .map((p, i) => i)
    .filter((i) => isReady(state, i));
  state.beePlot = ready.length > 0 ? ready[Math.floor(Math.random() * ready.length)] : null;
}

export function score(state) {
  return state.coins + state.harvestCount * 5;
}

// ---- helpers ----

export function plotCenter(i) {
  const col = i % 3;
  const row = Math.floor(i / 3);
  return {
    x: LAYOUT.fieldX + col * (LAYOUT.plotW + LAYOUT.plotGapX) + LAYOUT.plotW / 2,
    y: LAYOUT.fieldY + row * (LAYOUT.plotH + LAYOUT.plotGapY) + LAYOUT.plotH / 2,
  };
}

export function plotRect(i) {
  const col = i % 3;
  const row = Math.floor(i / 3);
  return {
    x: LAYOUT.fieldX + col * (LAYOUT.plotW + LAYOUT.plotGapX),
    y: LAYOUT.fieldY + row * (LAYOUT.plotH + LAYOUT.plotGapY),
    w: LAYOUT.plotW,
    h: LAYOUT.plotH,
  };
}

function burst(state, x, y, color, n, kind) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 90;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      life: 0.6, maxLife: 0.6, color, size: 3 + Math.random() * 4, kind,
    });
  }
}

// Advance particles / floats / pop animations by dt seconds.
export function tickFx(state, dt) {
  // demo rain: the can keeps watering its plot so droplets are always visible
  if (state.demoRain !== null && state.demoRain !== undefined && state.particles.length < 40) {
    const c = plotCenter(state.demoRain);
    for (let k = 0; k < 2; k++) {
      state.particles.push({
        x: c.x - 30 + Math.random() * 60, y: c.y - 55 - Math.random() * 10,
        vx: (Math.random() - 0.5) * 20, vy: 130 + Math.random() * 80,
        life: 0.5, maxLife: 0.5, color: '#3aa7ff', size: 4 + Math.random() * 3, kind: 'drop',
      });
    }
  }
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'drop') pt.vy += 260 * dt;
    else pt.vy += 140 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) { f.life -= dt; f.y -= 42 * dt; }
  state.floats = state.floats.filter((f) => f.life > 0);
  for (const p of state.plots) if (p.pop > 0) p.pop = Math.max(0, p.pop - dt * 3);
}

// ---- demo scenes: real renders of the game, deterministic states for screenshots ----

function setPlot(state, i, cropId, growth, moisture, wilted = false) {
  state.plots[i] = { crop: cropId, growth, moisture, pop: 0, wilted };
}

export function seedScene(state, name) {
  if (name === 'cover') {
    // Day 14, Summer, RAINY: bee on a ready sunflower, one bed wilted by
    // yesterday's storm, one bed already cleared — the twist at a glance.
    state.day = 14;
    state.weather = weatherForDay(14); // Rainy
    state.coins = 86;
    state.coinsEarned = 74;
    state.harvestCount = 9;
    state.water = 7;
    state.seeds = { radish: 4, carrot: 3, sunflower: 5, tomato: 2, pumpkin: 3 };
    state.harvestInv = { radish: 3, carrot: 2, sunflower: 2, tomato: 1, pumpkin: 1 };
    state.tool = 'can'; state.selectedSeed = null;
    setPlot(state, 0, 'radish', 0, 70);
    setPlot(state, 1, 'carrot', 1, 80);
    setPlot(state, 2, 'sunflower', 2, 65);
    setPlot(state, 3, 'tomato', 2, 90);
    setPlot(state, 4, 'pumpkin', 3, 55);
    setPlot(state, 5, 'radish', 2, 75);   // ready radish
    setPlot(state, 6, 'sunflower', 3, 85); // ready sunflower — bee visits here
    setPlot(state, 7, 'carrot', 3, 60);    // ready carrot
    setPlot(state, 8, 'tomato', 4, 95);    // ready tomato
    setPlot(state, 9, 'pumpkin', 2, 50, true); // wilted in yesterday's storm
    state.plots[10] = { crop: null, growth: 0, moisture: 45, pop: 0, wilted: false }; // bed cleared after a wilt — free to plant
    setPlot(state, 11, 'sunflower', 1, 80);
    state.beePlot = 6;
    // fixed can hovering over the ready sunflower bed (visible can cursor)
    const ready = plotCenter(6);
    state.demoCan = { x: ready.x - 90, y: ready.y - 78 };
    state.message = 'Rainy Day 14 — rain watered every bed! Bee on the sunflower: 2x!';
  } else if (name === 'plant') {
    // Day 3, Spring, Sunny: a few seeds in, one sprout, can mid-water with droplets.
    state.day = 3;
    state.weather = weatherForDay(3); // Sunny
    state.beePlot = null;
    state.coins = 26;
    state.coinsEarned = 0;
    state.harvestCount = 0;
    state.water = 8;
    state.seeds = { radish: 1, carrot: 2, sunflower: 2, tomato: 2, pumpkin: 2 };
    state.harvestInv = { radish: 0, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 };
    state.tool = 'can'; state.selectedSeed = null;
    setPlot(state, 0, 'radish', 0, 85);
    setPlot(state, 1, 'carrot', 1, 90);   // a real sprout (carrot, 1 of 3 days)
    setPlot(state, 4, 'carrot', 0, 80);
    // the can keeps watering the sprout bed: droplets stay visible
    state.demoRain = 1;
    const sprout = plotCenter(1);
    state.demoCan = { x: sprout.x - 60, y: sprout.y - 45 };
    state.message = 'Spring Day 3 — plant a seed, then water it to wake it up!';
  } else if (name === 'harvest') {
    // Day 22, Autumn, Sunny: ready pumpkins and tomatoes glowing, bee on a
    // ready pumpkin, harvests banked.
    state.day = 22;
    state.weather = weatherForDay(22); // Sunny
    state.beePlot = 0; // bee visits the ready pumpkin — harvest it for 2x
    state.coins = 148;
    state.coinsEarned = 132;
    state.harvestCount = 17;
    state.water = 6;
    state.seeds = { radish: 2, carrot: 4, sunflower: 1, tomato: 3, pumpkin: 2 };
    state.harvestInv = { radish: 5, carrot: 4, sunflower: 3, tomato: 3, pumpkin: 2 };
    state.tool = 'can'; state.selectedSeed = null;
    setPlot(state, 0, 'pumpkin', 5, 45);
    setPlot(state, 1, 'tomato', 4, 50);
    setPlot(state, 2, 'pumpkin', 5, 40);
    setPlot(state, 3, 'carrot', 2, 70);
    setPlot(state, 4, 'tomato', 4, 55);
    setPlot(state, 5, 'sunflower', 2, 60);
    setPlot(state, 6, 'pumpkin', 5, 48);
    setPlot(state, 7, 'radish', 1, 75);
    setPlot(state, 8, 'tomato', 3, 65);
    setPlot(state, 9, 'carrot', 3, 70);
    setPlot(state, 10, 'pumpkin', 4, 52);
    setPlot(state, 11, 'sunflower', 1, 80);
    state.floats.push({ x: plotCenter(0).x, y: plotCenter(0).y - 46, text: '+60 coins', life: 1.2, color: '#b8860b' });
    state.message = 'Autumn Day 2 — pumpkins pay double now! Harvest the glowing beds!';
  } else if (name === 'end') {
    // Game-over summary screen.
    state.day = 41;
    state.weather = weatherForDay(41);
    state.beePlot = null;
    state.coins = 212;
    state.coinsEarned = 196;
    state.harvestCount = 24;
    state.water = 3;
    state.seeds = { radish: 1, carrot: 2, sunflower: 0, tomato: 1, pumpkin: 1 };
    state.harvestInv = { radish: 7, carrot: 6, sunflower: 4, tomato: 4, pumpkin: 3 };
    state.gameOver = true;
    state.message = 'Season over!';
  }
}
