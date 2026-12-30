'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const Data = require(path.join(ROOT, 'board-data.js'));
const Engine = require(path.join(ROOT, 'engine.js'));

test('JS files have valid syntax', () => {
  const jsFiles = ['board-data.js', 'engine.js', 'sound.js', 'app.js', 'sw.js'];
  for (const file of jsFiles) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.doesNotThrow(() => new Function(src), `Syntax error in ${file}`);
  }
});

test('40-tile classic Blue Marble board integrity', () => {
  assert.equal(Data.BOARD_TILES.length, 40);
  const indices = Data.BOARD_TILES.map((t) => t.index);
  assert.deepEqual(indices, Array.from({ length: 40 }, (_, i) => i));

  // Verify corners
  assert.equal(Data.BOARD_TILES[0].type, 'start');
  assert.equal(Data.BOARD_TILES[10].type, 'island');
  assert.equal(Data.BOARD_TILES[20].type, 'welfare_receive');
  assert.equal(Data.BOARD_TILES[30].type, 'space');
  assert.equal(Data.BOARD_TILES[39].name, '서울');

  // Verify unique grid positions around the 11x11 perimeter
  const coordSet = new Set();
  for (const tile of Data.BOARD_TILES) {
    assert.ok(tile.row >= 1 && tile.row <= 11);
    assert.ok(tile.col >= 1 && tile.col <= 11);
    const onPerimeter = tile.row === 1 || tile.row === 11 || tile.col === 1 || tile.col === 11;
    assert.ok(onPerimeter, `Tile ${tile.index} (${tile.name}) not on perimeter`);
    const key = `${tile.row},${tile.col}`;
    assert.ok(!coordSet.has(key), `Duplicate grid position ${key}`);
    coordSet.add(key);

    if (tile.type === 'city') {
      assert.equal(tile.tolls.length, 5, `${tile.name} must have 5 toll tiers`);
      assert.ok(tile.landmarkName && tile.landmarkIcon, `${tile.name} must have landmark`);
      assert.ok(Data.COLOR_GROUPS[tile.group], `Valid color group for ${tile.name}`);
    }
  }

  // Verify Golden Keys & Characters
  assert.equal(Data.GOLDEN_KEYS.length, 20);
  assert.equal(new Set(Data.GOLDEN_KEYS.map((k) => k.id)).size, 20);
  assert.equal(Data.CHARACTERS.length, 6);
  assert.equal(Data.TOURIST_TILES.length, 6);
});

test('Game engine: buy, build, landmark, color monopoly x2, festival multiplier', () => {
  const state = Engine.createGame({ mode: 'speed20' });
  assert.equal(state.players.length, 4);
  assert.equal(state.players[0].cash, Data.STARTING_CASH);

  // Buy all 3 cities in g1 (1, 3, 4) -> color monopoly x2
  state.players[0].laps = 1; // allow hotel
  let r1 = Engine.buyOrBuild(state, 0, 1, 3); // Taipei + hotel
  assert.equal(r1.ok, true);
  assert.equal(state.ownership[1].level, 3);
  assert.equal(Engine.getTileToll(state, 1).colorMonopoly, false);
  assert.equal(Engine.getTileToll(state, 1).total, Data.BOARD_TILES[1].tolls[3]);

  // Upgrade Taipei to Landmark (level 4)
  const rLm = Engine.buyOrBuild(state, 0, 1, 4);
  assert.equal(rLm.ok, true);
  assert.equal(state.ownership[1].level, 4);
  assert.equal(Engine.getTakeoverCost(state, 1), null, 'Landmarks cannot be taken over');

  // Complete group g1
  assert.equal(Engine.buyOrBuild(state, 0, 3, 0).ok, true);
  assert.equal(Engine.buyOrBuild(state, 0, 4, 0).ok, true);
  const tollMon = Engine.getTileToll(state, 1);
  assert.equal(tollMon.colorMonopoly, true);
  assert.equal(tollMon.total, Data.BOARD_TILES[1].tolls[4] * 2);

  // Host festival -> x2 on top of color monopoly x2 = x4 total!
  Engine.hostFestival(state, 0, 1);
  const tollFest = Engine.getTileToll(state, 1);
  assert.equal(tollFest.festivalMult, 2);
  assert.equal(tollFest.total, Data.BOARD_TILES[1].tolls[4] * 4);
});

