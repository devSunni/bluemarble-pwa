(function (global) {
  'use strict';

  const Data = typeof module !== 'undefined' && module.exports
    ? require('./board-data.js')
    : global.BlueMarbleData;

  function shuffle(list, rng = Math.random) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function createGame(config = {}, rng = Math.random) {
    // mode: 'classic' (최후의 1인 무한전) | 'turns25' (25턴 자산 대결)
    const mode = config.mode === 'turns25' ? 'turns25' : 'classic';
    const maxTurns = mode === 'turns25' ? (config.maxTurns || Data.DEFAULT_TURN_LIMIT) : Infinity;

    const rawPlayers = Array.isArray(config.players) && config.players.length >= 2
      ? config.players.slice(0, 4)
      : [
          { name: '레오', charId: 'leo', type: 'human' },
          { name: '루비', charId: 'ruby', type: 'ai_normal' },
          { name: '포포', charId: 'popo', type: 'ai_easy' },
          { name: '코코', charId: 'coco', type: 'ai_normal' }
        ];

    const players = rawPlayers.map((p, idx) => {
      const char = Data.CHARACTERS.find((c) => c.id === p.charId) || Data.CHARACTERS[idx % Data.CHARACTERS.length];
      return {
        id: idx,
        name: (p.name || char.name).trim().slice(0, 10) || char.name,
        charId: char.id,
        emoji: char.emoji,
        color: char.color,
        light: char.light,
        dark: char.dark,
        type: p.type || (idx === 0 ? 'human' : 'ai_normal'),
        cash: Data.STARTING_CASH,
        pos: 0,
        laps: 0,
        bankrupt: false,
        islandTurns: 0,
        spaceReady: false,
        escapeCards: 0,
        passCards: 0, // 정통 우대권!
        doubleStreak: 0,
        stats: {
          rolls: 0,
          doubles: 0,
          hotels: 0,
          tollsEarned: 0
        }
      };
    });

    // 40칸 소유 현황 (오리지널: ownerId, level: 0=대지, 1=별장, 2=빌딩, 3=호텔)
    const ownership = Data.BOARD_TILES.map(() => ({
      ownerId: null,
      level: 0
    }));

    return {
      version: 2,
      mode,
      maxTurns,
      round: 1,
      turnIndex: 0,
      phase: 'ready', // 'ready' | 'rolling' | 'moving' | 'action' | 'space_select' | 'gameover'
      welfareFund: 0,
      lastDice: [1, 1],
      lastWasDouble: false,
      players,
      ownership,
      keyDeck: shuffle(Data.GOLDEN_KEYS.map((k) => k.id), rng),
      winner: null,
      logs: [{ text: '🌍 정통 오리지널 부루마불 세계여행을 시작합니다!', tone: 'info' }]
    };
  }

  function isPlayerAI(player) {
    return player && (player.type === 'ai_easy' || player.type === 'ai_normal');
  }

  function getActivePlayers(state) {
    return state.players.filter((p) => !p.bankrupt);
  }

  function getTileInvestedValue(state, tileIndex) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    if (!own || own.ownerId === null) return 0;
    if (tile.type === 'special_asset') return tile.price;
    if (tile.type !== 'city') return 0;
    let total = tile.price;
    if (own.level >= 1) total += tile.build.villa;
    if (own.level >= 2) total += tile.build.building;
    if (own.level >= 3) total += tile.build.hotel;
    return total;
  }

  function getTileSellValue(state, tileIndex) {
    // 오리지널 부루마불 반액(50%) 매각 규칙
    return Math.max(1, Math.floor(getTileInvestedValue(state, tileIndex) * Data.SELL_RATE));
  }

  function getBuildingsOnlySellValue(state, tileIndex) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    if (!tile || tile.type !== 'city' || !own || own.ownerId === null || own.level <= 0) return 0;
    let bVal = 0;
    if (own.level >= 1) bVal += tile.build.villa;
    if (own.level >= 2) bVal += tile.build.building;
    if (own.level >= 3) bVal += tile.build.hotel;
    return Math.max(1, Math.floor(bVal * Data.SELL_RATE));
  }

  function getBuildCost(state, tileIndex, targetLevel) {
    const tile = Data.BOARD_TILES[tileIndex];
    if (tile.type !== 'city') return 0;
    const own = state.ownership[tileIndex];
    const currentLevel = own.ownerId === null ? -1 : own.level;
    if (targetLevel <= currentLevel) return 0;
    let cost = 0;
    if (currentLevel < 0 && targetLevel >= 0) cost += tile.price;
    if (currentLevel < 1 && targetLevel >= 1) cost += tile.build.villa;
    if (currentLevel < 2 && targetLevel >= 2) cost += tile.build.building;
    if (currentLevel < 3 && targetLevel >= 3) cost += tile.build.hotel;
    return cost;
  }

  function getMaxBuildableLevel(state, playerId, tileIndex) {
    const tile = Data.BOARD_TILES[tileIndex];
    if (tile.type !== 'city') return 0;
    const player = state.players[playerId];
    const own = state.ownership[tileIndex];
    // 오리지널 부루마불 규칙:
    // - 첫 바퀴(laps === 0)에는 빈 땅 도착 시 대지+별장+빌딩(2)까지 가능
    // - 1바퀴 완주(laps >= 1)하거나 내 땅에 다시 도착하면 호텔(3)까지 건설 가능!
    if (own.ownerId === null) {
      return player.laps >= 1 ? 3 : 2;
    }
    if (own.ownerId === playerId) {
      return 3;
    }
    return 0;
  }

  function getTileToll(state, tileIndex) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    if (!own || own.ownerId === null) return 0;
    if (tile.type === 'special_asset') return tile.toll;
    if (tile.type === 'city') {
      return tile.tolls[Math.min(3, Math.max(0, own.level))];
    }
    return 0;
  }

  function getPlayerOwnedTiles(state, playerId) {
    const list = [];
    for (let i = 0; i < Data.BOARD_TILES.length; i++) {
      if (state.ownership[i].ownerId === playerId) list.push(i);
    }
    return list;
  }

  function getPlayerNetWorth(state, playerId) {
    const player = state.players[playerId];
    if (!player || player.bankrupt) return 0;
    let total = player.cash;
    for (let i = 0; i < Data.BOARD_TILES.length; i++) {
      if (state.ownership[i].ownerId === playerId) {
        total += getTileInvestedValue(state, i);
      }
    }
    return total;
  }

  function getPlayerRankings(state) {
    return state.players
      .map((p) => ({
        playerId: p.id,
        name: p.name,
        emoji: p.emoji,
        color: p.color,
        bankrupt: p.bankrupt,
        cash: p.cash,
        netWorth: getPlayerNetWorth(state, p.id),
        tileCount: getPlayerOwnedTiles(state, p.id).length,
        hotels: getPlayerOwnedTiles(state, p.id).filter((idx) => state.ownership[idx].level === 3).length
      }))
      .sort((a, b) => {
        if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
        return b.netWorth - a.netWorth;
      });
  }

  function getBanknoteBreakdown(cash) {
    let rem = Math.max(0, Math.floor(cash));
    const result = [];
    for (const note of Data.BANKNOTES) {
      const count = Math.floor(rem / note.value);
      if (count > 0) {
        result.push({ ...note, count });
        rem -= count * note.value;
      }
    }
    return result;
  }

  function checkSurvivorVictory(state) {
    const alive = getActivePlayers(state);
    if (alive.length === 1) {
      return {
        playerId: alive[0].id,
        reason: 'last_standing',
        reasonText: '세계여행 최후의 승자!'
      };
    }
    return null;
  }

  function addLog(state, text, tone = 'info') {
    state.logs.unshift({ text, tone });
    if (state.logs.length > 35) state.logs.length = 35;
  }

  function rollDice(state, opts = {}, rng = Math.random) {
    const player = state.players[state.turnIndex];
    let d1, d2;
    if (Array.isArray(opts.forcedDice) && opts.forcedDice.length === 2) {
      [d1, d2] = opts.forcedDice;
    } else {
      d1 = 1 + Math.floor(rng() * 6);
      d2 = 1 + Math.floor(rng() * 6);
    }
    const sum = d1 + d2;
    const isDouble = d1 === d2;
    state.lastDice = [d1, d2];
    state.lastWasDouble = isDouble;
    player.stats.rolls += 1;
    if (isDouble) player.stats.doubles += 1;
    return { d1, d2, sum, isDouble };
  }

  function computeMovePath(fromPos, steps) {
    const path = [];
    let cur = fromPos;
    let passedStart = false;
    const dir = steps >= 0 ? 1 : -1;
    const count = Math.abs(steps);
    for (let i = 0; i < count; i++) {
      const next = (cur + dir + 40) % 40;
      if (dir > 0 && next === 0) passedStart = true;
      path.push(next);
      cur = next;
    }
    return { path, destination: cur, passedStart };
  }

  function computeTeleportPath(fromPos, targetPos, allowSalary) {
    const steps = (targetPos - fromPos + 40) % 40;
    const passedStart = allowSalary && (steps > 0 && fromPos + steps >= 40);
    return { destination: targetPos, passedStart };
  }

  function drawGoldenKey(state, rng = Math.random) {
    if (!state.keyDeck || state.keyDeck.length === 0) {
      state.keyDeck = shuffle(Data.GOLDEN_KEYS.map((k) => k.id), rng);
    }
    const id = state.keyDeck.shift();
    return Data.GOLDEN_KEYS.find((k) => k.id === id) || Data.GOLDEN_KEYS[0];
  }

  function buyOrBuild(state, playerId, tileIndex, targetLevel) {
    const tile = Data.BOARD_TILES[tileIndex];
    const player = state.players[playerId];
    const own = state.ownership[tileIndex];
    if (!player || player.bankrupt) return { ok: false, error: 'invalid_player' };

    if (tile.type === 'special_asset') {
      if (own.ownerId !== null) return { ok: false, error: 'already_owned' };
      if (player.cash < tile.price) return { ok: false, error: 'insufficient_cash' };
      player.cash -= tile.price;
      own.ownerId = playerId;
      own.level = 0;
      addLog(state, `${player.emoji} ${player.name}님, ${tile.name} 씨앗증서 구입 (-${tile.price}만)`, 'buy');
      return { ok: true, cost: tile.price, level: 0 };
    }

    if (tile.type !== 'city') return { ok: false, error: 'not_buyable' };
    if (own.ownerId !== null && own.ownerId !== playerId) return { ok: false, error: 'owned_by_other' };

    const maxLevel = getMaxBuildableLevel(state, playerId, tileIndex);
    const level = Math.min(maxLevel, Math.max(0, targetLevel));
    const cost = getBuildCost(state, tileIndex, level);
    if (cost <= 0) return { ok: false, error: 'nothing_to_build' };
    if (player.cash < cost) return { ok: false, error: 'insufficient_cash' };

    player.cash -= cost;
    const wasHotel = own.level === 3;
    own.ownerId = playerId;
    own.level = level;
    if (level === 3 && !wasHotel) player.stats.hotels += 1;

    const labels = ['대지 구입', '별장 건설', '빌딩 건설', '호텔 건설!'];
    addLog(state, `${player.emoji} ${player.name}님, ${tile.name} ${labels[level]} (-${cost}만)`, level === 3 ? 'hotel' : 'buy');
    return { ok: true, cost, level };
  }

  function sellBuildingsOnly(state, playerId, tileIndex) {
    const own = state.ownership[tileIndex];
    const tile = Data.BOARD_TILES[tileIndex];
    const player = state.players[playerId];
    if (!own || own.ownerId !== playerId || tile.type !== 'city' || own.level <= 0) {
      return { ok: false, error: 'no_buildings' };
    }
    const refund = getBuildingsOnlySellValue(state, tileIndex);
    player.cash += refund;
    own.level = 0;
    addLog(state, `🏦 ${player.name}님, ${tile.name} 건물을 은행에 반액 매각 (+${refund}만)`, 'warn');
    return { ok: true, refund };
  }

  function sellTile(state, playerId, tileIndex) {
    const own = state.ownership[tileIndex];
    const tile = Data.BOARD_TILES[tileIndex];
    const player = state.players[playerId];
    if (!own || own.ownerId !== playerId) return { ok: false, error: 'not_owner' };
    const refund = getTileSellValue(state, tileIndex);
    player.cash += refund;
    own.ownerId = null;
    own.level = 0;
    addLog(state, `🏦 ${player.name}님, ${tile.name} 증서를 은행에 반액 매각 (+${refund}만)`, 'warn');
    return { ok: true, refund };
  }

  // 오리지널 황금열쇠 '반액 대매출': 보유한 가장 비싼 재산 1곳을 은행에 반값 매각
  function executeHalfSale(state, playerId) {
    const owned = getPlayerOwnedTiles(state, playerId);
    if (!owned.length) return { sold: false };
    owned.sort((a, b) => getTileInvestedValue(state, b) - getTileInvestedValue(state, a));
    const targetIdx = owned[0];
    const tile = Data.BOARD_TILES[targetIdx];
    const res = sellTile(state, playerId, targetIdx);
    return { sold: true, tileIndex: targetIdx, tileName: tile.name, refund: res.refund };
  }

  function calculateBuildingTax(state, playerId, { villaFee, buildingFee, hotelFee }) {
    let total = 0;
    let villas = 0;
    let buildings = 0;
    let hotels = 0;
    state.ownership.forEach((own, idx) => {
      if (own.ownerId !== playerId || Data.BOARD_TILES[idx].type !== 'city') return;
      if (own.level === 1) { villas += 1; total += villaFee; }
      else if (own.level === 2) { buildings += 1; total += buildingFee; }
      else if (own.level >= 3) { hotels += 1; total += hotelFee; }
    });
    return { total, villas, buildings, hotels };
  }

  function getMaxRecoverableCash(state, playerId) {
    const player = state.players[playerId];
    let total = player.cash;
    for (let i = 0; i < Data.BOARD_TILES.length; i++) {
      if (state.ownership[i].ownerId === playerId) {
        total += getTileSellValue(state, i);
      }
    }
    return total;
  }

  function declareBankruptcy(state, playerId, creditorId = null) {
    const player = state.players[playerId];
    if (!player || player.bankrupt) return { ok: false };
    if (creditorId !== null && creditorId !== playerId && state.players[creditorId] && !state.players[creditorId].bankrupt) {
      state.players[creditorId].cash += Math.max(0, player.cash);
    }
    player.cash = 0;
    player.bankrupt = true;
    player.islandTurns = 0;
    player.spaceReady = false;
    for (let i = 0; i < state.ownership.length; i++) {
      if (state.ownership[i].ownerId === playerId) {
        state.ownership[i] = { ownerId: null, level: 0 };
      }
    }
    addLog(state, `💥 ${player.emoji} ${player.name}님이 파산했습니다!`, 'danger');
    const win = checkSurvivorVictory(state);
    if (win) { state.winner = win; state.phase = 'gameover'; }
    return { ok: true, win };
  }

  function advanceTurn(state) {
    if (state.winner) {
      state.phase = 'gameover';
      return { gameover: true, winner: state.winner };
    }
    const survivorWin = checkSurvivorVictory(state);
    if (survivorWin) {
      state.winner = survivorWin;
      state.phase = 'gameover';
      return { gameover: true, winner: survivorWin };
    }

    const totalPlayers = state.players.length;
    let next = state.turnIndex;
    let wrapped = false;
    for (let step = 0; step < totalPlayers; step++) {
      next = (next + 1) % totalPlayers;
      if (next <= state.turnIndex) wrapped = true;
      if (!state.players[next].bankrupt) break;
    }

    if (wrapped) {
      state.round += 1;
      if (state.mode === 'turns25' && state.round > state.maxTurns) {
        const rankings = getPlayerRankings(state);
        const top = rankings[0];
        state.winner = {
          playerId: top.playerId,
          reason: 'turn_limit',
          reasonText: `${state.maxTurns}턴 종료! 총자산 ${top.netWorth}만 원으로 1위!`
        };
        state.phase = 'gameover';
        return { gameover: true, winner: state.winner };
      }
    }

    state.turnIndex = next;
    state.players[next].doubleStreak = 0;
    state.phase = 'ready';
    return { gameover: false, nextPlayerId: next, round: state.round };
  }

  // --- AI 의사결정 ---
  function chooseAiBuildLevel(state, playerId, tileIndex) {
    const player = state.players[playerId];
    const tile = Data.BOARD_TILES[tileIndex];
    const isEasy = player.type === 'ai_easy';

    if (tile.type === 'special_asset') {
      const reserve = isEasy ? 60 : 25;
      return player.cash - tile.price >= reserve ? 0 : null;
    }
    if (tile.type !== 'city') return null;

    const own = state.ownership[tileIndex];
    const maxLevel = getMaxBuildableLevel(state, playerId, tileIndex);
    const minLevel = own.ownerId === null ? 0 : own.level + 1;
    if (minLevel > maxLevel) return null;

    const reserve = isEasy ? 65 : 30;
    for (let lvl = maxLevel; lvl >= minLevel; lvl--) {
      const cost = getBuildCost(state, tileIndex, lvl);
      if (player.cash - cost >= reserve) return lvl;
    }
    const minCost = getBuildCost(state, tileIndex, minLevel);
    if (own.ownerId === null && player.cash >= minCost + 10) return minLevel;
    return null;
  }

  function chooseAiSpaceTarget(state, playerId) {
    const player = state.players[playerId];
    // 1. 사회복지기금 잭팟이 30만 이상이면 수령처로!
    if (state.welfareFund >= 30) return 20;
    // 2. 서울이 비어 있고 살 수 있으면 서울로!
    if (state.ownership[39].ownerId === null && player.cash >= 115) return 39;
    // 3. 호텔 지을 수 있는 비싼 내 땅
    for (let i = 37; i >= 11; i--) {
      const t = Data.BOARD_TILES[i];
      if (t.type === 'city' && state.ownership[i].ownerId === playerId && state.ownership[i].level < 3) {
        if (player.cash >= getBuildCost(state, i, 3) + 25) return i;
      }
    }
    // 4. 살 수 있는 비싼 빈 도시/특수지
    const buyable = Data.BOARD_TILES
      .filter((t) => (t.type === 'city' || t.type === 'special_asset') && state.ownership[t.index].ownerId === null && player.cash >= t.price + 20)
      .sort((a, b) => b.price - a.price);
    if (buyable.length > 0) return buyable[0].index;
    return 0; // 출발지 월급!
  }

  function chooseAiTilesToSell(state, playerId, neededCash) {
    const owned = getPlayerOwnedTiles(state, playerId)
      .map((idx) => ({
        idx,
        sellVal: getTileSellValue(state, idx),
        toll: getTileToll(state, idx)
      }))
      .sort((a, b) => a.toll - b.toll);
    const toSell = [];
    let raised = 0;
    for (const item of owned) {
      if (raised >= neededCash) break;
      toSell.push(item.idx);
      raised += item.sellVal;
    }
    return toSell;
  }

  const api = {
    createGame,
    isPlayerAI,
    getActivePlayers,
    getTileInvestedValue,
    getTileSellValue,
    getBuildingsOnlySellValue,
    getBuildCost,
    getMaxBuildableLevel,
    getTileToll,
    getPlayerOwnedTiles,
    getPlayerNetWorth,
    getPlayerRankings,
    getBanknoteBreakdown,
    checkSurvivorVictory,
    addLog,
    rollDice,
    computeMovePath,
    computeTeleportPath,
    drawGoldenKey,
    buyOrBuild,
    sellBuildingsOnly,
    sellTile,
    executeHalfSale,
    calculateBuildingTax,
    getMaxRecoverableCash,
    declareBankruptcy,
    advanceTurn,
    chooseAiBuildLevel,
    chooseAiSpaceTarget,
    chooseAiTilesToSell
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BlueMarbleEngine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
