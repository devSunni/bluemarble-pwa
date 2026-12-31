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

test('40-tile authentic classic Blue Marble board, country codes, & 24 golden keys integrity', () => {
  assert.equal(Data.BOARD_TILES.length, 40);
  assert.deepEqual(Data.BOARD_TILES.map((t) => t.index), Array.from({ length: 40 }, (_, i) => i));

  assert.equal(Data.BOARD_TILES[0].type, 'start');
  assert.equal(Data.BOARD_TILES[10].type, 'island');
  assert.equal(Data.BOARD_TILES[20].type, 'welfare_receive');
  assert.equal(Data.BOARD_TILES[30].type, 'space');
  assert.equal(Data.BOARD_TILES[38].type, 'welfare_pay');
  assert.equal(Data.BOARD_TILES[39].name, '서울');
  assert.equal(Data.BOARD_TILES[39].price, 100);
  assert.equal(Data.BOARD_TILES[39].toll, 200);

  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const coordSet = new Set();
  for (const tile of Data.BOARD_TILES) {
    assert.ok(tile.row >= 1 && tile.row <= 11 && tile.col >= 1 && tile.col <= 11);
    const key = `${tile.row},${tile.col}`;
    assert.ok(!coordSet.has(key), `Duplicate grid position ${key}`);
    coordSet.add(key);

    if (tile.type === 'city') {
      assert.equal(tile.tolls.length, 4, `${tile.name} must have 4 classic toll tiers`);
      assert.ok(Data.COLOR_GROUPS[tile.group], `Valid color group for ${tile.name}`);
      assert.ok(tile.countryCode && appSrc.includes(`${tile.countryCode}:`), `Missing SVG flag for ${tile.countryCode}`);
    }
  }

  assert.equal(Data.GOLDEN_KEYS.length, 24);
  assert.equal(new Set(Data.GOLDEN_KEYS.map((k) => k.id)).size, 24);
  assert.ok(Data.GOLDEN_KEYS.some((k) => k.kind === 'half_sale'));
  assert.ok(Data.GOLDEN_KEYS.some((k) => k.kind === 'building_tax'));
  assert.equal(Data.CHARACTERS.length, 6);
});

test('Classic engine: buy land, build villa/building/hotel, and exact tolls', () => {
  const state = Engine.createGame({ mode: 'classic' });
  assert.equal(state.players.length, 4);
  assert.equal(state.players[0].cash, Data.STARTING_CASH);

  // Unowned / non-buyable tiles must have 0 sell value
  assert.equal(Engine.getTileSellValue(state, 0), 0);
  assert.equal(Engine.getTileSellValue(state, 1), 0);

  assert.equal(Engine.getMaxBuildableLevel(state, 0, 1), 2);
  const r1 = Engine.buyOrBuild(state, 0, 1, 2);
  assert.equal(r1.ok, true);
  assert.equal(state.ownership[1].level, 2);
  assert.equal(Engine.getTileToll(state, 1), Data.BOARD_TILES[1].tolls[2]);

  assert.equal(Engine.getMaxBuildableLevel(state, 0, 1), 3);
  const rHotel = Engine.buyOrBuild(state, 0, 1, 3);
  assert.equal(rHotel.ok, true);
  assert.equal(state.ownership[1].level, 3);
  assert.equal(Engine.getTileToll(state, 1), Data.BOARD_TILES[1].tolls[3]);

  // AI must return null on already-owned special_asset
  assert.equal(Engine.buyOrBuild(state, 0, 5, 0).ok, true);
  assert.equal(Engine.chooseAiBuildLevel(state, 0, 5), null);
  assert.equal(Engine.chooseAiBuildLevel(state, 1, 5), null);
});

