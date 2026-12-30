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
    const mode = config.mode === 'endless' ? 'endless' : 'speed20';
    const maxTurns = mode === 'speed20' ? (config.maxTurns || Data.MAX_TURNS_SPEED) : Infinity;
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
        type: p.type || (idx === 0 ? 'human' : 'ai_normal'), // 'human' | 'ai_easy' | 'ai_normal'
        cash: Data.STARTING_CASH,
        pos: 0,
        laps: 0,
        bankrupt: false,
        islandTurns: 0,
        spaceReady: false,
        escapeCards: 0,
        angelCards: 0,
        oddEvenItems: 2,
        doubleStreak: 0,
        stats: {
          rolls: 0,
          doubles: 0,
          landmarks: 0,
          takeovers: 0,
          tollsEarned: 0
        }
      };
    });

    // 타일 소유 상태 (40칸)
    const ownership = Data.BOARD_TILES.map(() => ({
      ownerId: null,
      level: 0,      // city: 0=대지, 1=별장, 2=빌딩, 3=호텔, 4=랜드마크 / tourist: 0
      festival: 1    // 1=없음, 2=x2, 3=x3, 4=x4, 5=x5
    }));

    return {
      version: 1,
      mode,
      maxTurns,
      round: 1,
      turnIndex: 0,
      phase: 'ready', // 'ready' | 'rolling' | 'moving' | 'action' | 'space_select' | 'festival_select' | 'gameover'
      welfareFund: 0,
      lastDice: [1, 1],
      lastWasDouble: false,
      players,
      ownership,
      keyDeck: shuffle(Data.GOLDEN_KEYS.map((k) => k.id), rng),
      winner: null, // { playerId, reason, reasonText }
      logs: [{ text: '🌍 부루마불 월드 세계여행을 시작합니다!', tone: 'info' }]
    };
  }

  function isPlayerAI(player) {
    return player && (player.type === 'ai_easy' || player.type === 'ai_normal');
  }

  function getActivePlayers(state) {
    return state.players.filter((p) => !p.bankrupt);
  }

  function getColorMonopolyGroups(state, playerId) {
    const owned = [];
    for (const [gid, indices] of Object.entries(Data.GROUP_TILES)) {
      if (indices.length > 0 && indices.every((idx) => state.ownership[idx].ownerId === playerId)) {
        owned.push(gid);
      }
    }
    return owned;
  }

  function hasColorMonopoly(state, playerId, groupId) {
    const indices = Data.GROUP_TILES[groupId];
    if (!indices || !indices.length) return false;
    return indices.every((idx) => state.ownership[idx].ownerId === playerId);
  }

  function getLineMonopolies(state, playerId) {
    const lines = [];
    Data.LINE_BUYABLE_TILES.forEach((indices, lineIdx) => {
      if (indices.length > 0 && indices.every((idx) => state.ownership[idx].ownerId === playerId)) {
        lines.push(lineIdx);
      }
    });
    return lines;
  }

  function getTouristCount(state, playerId) {
    return Data.TOURIST_TILES.filter((idx) => state.ownership[idx].ownerId === playerId).length;
  }

  function getTileInvestedValue(state, tileIndex) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    if (!own || own.ownerId === null) return 0;
    if (tile.type === 'tourist') return tile.price;
    if (tile.type !== 'city') return 0;
    let total = tile.price;
    if (own.level >= 1) total += tile.build.villa;
    if (own.level >= 2) total += tile.build.building;
    if (own.level >= 3) total += tile.build.hotel;
    if (own.level >= 4) total += tile.build.landmark;
    return total;
  }

  function getTileSellValue(state, tileIndex) {
    return Math.max(1, Math.round(getTileInvestedValue(state, tileIndex) * 0.7));
  }

  function getBuildCost(state, tileIndex, targetLevel) {
    const tile = Data.BOARD_TILES[tileIndex];
    if (tile.type !== 'city') return 0;
    const own = state.ownership[tileIndex];
    let cost = 0;
    const isUnowned = own.ownerId === null;
    const currentLevel = isUnowned ? -1 : own.level;
    if (targetLevel <= currentLevel) return 0;
    if (currentLevel < 0 && targetLevel >= 0) cost += tile.price;
    if (currentLevel < 1 && targetLevel >= 1) cost += tile.build.villa;
    if (currentLevel < 2 && targetLevel >= 2) cost += tile.build.building;
    if (currentLevel < 3 && targetLevel >= 3) cost += tile.build.hotel;
    if (currentLevel < 4 && targetLevel >= 4) cost += tile.build.landmark;
    return cost;
  }

  function getMaxBuildableLevel(state, playerId, tileIndex) {
    const tile = Data.BOARD_TILES[tileIndex];
    if (tile.type !== 'city') return 0;
    const player = state.players[playerId];
    const own = state.ownership[tileIndex];
    if (own.ownerId === null) {
      // 첫 바퀴에는 빌딩(2)까지, 1바퀴 돌면 호텔(3)까지 한 번에 건설 가능
      return player.laps >= 1 ? 3 : 2;
    }
    if (own.ownerId === playerId) {
      // 내 도시에 다시 도착 시: 호텔이면 랜드마크(4), 아니면 호텔(3)까지 (1바퀴 이상이고 이미 별장/빌딩 있으면 호텔→랜드마크는 호텔 보유 시!)
      if (own.level >= 3) return 4;
      return 3;
    }
    return 0;
  }

  function getTileToll(state, tileIndex) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    if (!own || own.ownerId === null) {
      return { base: 0, colorMonopoly: false, festivalMult: 1, total: 0 };
    }
    let base = 0;
    let colorMonopoly = false;
    if (tile.type === 'tourist') {
      base = tile.toll;
    } else if (tile.type === 'city') {
      base = tile.tolls[Math.min(4, Math.max(0, own.level))];
      colorMonopoly = hasColorMonopoly(state, own.ownerId, tile.group);
    }
    const festivalMult = own.festival || 1;
    const total = base * (colorMonopoly ? 2 : 1) * festivalMult;
    return { base, colorMonopoly, festivalMult, total };
  }

  function getTakeoverCost(state, tileIndex) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    if (!tile || tile.type !== 'city') return null;
    if (!own || own.ownerId === null) return null;
    if (own.level >= 4) return null; // 랜드마크는 인수 불가!
    const invested = getTileInvestedValue(state, tileIndex);
    return Math.round(invested * 1.5);
  }

  function getPlayerNetWorth(state, playerId) {
    const player = state.players[playerId];
    if (!player || player.bankrupt) return 0;
    let assets = player.cash;
    for (let i = 0; i < Data.BOARD_TILES.length; i++) {
      if (state.ownership[i].ownerId === playerId) {
        assets += getTileInvestedValue(state, i);
      }
    }
    return assets;
  }

  function getPlayerOwnedTiles(state, playerId) {
    const list = [];
    for (let i = 0; i < Data.BOARD_TILES.length; i++) {
      if (state.ownership[i].ownerId === playerId) list.push(i);
    }
    return list;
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
        colorMonopolies: getColorMonopolyGroups(state, p.id).length,
        tourists: getTouristCount(state, p.id)
      }))
      .sort((a, b) => {
        if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
        return b.netWorth - a.netWorth;
      });
  }

  function checkSpecialVictory(state, playerId) {
    const player = state.players[playerId];
    if (!player || player.bankrupt) return null;

    const lines = getLineMonopolies(state, playerId);
    if (lines.length > 0) {
      return {
        playerId,
        reason: 'line_monopoly',
        reasonText: `라인 독점 승리! (${lines[0] + 1}구역 전체 정복)`
      };
    }

    const colorGroups = getColorMonopolyGroups(state, playerId);
    if (colorGroups.length >= Data.TRIPLE_COLOR_WIN_COUNT) {
      return {
        playerId,
        reason: 'triple_monopoly',
        reasonText: `트리플 컬러 독점 승리! (${colorGroups.length}개 구역 독점)`
      };
    }

    const tourists = getTouristCount(state, playerId);
    if (tourists >= Data.TOURIST_WIN_COUNT) {
      return {
        playerId,
        reason: 'tourist_monopoly',
        reasonText: `관광지 독점 승리! (특수·관광지 ${tourists}곳 소유)`
      };
    }

    return null;
  }

  function checkSurvivorVictory(state) {
    const alive = getActivePlayers(state);
    if (alive.length === 1) {
      return {
        playerId: alive[0].id,
        reason: 'last_standing',
        reasonText: '최후의 승자! 모든 상대를 파산시켰어요!'
      };
    }
    return null;
  }

  function addLog(state, text, tone = 'info') {
    state.logs.unshift({ text, tone });
    if (state.logs.length > 30) state.logs.length = 30;
  }

  function rollDice(state, opts = {}, rng = Math.random) {
    const player = state.players[state.turnIndex];
    const oddEven = opts.oddEvenChoice || null; // 'odd' | 'even' | null
    const gaugeZone = opts.gaugeZone || null;   // 'low' | 'mid' | 'high' | null

    if (oddEven && player.oddEvenItems > 0) {
      player.oddEvenItems -= 1;
    }

    let d1, d2;
    if (Array.isArray(opts.forcedDice) && opts.forcedDice.length === 2) {
      [d1, d2] = opts.forcedDice;
    } else {
      // 파워 게이지 구간에 살짝 가중치를 부여해 손맛 제공 (공정성 유지)
      const candidates = [];
      for (let a = 1; a <= 6; a++) {
        for (let b = 1; b <= 6; b++) {
          const sum = a + b;
          if (oddEven === 'odd' && sum % 2 === 0) continue;
          if (oddEven === 'even' && sum % 2 === 1) continue;
          let weight = 1;
          if (gaugeZone === 'low' && sum <= 6) weight = 3;
          else if (gaugeZone === 'mid' && sum >= 6 && sum <= 9) weight = 3;
          else if (gaugeZone === 'high' && sum >= 8) weight = 3;
          for (let w = 0; w < weight; w++) candidates.push([a, b]);
        }
      }
      const pick = candidates[Math.floor(rng() * candidates.length)];
      d1 = pick[0];
      d2 = pick[1];
    }

    const sum = d1 + d2;
    const isDouble = d1 === d2;
    state.lastDice = [d1, d2];
    state.lastWasDouble = isDouble;
    player.stats.rolls += 1;
    if (isDouble) player.stats.doubles += 1;

    return { d1, d2, sum, isDouble, usedOddEven: oddEven };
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
    const passedStart = allowSalary && (steps > 0 && (fromPos + steps >= 40));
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

    if (tile.type === 'tourist') {
      if (own.ownerId !== null) return { ok: false, error: 'already_owned' };
      if (player.cash < tile.price) return { ok: false, error: 'insufficient_cash' };
      player.cash -= tile.price;
      own.ownerId = playerId;
      own.level = 0;
      addLog(state, `${player.emoji} ${player.name}님이 ${tile.name}을(를) ${tile.price}만 원에 구입!`, 'buy');
      const win = checkSpecialVictory(state, playerId);
      if (win) { state.winner = win; state.phase = 'gameover'; }
      return { ok: true, cost: tile.price, win };
    }

    if (tile.type !== 'city') return { ok: false, error: 'not_buyable' };
    if (own.ownerId !== null && own.ownerId !== playerId) return { ok: false, error: 'owned_by_other' };

    const maxLevel = getMaxBuildableLevel(state, playerId, tileIndex);
    const level = Math.min(maxLevel, Math.max(0, targetLevel));
    const cost = getBuildCost(state, tileIndex, level);
    if (cost <= 0) return { ok: false, error: 'nothing_to_build' };
    if (player.cash < cost) return { ok: false, error: 'insufficient_cash' };

    player.cash -= cost;
    const wasLandmark = own.level === 4;
    own.ownerId = playerId;
    own.level = level;
    if (level === 4 && !wasLandmark) player.stats.landmarks += 1;

    const levelNames = ['대지 구입', '별장 건설', '빌딩 건설', '호텔 건설', `랜드마크(${tile.landmarkName}) 완성!`];
    addLog(state, `${player.emoji} ${player.name}님, ${tile.name} ${levelNames[level]} (-${cost}만)`, level === 4 ? 'landmark' : 'buy');

    const win = checkSpecialVictory(state, playerId);
    if (win) { state.winner = win; state.phase = 'gameover'; }
    return { ok: true, cost, level, win };
  }

  function takeoverTile(state, playerId, tileIndex, alsoBuildLandmark = false) {
    const tile = Data.BOARD_TILES[tileIndex];
    const player = state.players[playerId];
    const own = state.ownership[tileIndex];
    const cost = getTakeoverCost(state, tileIndex);
    if (cost === null || own.ownerId === playerId) return { ok: false, error: 'cannot_takeover' };

    const landmarkExtra = alsoBuildLandmark ? tile.build.landmark : 0;
    const totalCost = cost + landmarkExtra;
    if (player.cash < totalCost) return { ok: false, error: 'insufficient_cash' };

    const prevOwner = state.players[own.ownerId];
    player.cash -= totalCost;
    if (prevOwner && !prevOwner.bankrupt) prevOwner.cash += cost;

    own.ownerId = playerId;
    if (alsoBuildLandmark) {
      own.level = 4;
      player.stats.landmarks += 1;
    }
    player.stats.takeovers += 1;

    addLog(
      state,
      `${player.emoji} ${player.name}님이 ${prevOwner.name}님의 ${tile.name}을(를) 인수!${alsoBuildLandmark ? ` + 🏛️${tile.landmarkName}!` : ''}`,
      'takeover'
    );

    const win = checkSpecialVictory(state, playerId);
    if (win) { state.winner = win; state.phase = 'gameover'; }
    return { ok: true, cost: totalCost, win };
  }

  function hostFestival(state, playerId, tileIndex) {
    const own = state.ownership[tileIndex];
    const tile = Data.BOARD_TILES[tileIndex];
    const player = state.players[playerId];
    if (!own || own.ownerId !== playerId) return { ok: false, error: 'not_owner' };
    own.festival = Math.min(5, (own.festival || 1) + 1);
    addLog(state, `🎪 ${player.name}님이 ${tile.name}에서 세계 축제 개최! (통행료 ×${own.festival})`, 'festival');
    return { ok: true, festival: own.festival };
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
    own.festival = 1;
    addLog(state, `🏷️ ${player.name}님이 ${tile.name}을(를) ${refund}만 원에 매각했어요.`, 'warn');
    return { ok: true, refund };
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
        state.ownership[i] = { ownerId: null, level: 0, festival: 1 };
      }
    }
    addLog(state, `💥 ${player.emoji} ${player.name}님이 파산했습니다!`, 'danger');
    const win = checkSurvivorVictory(state);
    if (win) { state.winner = win; state.phase = 'gameover'; }
    return { ok: true, win };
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
      if (state.mode === 'speed20' && state.round > state.maxTurns) {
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

  // --- AI 의사결정 로직 ---
  function chooseAiBuildLevel(state, playerId, tileIndex) {
    const player = state.players[playerId];
    const tile = Data.BOARD_TILES[tileIndex];
    const isEasy = player.type === 'ai_easy';

    if (tile.type === 'tourist') {
      const reserve = isEasy ? 60 : 30;
      return player.cash - tile.price >= reserve ? 0 : null;
    }
    if (tile.type !== 'city') return null;

    const own = state.ownership[tileIndex];
    const maxLevel = getMaxBuildableLevel(state, playerId, tileIndex);
    const minLevel = own.ownerId === null ? 0 : own.level + 1;
    if (minLevel > maxLevel) return null;

    // 독점 직전이면 적극적으로 투자!
    const groupIndices = Data.GROUP_TILES[tile.group] || [];
    const ownedInGroup = groupIndices.filter((i) => state.ownership[i].ownerId === playerId).length;
    const isCompletingGroup = own.ownerId === null && ownedInGroup === groupIndices.length - 1;
    const safetyReserve = isCompletingGroup ? 15 : (isEasy ? 65 : 35);

    for (let lvl = maxLevel; lvl >= minLevel; lvl--) {
      const cost = getBuildCost(state, tileIndex, lvl);
      if (player.cash - cost >= safetyReserve) return lvl;
    }
    // 그래도 땅만이라도 살 수 있으면 구입
    const minCost = getBuildCost(state, tileIndex, minLevel);
    if (own.ownerId === null && player.cash >= minCost + 10) return minLevel;
    return null;
  }

  function chooseAiTakeover(state, playerId, tileIndex) {
    const player = state.players[playerId];
    const tile = Data.BOARD_TILES[tileIndex];
    const cost = getTakeoverCost(state, tileIndex);
    if (cost === null) return { takeover: false, buildLandmark: false };
    const isEasy = player.type === 'ai_easy';
    if (isEasy && player.cash < cost + 80) return { takeover: false, buildLandmark: false };

    const lmCost = cost + tile.build.landmark;
    if (player.cash >= lmCost + (isEasy ? 70 : 35)) {
      return { takeover: true, buildLandmark: true };
    }
    if (player.cash >= cost + (isEasy ? 60 : 35)) {
      return { takeover: true, buildLandmark: false };
    }
    return { takeover: false, buildLandmark: false };
  }

  function chooseAiSpaceTarget(state, playerId) {
    const player = state.players[playerId];
    // 1순위: 사면 즉시 승리하는 칸!
    for (let i = 0; i < Data.BOARD_TILES.length; i++) {
      const t = Data.BOARD_TILES[i];
      if (t.type !== 'city' && t.type !== 'tourist') continue;
      if (state.ownership[i].ownerId !== null) continue;
      if (player.cash < t.price) continue;
      // 임시 시뮬레이션
      state.ownership[i].ownerId = playerId;
      const win = checkSpecialVictory(state, playerId);
      state.ownership[i].ownerId = null;
      if (win) return i;
    }
    // 2순위: 사회복지기금이 30만 이상 쌓여 있으면 받으러 가기!
    if (state.welfareFund >= 30) return 20;
    // 3순위: 내 호텔 도시 중 랜드마크 지을 수 있는 칸
    for (let i = 39; i >= 1; i--) {
      const t = Data.BOARD_TILES[i];
      if (t.type === 'city' && state.ownership[i].ownerId === playerId && state.ownership[i].level === 3) {
        if (player.cash >= t.build.landmark + 20) return i;
      }
    }
    // 4순위: 비싸고 살 수 있는 빈 도시/관광지 (서울·부산·뉴욕 등)
    const buyable = Data.BOARD_TILES
      .filter((t) => (t.type === 'city' || t.type === 'tourist') && state.ownership[t.index].ownerId === null && player.cash >= t.price + 20)
      .sort((a, b) => b.price - a.price);
    if (buyable.length > 0) return buyable[0].index;
    return 0; // 출발지 월급!
  }

  function chooseAiFestivalTarget(state, playerId) {
    const owned = getPlayerOwnedTiles(state, playerId);
    if (!owned.length) return null;
    return owned.sort((a, b) => getTileToll(state, b).total - getTileToll(state, a).total)[0];
  }

  function chooseAiTilesToSell(state, playerId, neededCash) {
    const owned = getPlayerOwnedTiles(state, playerId)
      .map((idx) => ({
        idx,
        sellVal: getTileSellValue(state, idx),
        toll: getTileToll(state, idx).total,
        isLandmark: state.ownership[idx].level === 4
      }))
      // 통행료 낮고 랜드마크 아닌 것부터 매각
      .sort((a, b) => {
        if (a.isLandmark !== b.isLandmark) return a.isLandmark ? 1 : -1;
        return a.toll - b.toll;
      });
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
    getColorMonopolyGroups,
    hasColorMonopoly,
    getLineMonopolies,
    getTouristCount,
    getTileInvestedValue,
    getTileSellValue,
    getBuildCost,
    getMaxBuildableLevel,
    getTileToll,
    getTakeoverCost,
    getPlayerNetWorth,
    getPlayerOwnedTiles,
    getPlayerRankings,
    checkSpecialVictory,
    checkSurvivorVictory,
    addLog,
    rollDice,
    computeMovePath,
    computeTeleportPath,
    drawGoldenKey,
    buyOrBuild,
    takeoverTile,
    hostFestival,
    sellTile,
    declareBankruptcy,
    getMaxRecoverableCash,
    advanceTurn,
    chooseAiBuildLevel,
    chooseAiTakeover,
    chooseAiSpaceTarget,
    chooseAiFestivalTarget,
    chooseAiTilesToSell
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BlueMarbleEngine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
