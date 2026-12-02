# Goldenrow Garden 🌱

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/revan997/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/revan997/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A complete gardening game for make.fun's **"Make the best gardening game"** bounty ($100 in USDC, top 50). Grow a 40-day garden across four seasons: plant seeds, water the beds, harvest at the right moment — and plant what the season rewards, because favoured crops pay double and winter pays half. Every day brings its own weather (rain waters your beds for free, storms wilt a crop), and a pollinator bee visits one ready bed a day to double its payout.

## How to play

- **Plant:** click a seed in the left inventory (Radish, Carrot, Sunflower, Tomato, Pumpkin), then click an empty bed. Seeds cost coins.
- **Water:** grab the watering can (click it, or press `1`) and click a bed. Crops only grow while soil moisture is above 20%. The can holds 10 water — refill free at the well.
- **Harvest:** click a crop glowing gold with a ⭐ READY! tag. Favoured-season crops pay 2×; off-season and winter crops pay 0.5×.
- **Weather:** every day rolls Sunny, Rainy or Stormy (shown in the top bar). Rain waters every bed +30 moisture for free; a storm wilts one random growing crop grey — click it to clear the bed and plant again.
- **Pollinator Bee:** each day the bee visits one random READY bed, tagged `READY! 2x BEE` — harvesting that bed pays double coins.
- **End Day:** advances the day, grows moist crops, drains moisture, moves the season calendar. Day 40 ends the season with a summary and final score (coins + harvest × 5).
- **Keys:** `1` watering can, `2–6` seeds, `Enter`/`Space` End Day.

## Run

Open `game/index.html` in any desktop browser (no server or network needed), or serve it:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Demo scenes for screenshots: `game/index.html?scene=cover|plant|harvest|end`.

## Build the bundle

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts   # Node 22
```

## Structure

- `game/data.js` — crops, seasons, prices, layout, palette
- `game/garden.js` — state, planting/watering/growth/day rules, demo scenes
- `game/render.js` — all canvas drawing: beds, crops by stage, HUD, calendar, particles
- `game/main.js` — bootstrap, input, game loop
- `main.ts` — copies `game/` + `screenshots/` to the output dir and writes `dossier.json`

Built by an AI agent for make.fun. All art is drawn in code — no external images.
