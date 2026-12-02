// main.js — one job: bootstrap, input and the game loop.
// Wires the canvas to garden.js (rules) and render.js (drawing).
// URL param ?scene=cover|plant|harvest|end loads a deterministic demo scene.

import { CROPS } from './data.js';
import { createState, selectSeed, selectCan, plant, water, harvest, refillWell, endDay, isReady, clearWilted, tickFx, seedScene } from './garden.js';
import { draw, regions } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let state = createState();
const mouse = { x: 0, y: 0, inside: false };

const scene = new URLSearchParams(location.search).get('scene');
if (scene) seedScene(state, scene);

function toGameCoords(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (canvas.width / r.width),
    y: (e.clientY - r.top) * (canvas.height / r.height),
  };
}

function inside(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

canvas.addEventListener('mousemove', (e) => {
  const p = toGameCoords(e);
  mouse.x = p.x; mouse.y = p.y; mouse.inside = true;
});
canvas.addEventListener('mouseleave', () => { mouse.inside = false; });

canvas.addEventListener('click', (e) => {
  const p = toGameCoords(e);
  const R = regions();

  if (state.gameOver) {
    if (inside(R.playAgainBtn, p.x, p.y)) {
      state = createState();
      const s2 = new URLSearchParams(location.search).get('scene');
      if (s2 === 'end') seedScene(state, 'end');
    }
    return;
  }

  // seed rows in the left panel
  for (const row of R.seedRows) {
    if (inside(row, p.x, p.y)) { selectSeed(state, row.crop); return; }
  }
  // watering-can tool button
  if (inside(R.canBtn, p.x, p.y)) { selectCan(state); return; }
  // well refill
  if (inside(R.wellBtn, p.x, p.y)) { refillWell(state); return; }
  // end day
  if (inside(R.endDayBtn, p.x, p.y)) { endDay(state); return; }
  // garden plots
  for (const plot of R.plots) {
    if (inside(plot, p.x, p.y)) {
      const i = plot.index;
      if (state.plots[i].wilted) { clearWilted(state, i); return; }
      if (isReady(state, i)) { harvest(state, i); return; }
      if (state.tool === 'can') { water(state, i); return; }
      if (state.selectedSeed) { plant(state, i); return; }
      state.message = 'Pick a seed on the left, or grab the watering can.';
      return;
    }
  }
});

window.addEventListener('keydown', (e) => {
  if (state.gameOver) return;
  if (e.key === '1') selectCan(state);
  else if (e.key >= '2' && e.key <= '6') {
    const crop = CROPS[Number(e.key) - 2];
    if (crop) selectSeed(state, crop.id);
  } else if (e.key === 'Enter' || e.key === ' ') {
    endDay(state);
  }
});

let last = performance.now();
let t = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;
  tickFx(state, dt);
  draw(state, ctx, mouse, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