test('Game engine: takeover & immediate landmark + special monopoly wins', () => {
  const state = Engine.createGame({ mode: 'endless' });
  state.players[0].cash = 1000;
  state.players[1].cash = 1000;

  // Player 0 buys Beijing (3) with villa
  assert.equal(Engine.buyOrBuild(state, 0, 3, 1).ok, true);
  const cost = Engine.getTakeoverCost(state, 3);
  assert.ok(cost > 0);

  // Player 1 takes over Beijing + builds Landmark
  const res = Engine.takeoverTile(state, 1, 3, true);
  assert.equal(res.ok, true);
  assert.equal(state.ownership[3].ownerId, 1);
  assert.equal(state.ownership[3].level, 4);

  // Tourist Monopoly (4 of 6) triggers instant win
  const tourists = Data.TOURIST_TILES.slice(0, 4);
  let lastWin = null;
  for (const idx of tourists) {
    const b = Engine.buyOrBuild(state, 0, idx, 0);
    assert.equal(b.ok, true);
    if (b.win) lastWin = b.win;
  }
  assert.ok(lastWin);
  assert.equal(lastWin.reason, 'tourist_monopoly');
  assert.equal(state.phase, 'gameover');
});

test('Game engine: Odd/Even dice, selling tiles, bankruptcy, and 20-turn limit', () => {
  const state = Engine.createGame({ mode: 'speed20', maxTurns: 2 });
  const rOdd = Engine.rollDice(state, { oddEvenChoice: 'odd' });
  assert.equal(rOdd.sum % 2, 1);
  assert.equal(state.players[0].oddEvenItems, 1);

  const rEven = Engine.rollDice(state, { oddEvenChoice: 'even' });
  assert.equal(rEven.sum % 2, 0);
  assert.equal(state.players[0].oddEvenItems, 0);

  // Buy & sell tile
  Engine.buyOrBuild(state, 0, 6, 1);
  const beforeCash = state.players[0].cash;
  const sellRes = Engine.sellTile(state, 0, 6);
  assert.equal(sellRes.ok, true);
  assert.equal(state.players[0].cash, beforeCash + sellRes.refund);
  assert.equal(state.ownership[6].ownerId, null);

  // Advance through 2 full rounds -> turn_limit gameover
  let ended = false;
  for (let i = 0; i < 12; i++) {
    const adv = Engine.advanceTurn(state);
    if (adv.gameover) {
      ended = true;
      assert.equal(adv.winner.reason, 'turn_limit');
      break;
    }
  }
  assert.equal(ended, true);
});

test('PWA manifest, SW assets, HTML single manifest, and touch/TTS guards', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'ko');

  // Separate any and maskable icons (never combined "any maskable")
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    assert.notEqual(icon.purpose, 'any maskable');
    const iconPath = path.join(ROOT, icon.src.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(iconPath), `Missing icon file: ${icon.src}`);
    assert.ok(fs.statSync(iconPath).size > 500, `Icon too small: ${icon.src}`);
  }

  // Single static manifest link in index.html, no data: URI manifest
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const manifestLinks = html.match(/<link[^>]+rel=["']manifest["'][^>]*>/gi) || [];
  assert.equal(manifestLinks.length, 1, 'Expected exactly 1 manifest link');
  assert.ok(!/data:application\/manifest\+json/i.test(html), 'Must not use data: manifest');

  // Service worker core assets exist on disk
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const match = sw.match(/CORE_ASSETS\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(match, 'CORE_ASSETS array found in sw.js');
  const assets = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const asset of assets) {
    if (asset === './') continue;
    const p = path.join(ROOT, asset.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(p), `Missing SW asset: ${asset}`);
  }

  // Touch guards in CSS & JS
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  assert.ok(css.includes('-webkit-touch-callout: none'));
  assert.ok(css.includes('user-select: none'));
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(appJs.includes("addEventListener('contextmenu'"));
  assert.ok(appJs.includes("addEventListener('dragstart'"));

  // TTS Chromium race guard in sound.js
  const soundJs = fs.readFileSync(path.join(ROOT, 'sound.js'), 'utf8');
  assert.ok(soundJs.includes('setTimeout(doSpeak, 65)'));
  assert.ok(soundJs.includes('referrerPolicy'));
});