test('Classic engine: exact split-sale invariant across all 23 cities, half_sale key, and cumulative building tax', () => {
  // Split-sale invariant: buildingsOnly + remainingLand === fullSellValue (no 1만 rounding loss!)
  for (const tile of Data.BOARD_TILES) {
    if (tile.type !== 'city') continue;
    for (let lvl = 1; lvl <= 3; lvl++) {
      const s = Engine.createGame({ mode: 'classic' });
      s.players[0].cash = 1000;
      s.players[0].laps = 1;
      assert.equal(Engine.buyOrBuild(s, 0, tile.index, lvl).ok, true);
      const fullVal = Engine.getTileSellValue(s, tile.index);
      const bVal = Engine.getBuildingsOnlySellValue(s, tile.index);
      const rB = Engine.sellBuildingsOnly(s, 0, tile.index);
      assert.equal(rB.ok, true);
      assert.equal(rB.refund, bVal);
      const rL = Engine.sellTile(s, 0, tile.index);
      assert.equal(rL.ok, true);
      assert.equal(rB.refund + rL.refund, fullVal, `Split-sale mismatch on ${tile.name} lv${lvl}`);
    }
  }

  const state = Engine.createGame({ mode: 'classic' });
  state.players[0].cash = 600;
  state.players[0].laps = 1;
  assert.equal(Engine.buyOrBuild(state, 0, 33, 3).ok, true); // Paris with villa+building+hotel
  assert.equal(Engine.buyOrBuild(state, 0, 1, 1).ok, true);  // Taipei with villa

  // Cumulative building tax: 2 villas (6) + 1 building (10) + 1 hotel (15) = 31
  const tax = Engine.calculateBuildingTax(state, 0, { villaFee: 3, buildingFee: 10, hotelFee: 15 });
  assert.equal(tax.villas, 2);
  assert.equal(tax.buildings, 1);
  assert.equal(tax.hotels, 1);
  assert.equal(tax.total, 31);

  // Half-sale Golden Key sells the most expensive asset (Paris) for 50%
  const hs = Engine.executeHalfSale(state, 0);
  assert.equal(hs.sold, true);
  assert.equal(hs.tileIndex, 33);
  assert.equal(state.ownership[33].ownerId, null);

  const notes = Engine.getBanknoteBreakdown(287);
  assert.equal(notes.reduce((acc, n) => acc + n.value * n.count, 0), 287);
});

test('Classic engine: bankruptcy survivor win & 25-turn asset limit win', () => {
  const state = Engine.createGame({ mode: 'turns25', maxTurns: 2 });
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

  const s2 = Engine.createGame({ mode: 'classic', players: [
    { name: 'A', charId: 'leo', type: 'human' },
    { name: 'B', charId: 'ruby', type: 'ai_normal' }
  ] });
  const bank = Engine.declareBankruptcy(s2, 1, 0);
  assert.equal(bank.ok, true);
  assert.equal(bank.win.reason, 'last_standing');
  assert.equal(bank.win.playerId, 0);
});

test('PWA manifest, SW v3 assets, HTML single manifest, and security/regression guards', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'ko');

  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    assert.notEqual(icon.purpose, 'any maskable');
    assert.ok(fs.existsSync(path.join(ROOT, icon.src.replace(/^\.\//, ''))));
  }

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.equal((html.match(/<link[^>]+rel=["']manifest["'][^>]*>/gi) || []).length, 1);
  assert.ok(!/data:application\/manifest\+json/i.test(html));

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes("bluemarble-pwa-v3"), 'SW cache version bumped to v3');
  const match = sw.match(/CORE_ASSETS\s*=\s*\[([\s\S]*?)\]/);
  const assets = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const asset of assets) {
    if (asset === './') continue;
    assert.ok(fs.existsSync(path.join(ROOT, asset.replace(/^\.\//, ''))), `Missing SW asset: ${asset}`);
  }

  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  assert.ok(css.includes('-webkit-touch-callout: none'));
  assert.ok(css.includes('container-type: size'));

  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(appJs.includes("addEventListener('contextmenu'"));
  assert.ok(appJs.includes("addEventListener('dragstart'"));
  assert.ok(appJs.includes('gameSessionId'), 'Must guard async coroutines with gameSessionId');
  assert.ok(appJs.includes('escapeHtml'), 'Must sanitize user-entered names');
  assert.ok(!appJs.includes('confirmBtn.onclick'), 'Regression guard: no onclick collision on confirm button');

  const soundJs = fs.readFileSync(path.join(ROOT, 'sound.js'), 'utf8');
  assert.ok(soundJs.includes('setTimeout(doSpeak, 65)'));
  assert.ok(soundJs.includes('referrerPolicy'));
});
