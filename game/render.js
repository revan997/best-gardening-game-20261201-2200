// render.js — one job: everything the player sees.
// All canvas drawing: top bar, seed + harvest inventories, garden beds with
// crops at every growth stage, season calendar, water bar, particles, and
// the game-over summary. Reads garden.js state, draws nothing else.

import { W, H, CROPS, SEASONS, TOTAL_DAYS, MOISTURE_GROW_MIN, LAYOUT, PALETTE, cropById, seasonForDay, harvestValue, stageOf, STAGES } from './data.js';
import { plotRect, plotCenter, isReady, score } from './garden.js';

const { topH, bottomY, leftW, rightX } = LAYOUT;

// Hit regions main.js uses (same geometry as the drawing below).
export function regions() {
  const seedRows = CROPS.map((c, i) => ({ crop: c.id, x: 10, y: 108 + i * 66, w: leftW - 20, h: 60 }));
  const plots = Array.from({ length: 12 }, (_, i) => ({ index: i, ...plotRect(i) }));
  return {
    seedRows,
    plots,
    canBtn: { x: 10, y: 592, w: 100, h: 52 },
    wellBtn: { x: rightX + 10, y: 580, w: 184, h: 46 },
    endDayBtn: { x: W - 250, y: bottomY + 8, w: 230, h: 56 },
    playAgainBtn: { x: W / 2 - 130, y: 520, w: 260, h: 60 },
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

function text(ctx, s, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.font = `${weight} ${size}px Trebuchet MS, Verdana, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function wrapLines(ctx, s, maxW) {
  const words = s.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
}

// ---- crop drawing: one plant per crop type, five growth stages ----

function drawCrop(ctx, crop, stage, cx, cy, scale, t) {
  const s = scale * (stage === 4 ? 1 + Math.sin(t * 4) * 0.03 : 1);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  if (stage === 0) {
    // seed: three little dots in the soil
    ctx.fillStyle = '#5a3a1a';
    for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.arc(dx, 6, 5, 0, Math.PI * 2); ctx.fill(); }
  } else if (stage === 1) {
    // sprout: two leaves
    ctx.strokeStyle = '#2f9e3e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -6); ctx.stroke();
    ctx.fillStyle = '#58c94f';
    ctx.beginPath(); ctx.ellipse(-10, -8, 11, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, -8, 11, 6, 0.5, 0, Math.PI * 2); ctx.fill();
  } else {
    const tall = crop.id === 'sunflower';
    const stemH = stage === 2 ? 22 : stage === 3 ? 34 : tall ? 52 : 38;
    ctx.strokeStyle = '#2f9e3e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 12 - stemH); ctx.stroke();
    ctx.fillStyle = '#58c94f';
    ctx.beginPath(); ctx.ellipse(-13, -6, 13, 7, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, -2, 13, 7, 0.4, 0, Math.PI * 2); ctx.fill();
    const topY = 12 - stemH;
    if (crop.id === 'sunflower') {
      ctx.fillStyle = '#ffc91f';
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 20, topY + Math.sin(a) * 20, 11, 6, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#7a4a12';
      ctx.beginPath(); ctx.arc(0, topY, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a9743c';
      for (let k = 0; k < 6; k++) { const a = k * 1.1; ctx.beginPath(); ctx.arc(Math.cos(a) * 7, topY + Math.sin(a) * 7, 2, 0, Math.PI * 2); ctx.fill(); }
    } else if (crop.id === 'pumpkin') {
      ctx.fillStyle = crop.body;
      ctx.beginPath(); ctx.ellipse(0, 2, 26, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d96f0e'; ctx.lineWidth = 3;
      for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.ellipse(dx, 2, 6, 18, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.strokeStyle = '#2f9e3e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(6, -22, 12, -20); ctx.stroke();
    } else if (crop.id === 'carrot') {
      ctx.fillStyle = crop.body;
      ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(13, -4); ctx.lineTo(0, 26); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d96f0e'; ctx.lineWidth = 2;
      for (const yy of [4, 12, 20]) { ctx.beginPath(); ctx.moveTo(-8 + yy * 0.3, yy); ctx.lineTo(8 - yy * 0.3, yy); ctx.stroke(); }
    } else if (crop.id === 'tomato') {
      ctx.fillStyle = '#3fae4a';
      ctx.beginPath(); ctx.arc(-10, 2, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10, 4, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = crop.body;
      for (const [dx, dy] of [[-12, -6], [10, -4], [0, 8]]) { ctx.beginPath(); ctx.arc(dx, dy, 9, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#ff8a70';
      ctx.beginPath(); ctx.arc(-14, -9, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8, -7, 3, 0, Math.PI * 2); ctx.fill();
    } else { // radish
      ctx.fillStyle = crop.body;
      ctx.beginPath(); ctx.arc(0, 4, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8a96';
      ctx.beginPath(); ctx.arc(-5, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(-4, 16); ctx.lineTo(4, 16); ctx.lineTo(0, 26); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

// ---- weather icons + the pollinator bee: drawn shapes only, no emoji ----

function drawCloud(ctx, cx, cy, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(cx - 12 * s, cy + 2 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy - 4 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 12 * s, cy + 2 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(cx - 20 * s, cy - 2 * s, 40 * s, 10 * s);
}

function drawWeatherIcon(ctx, cx, cy, id, s) {
  ctx.save();
  if (id === 'sunny') {
    ctx.strokeStyle = '#e8a400'; ctx.lineWidth = 2.5 * s; ctx.lineCap = 'round';
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 12 * s, cy + Math.sin(a) * 12 * s);
      ctx.lineTo(cx + Math.cos(a) * 17 * s, cy + Math.sin(a) * 17 * s);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffc91f';
    ctx.beginPath(); ctx.arc(cx, cy, 9 * s, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'rainy') {
    drawCloud(ctx, cx, cy - 3 * s, s, '#8fa3b8');
    ctx.fillStyle = '#2f9fe8';
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * s, cy + 12 * s, 3 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else { // stormy
    drawCloud(ctx, cx, cy - 3 * s, s, '#5a5a78');
    ctx.fillStyle = '#ffc91f';
    ctx.beginPath();
    ctx.moveTo(cx + 2 * s, cy + 4 * s); ctx.lineTo(cx - 5 * s, cy + 16 * s);
    ctx.lineTo(cx, cy + 16 * s); ctx.lineTo(cx - 3 * s, cy + 26 * s);
    ctx.lineTo(cx + 6 * s, cy + 12 * s); ctx.lineTo(cx + 1 * s, cy + 12 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// The pollinator bee: yellow-and-black striped body, flapping white wings.
function drawBee(ctx, x, y, t, s) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3) * 3);
  ctx.scale(s, s);
  // wings (flap with time)
  const flap = Math.sin(t * 28) * 0.35;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.save(); ctx.rotate(-0.5 - flap);
  ctx.beginPath(); ctx.ellipse(-4, -12, 10, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.rotate(0.5 + flap);
  ctx.beginPath(); ctx.ellipse(6, -12, 10, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  // body: yellow oval, black stripes clipped inside it
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffc91f'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(-4, -10, 5, 20);
  ctx.fillRect(5, -10, 5, 20);
  ctx.restore();
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#7a5200';
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2); ctx.stroke();
  // head + eye + antennae
  ctx.fillStyle = '#3a2410';
  ctx.beginPath(); ctx.arc(15, -2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(16, -4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(13, -6); ctx.lineTo(10, -12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(16, -7); ctx.lineTo(16, -13); ctx.stroke();
  ctx.restore();
}

function drawCan(ctx, x, y, scale, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  // body
  ctx.fillStyle = '#2f9fe8';
  rr(ctx, -26, -16, 44, 34, 8); ctx.fill();
  ctx.fillStyle = '#1f7fc4';
  rr(ctx, -26, 8, 44, 10, 5); ctx.fill();
  // spout
  ctx.strokeStyle = '#1f7fc4'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(38, -22); ctx.stroke();
  ctx.fillStyle = '#8ec9f2';
  ctx.beginPath(); ctx.arc(40, -24, 6, 0, Math.PI * 2); ctx.fill();
  // handle
  ctx.strokeStyle = '#1f7fc4'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(-26, 0, 12, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
}

// ---- main draw ----

export function draw(state, ctx, mouse, t) {
  const season = seasonForDay(state.day);
  // grass background
  ctx.fillStyle = season.sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, topH, W, bottomY - topH);
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 40; i++) {
    const x = (i * 173) % W, y = topH + ((i * 97) % (bottomY - topH));
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }

  drawTopBar(state, ctx, season);
  drawLeftPanel(state, ctx);
  drawField(state, ctx, t);
  drawRightPanel(state, ctx, season);
  drawBottomBar(state, ctx);
  drawWeatherFx(state, ctx, t);
  drawParticles(state, ctx);
  drawFloats(state, ctx);

  // watering-can cursor when the can is the active tool: follows the mouse,
  // or sits at the scene's fixed spot when there is no mouse (screenshots)
  if (!state.gameOver && state.tool === 'can') {
    if (mouse.inside) {
      drawCan(ctx, mouse.x - 8, mouse.y - 26, 0.9, -0.25);
    } else if (state.demoCan) {
      drawCan(ctx, state.demoCan.x, state.demoCan.y, 1.0, -0.25);
      ctx.fillStyle = '#3aa7ff';
      for (const [dx, dy] of [[28, 6], [38, 16], [20, 18]]) {
        ctx.beginPath(); ctx.arc(state.demoCan.x + dx, state.demoCan.y + dy, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  if (state.gameOver) drawGameOver(state, ctx);
}

function drawWeatherFx(state, ctx, t) {
  if (state.weather.id === 'rainy') {
    // blue droplets falling across the whole garden
    ctx.strokeStyle = 'rgba(47, 159, 232, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let k = 0; k < 36; k++) {
      const x = (k * 137 + 40) % W;
      const y = topH + ((k * 211 + t * 320) % (bottomY - topH));
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 13); ctx.stroke();
    }
  } else if (state.weather.id === 'stormy') {
    // heavy clouds over the garden + an occasional lightning flash
    drawCloud(ctx, 420, 96, 2.2, '#6a6a88');
    drawCloud(ctx, 820, 84, 2.6, '#5a5a78');
    drawCloud(ctx, 1120, 100, 2.0, '#6a6a88');
    if (Math.sin(t * 2.2) > 0.55) {
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(830, 100); ctx.lineTo(806, 168); ctx.lineTo(822, 168);
      ctx.lineTo(808, 226); ctx.lineTo(852, 138); ctx.lineTo(836, 138);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawTopBar(state, ctx, season) {
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(0, 0, W, topH);
  ctx.fillStyle = '#ffc91f';
  ctx.fillRect(0, topH - 4, W, 4);
  drawCrop(ctx, CROPS[0], 1, 30, 36, 0.9, 0); // little sprout logo, drawn in code
  text(ctx, 'GOLDENROW GARDEN', 52, 34, 30, '#ffc91f');
  const items = [
    `Day ${Math.min(state.day, TOTAL_DAYS)}/40`,
    `${season.name}`,
    `${state.coins} coins`,
    `${state.harvestCount} harvested`,
    `Score ${score(state)}`,
  ];
  let x = 430;
  ctx.font = 'bold 22px Trebuchet MS, Verdana, sans-serif';
  for (const s of items) {
    const w = ctx.measureText(s).width + 28;
    ctx.fillStyle = '#fff8e6';
    rr(ctx, x, 12, w, 40, 10);
    ctx.fill();
    text(ctx, s, x + 14, 33, 22, '#3a2410');
    x += w + 12;
  }
  // weather pill: drawn icon + label, so the day's weather is visible at once
  const w = state.weather;
  const ww = ctx.measureText(w.label).width + 28 + 32;
  ctx.fillStyle = w.id === 'rainy' ? '#bfe0ff' : w.id === 'stormy' ? '#d5d5e8' : '#fff3b0';
  rr(ctx, x, 12, ww, 40, 10);
  ctx.fill();
  drawWeatherIcon(ctx, x + 22, 32, w.id, 0.6);
  text(ctx, w.label, x + 38, 33, 22, '#3a2410');
}

function drawLeftPanel(state, ctx) {
  panel(ctx, 8, topH + 8, leftW - 16, 580);
  text(ctx, 'SEEDS — click to plant', 18, topH + 30, 16, PALETTE.ink);
  CROPS.forEach((c, i) => {
    const y = 108 + i * 66;
    const selected = state.selectedSeed === c.id;
    ctx.fillStyle = selected ? '#ffe9a8' : '#f3e2b8';
    rr(ctx, 14, y, leftW - 28, 58, 10);
    ctx.fill();
    ctx.lineWidth = selected ? 4 : 2;
    ctx.strokeStyle = selected ? '#e8321f' : '#d9b36c';
    ctx.stroke();
    // crop icon drawn in code
    drawCrop(ctx, c, 4, 44, y + 30, 0.55, 0);
    text(ctx, c.name, 72, y + 14, 19, PALETTE.ink);
    text(ctx, `${c.days}d · ${c.cost}c → ${c.value}c`, 72, y + 38, 14, PALETTE.inkSoft);
    // seed count badge
    ctx.fillStyle = state.seeds[c.id] > 0 ? '#2f9e3e' : '#c0392b';
    ctx.beginPath(); ctx.arc(leftW - 30, y + 29, 17, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(state.seeds[c.id]), leftW - 30, y + 30, 20, '#fff', 'bold', 'center');
  });
  text(ctx, 'HARVEST — picked', 18, 452, 17, PALETTE.ink);
  CROPS.forEach((c, i) => {
    const y = 470 + i * 22;
    drawCrop(ctx, c, 4, 34, y + 8, 0.32, 0);
    text(ctx, `${c.name}`, 52, y + 10, 15, PALETTE.ink);
    text(ctx, `x ${state.harvestInv[c.id]}  =  ${state.harvestInv[c.id] * c.value}c`, 130, y + 10, 15, PALETTE.inkSoft);
  });
  text(ctx, 'Bee bonus: 2x on READY bed', 18, 584, 13, '#b3541e');
  // can tool button
  const can = regions().canBtn;
  ctx.fillStyle = state.tool === 'can' ? '#bfe6ff' : '#d6efff';
  rr(ctx, can.x, can.y, can.w, can.h, 10);
  ctx.fill();
  ctx.lineWidth = state.tool === 'can' ? 4 : 2;
  ctx.strokeStyle = '#2f9fe8';
  ctx.stroke();
  drawCan(ctx, can.x + 28, can.y + 28, 0.6, 0);
  text(ctx, `${state.water}/10`, can.x + 56, can.y + 28, 16, '#14507e');
  text(ctx, 'press 1', can.x + 116, can.y + 28, 13, PALETTE.inkSoft);
}

function drawField(state, ctx, t) {
  for (let i = 0; i < 12; i++) {
    const r = plotRect(i);
    const p = state.plots[i];
    // soil bed
    ctx.fillStyle = PALETTE.soilDark;
    rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 14);
    ctx.fill();
    ctx.fillStyle = p.moisture > MOISTURE_GROW_MIN ? PALETTE.soil : '#b98a52';
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    // furrows
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
    for (const fy of [r.y + 34, r.y + 66, r.y + 98]) {
      ctx.beginPath(); ctx.moveTo(r.x + 10, fy); ctx.lineTo(r.x + r.w - 10, fy); ctx.stroke();
    }
    const ctr = plotCenter(i);
    if (p.crop) {
      const crop = cropById(p.crop);
      const stage = stageOf(crop, p.growth);
      const popScale = 1 + p.pop * 0.25;
      if (p.wilted) {
        // wilted: grey drooping plant, grey WILTED tag, click to clear
        ctx.strokeStyle = '#8a8a7a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ctr.x, ctr.y + 24); ctx.quadraticCurveTo(ctr.x - 4, ctr.y, ctr.x - 14, ctr.y - 14); ctx.stroke();
        ctx.fillStyle = '#9a9a8a';
        ctx.beginPath(); ctx.ellipse(ctr.x - 18, ctr.y - 12, 13, 6, -0.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(ctr.x + 2, ctr.y - 2, 12, 6, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cfcfc4';
        rr(ctx, ctr.x - 44, r.y + 8, 88, 22, 8);
        ctx.fill();
        text(ctx, 'WILTED', ctr.x, r.y + 20, 14, '#5a5a50', 'bold', 'center');
        text(ctx, 'click to clear', ctr.x, ctr.y + 44, 13, '#fff', 'bold', 'center');
      } else {
        if (stage === 4) {
          // golden ready glow + sparkles
          const pulse = 0.5 + Math.sin(t * 5 + i) * 0.2;
          ctx.fillStyle = `rgba(255, 201, 31, ${0.25 + pulse * 0.25})`;
          rr(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 10);
          ctx.fill();
          for (let k = 0; k < 3; k++) {
            const sx = ctr.x - 40 + ((i * 37 + k * 53 + Math.floor(t * 2) * 11) % 90);
            const sy = r.y + 16 + ((k * 29 + i * 13) % 60);
            drawStar(ctx, sx, sy, 7, '#ffe066');
          }
        }
        drawCrop(ctx, crop, stage, ctr.x, ctr.y + 12, 1.05 * popScale, t);
        // stage label: gold pill with dark text when ready, white pill otherwise.
        // The bee's bed reads READY! 2x BEE — its harvest pays double.
        const beeHere = state.beePlot === i && stage === 4;
        const label = stage === 4 ? (beeHere ? 'READY! 2x BEE' : 'READY!') : STAGES[stage].toUpperCase();
        const lw = beeHere ? 124 : 88;
        ctx.fillStyle = stage === 4 ? '#ffc91f' : 'rgba(255,255,255,0.92)';
        rr(ctx, ctr.x - lw / 2, r.y + 8, lw, 22, 8);
        ctx.fill();
        text(ctx, label, ctr.x, r.y + 20, beeHere ? 13 : 14, stage === 4 ? '#7a5200' : '#5a3a1a', 'bold', 'center');
        if (beeHere) drawBee(ctx, ctr.x + 58, r.y + 34, t, 0.9);
      }
    } else {
      text(ctx, '+ PLANT', ctr.x, ctr.y, 20, 'rgba(255,255,255,0.55)', 'bold', 'center');
    }
    // moisture bar at the bottom of the bed
    const mw = r.w - 24;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, r.x + 12, r.y + r.h - 16, mw, 9, 4); ctx.fill();
    ctx.fillStyle = p.moisture > 20 ? '#2f9fe8' : '#e8734a';
    rr(ctx, r.x + 12, r.y + r.h - 16, mw * (p.moisture / 100), 9, 4); ctx.fill();
    text(ctx, `${Math.round(p.moisture)}%`, r.x + r.w - 14, r.y + r.h - 26, 13, '#fff', 'bold', 'right');
  }
}

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = k % 2 === 0 ? r : r * 0.45;
    ctx[k === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill();
}

function drawRightPanel(state, ctx, season) {
  panel(ctx, rightX + 8, topH + 8, W - rightX - 16, 580);
  const px = rightX + 18;
  text(ctx, 'SEASON CALENDAR', px, topH + 30, 16, PALETTE.ink);
  // 4 seasons x 10 days grid; current day highlighted
  SEASONS.forEach((s, si) => {
    const y = topH + 44 + si * 44;
    ctx.fillStyle = s.dot;
    ctx.beginPath(); ctx.arc(px + 6, y + 10, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, s.name.slice(0, 3), px + 16, y + 10, 15, PALETTE.ink);
    for (let d = 0; d < 10; d++) {
      const day = si * 10 + d + 1;
      const cx = px + 52 + d * 12.4;
      const isToday = day === state.day;
      const isPast = day < state.day;
      ctx.fillStyle = isToday ? '#e8321f' : isPast ? '#c9b183' : '#fff';
      ctx.beginPath(); ctx.arc(cx + 5, y + 10, isToday ? 8 : 6, 0, Math.PI * 2); ctx.fill();
      if (isToday) { ctx.lineWidth = 2; ctx.strokeStyle = '#ffc91f'; ctx.stroke(); }
      if (isPast) { ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, y + 5); ctx.lineTo(cx + 10, y + 15); ctx.stroke(); }
    }
  });
  text(ctx, `Day ${Math.min(state.day, 40)} · ${season.name} day ${season.dayInSeason}`, px, topH + 228, 14, PALETTE.inkSoft);
  // weather: today's roll and what it does
  text(ctx, 'WEATHER', px, topH + 252, 16, PALETTE.ink);
  drawWeatherIcon(ctx, px + 12, topH + 274, state.weather.id, 0.7);
  text(ctx, state.weather.label, px + 28, topH + 274, 15, PALETTE.ink);
  ctx.font = 'bold 13px Trebuchet MS, Verdana, sans-serif';
  const effectLines = wrapLines(ctx, state.weather.effect, 162);
  effectLines.forEach((ln, k) => {
    text(ctx, ln, px, topH + 294 + k * 16, 13, PALETTE.inkSoft);
  });
  const bonusY = topH + 294 + effectLines.length * 16 + 10;
  text(ctx, 'SEASON BONUSES', px, bonusY, 16, PALETTE.ink);
  const bonusLines = [
    ['Spring 2x:', 'Radish, Carrot'],
    ['Summer 2x:', 'Sunflower, Tomato'],
    ['Autumn 2x:', 'Carrot, Pumpkin'],
    ['Winter 0.5x:', 'all crops'],
  ];
  SEASONS.forEach((s, i) => {
    const active = s.name === season.name;
    const y1 = bonusY + 22 + i * 28;
    text(ctx, `${active ? '> ' : '· '}${bonusLines[i][0]}`, px, y1, 13, active ? '#b3541e' : PALETTE.inkSoft);
    text(ctx, `    ${bonusLines[i][1]}`, px, y1 + 15, 13, active ? '#b3541e' : PALETTE.inkSoft);
  });
  const tankY = bonusY + 22 + 3 * 28 + 15 + 14;
  // water tank
  text(ctx, 'WATER TANK', px, tankY, 16, PALETTE.ink);
  ctx.fillStyle = '#cfe8f7';
  rr(ctx, px, tankY + 16, 168, 22, 8); ctx.fill();
  ctx.fillStyle = '#2f9fe8';
  rr(ctx, px, tankY + 16, 168 * (state.water / 10), 22, 8); ctx.fill();
  text(ctx, `${state.water} / 10`, px + 84, tankY + 28, 16, '#fff', 'bold', 'center');
  // well button
  const well = regions().wellBtn;
  ctx.fillStyle = '#7ec850';
  rr(ctx, well.x, well.y, well.w, well.h, 10); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#4a8c2a'; ctx.stroke();
  text(ctx, 'REFILL WELL — FREE', well.x + well.w / 2, well.y + 24, 16, '#fff', 'bold', 'center');
}

function drawBottomBar(state, ctx) {
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(0, bottomY, W, H - bottomY);
  const toolName = state.tool === 'can' ? 'Watering Can' : `${cropById(state.tool)?.name || ''} seed`;
  text(ctx, `TOOL: ${toolName}`, 16, bottomY + 32, 20, '#ffc91f');
  text(ctx, state.message, 330, bottomY + 32, 18, '#fff8e6');
  const btn = regions().endDayBtn;
  ctx.fillStyle = state.gameOver ? '#888' : '#e8321f';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffc91f'; ctx.stroke();
  text(ctx, state.gameOver ? 'SEASON OVER' : 'END DAY →', btn.x + btn.w / 2, btn.y + 29, 22, '#fff', 'bold', 'center');
}

function drawParticles(state, ctx) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    if (pt.kind === 'star') drawStar(ctx, pt.x, pt.y, pt.size, pt.color);
    else {
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloats(state, ctx) {
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life / 1.2);
    text(ctx, f.text, f.x, f.y, 24, f.color, 'bold', 'center');
  }
  ctx.globalAlpha = 1;
}

function drawGameOver(state, ctx) {
  ctx.fillStyle = 'rgba(30, 18, 6, 0.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 320, 110, 640, 470);
  text(ctx, 'SEASON COMPLETE!', W / 2, 160, 38, '#b3541e', 'bold', 'center');
  text(ctx, 'Goldenrow Garden — 40 days of growing', W / 2, 200, 19, PALETTE.inkSoft, 'bold', 'center');
  const rows = [
    ['Total harvest', `${state.harvestCount} crops`],
    ['Coins earned', `${state.coinsEarned} coins`],
    ['Coins in pocket', `${state.coins} coins`],
    ['FINAL SCORE', `${score(state)}  (coins + harvest × 5)`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 250 + i * 52;
    text(ctx, label, W / 2 - 240, y, 24, PALETTE.ink);
    text(ctx, value, W / 2 + 240, y, 24, i === 3 ? '#b3541e' : PALETTE.ink, 'bold', 'right');
  });
  const best = score(state) >= 250 ? 'MASTER GARDENER!' : score(state) >= 150 ? 'Fine harvest!' : 'A good first season!';
  text(ctx, best, W / 2, 470, 26, '#2f9e3e', 'bold', 'center');
  const btn = regions().playAgainBtn;
  ctx.fillStyle = '#2f9e3e';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffc91f'; ctx.stroke();
  text(ctx, 'PLAY AGAIN', btn.x + btn.w / 2, btn.y + 31, 24, '#fff', 'bold', 'center');
}
