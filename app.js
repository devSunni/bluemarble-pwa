(function () {
  'use strict';

  const Data = window.BlueMarbleData;
  const Engine = window.BlueMarbleEngine;
  const Sound = window.BlueMarbleSound;

  const STORAGE_PREFS_KEY = 'bluemarble_prefs_v1';
  const STORAGE_GAME_KEY = 'bluemarble_match_v1';

  const PIP_LAYOUTS = {
    1: [4],
    2: [2, 6],
    3: [2, 4, 6],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  const DEFAULT_SLOTS = [
    { name: '레오', charId: 'leo', type: 'human' },
    { name: '루비', charId: 'ruby', type: 'ai_normal' },
    { name: '포포', charId: 'popo', type: 'ai_easy' },
    { name: '코코', charId: 'coco', type: 'ai_normal' }
  ];

  // App UI & Runtime State
  let prefs = {
    sfxEnabled: true,
    ttsEnabled: true,
    speed: 1,
    screen: 'lobby',
    playerCount: 4,
    mode: 'speed20',
    slots: DEFAULT_SLOTS.map((s) => ({ ...s }))
  };

  let state = null;
  let busy = false;
  let armedOddEven = null; // 'odd' | 'even' | null
  let deferredInstallPrompt = null;
  let toastTimer = null;
  let splashTimer = null;
  let aiTimer = null;
  let resizeTimer = null;

  // Power gauge charge state
  let gaugeCharging = false;
  let gaugeStartTime = 0;
  let gaugeValue = 0.5;
  let gaugeRaf = 0;

  // DOM Cache
  const el = {
    lobbyScreen: document.getElementById('lobby-screen'),
    gameScreen: document.getElementById('game-screen'),
    resumeBanner: document.getElementById('resume-banner'),
    resumeMeta: document.getElementById('resume-meta'),
    btnResumeGame: document.getElementById('btn-resume-game'),
    btnDiscardSave: document.getElementById('btn-discard-save'),
    playerCountGroup: document.getElementById('player-count-group'),
    gameModeGroup: document.getElementById('game-mode-group'),
    lobbyPlayersGrid: document.getElementById('lobby-players-grid'),
    btnStartGame: document.getElementById('btn-start-game'),
    btnLobbyRules: document.getElementById('btn-lobby-rules'),
    btnInstallLobby: document.getElementById('btn-install-lobby'),
    btnInstallGame: document.getElementById('btn-install-game'),

    boardGrid: document.getElementById('board-grid'),
    tokensLayer: document.getElementById('tokens-layer'),
    welfareAmount: document.getElementById('welfare-amount'),
    keyDeckCount: document.getElementById('key-deck-count'),
    turnBanner: document.getElementById('turn-banner'),
    turnBannerEmoji: document.getElementById('turn-banner-emoji'),
    turnBannerText: document.getElementById('turn-banner-text'),
    die1: document.getElementById('die-1'),
    die2: document.getElementById('die-2'),
    diceResultPill: document.getElementById('dice-result-pill'),
    centerSplash: document.getElementById('center-splash'),
    centerSplashIcon: document.getElementById('center-splash-icon'),
    centerSplashTitle: document.getElementById('center-splash-title'),
    centerSplashSub: document.getElementById('center-splash-sub'),
    centerBottomBar: document.getElementById('center-bottom-bar'),
    centerTipText: document.getElementById('center-tip-text'),
    btnCancelSelect: document.getElementById('btn-cancel-select'),

    desktopRoundPill: document.getElementById('desktop-round-pill'),
    mobileRoundPill: document.getElementById('mobile-round-pill'),
    playersPanel: document.getElementById('players-panel'),
    mobilePlayersStrip: document.getElementById('mobile-players-strip'),
    oddevenCount: document.getElementById('oddeven-count'),
    btnPickOdd: document.getElementById('btn-pick-odd'),
    btnPickEven: document.getElementById('btn-pick-even'),
    gaugeWrap: document.querySelector('.gauge-wrap'),
    gaugeFill: document.getElementById('gauge-fill'),
    gaugeNeedle: document.getElementById('gauge-needle'),
    btnRoll: document.getElementById('btn-roll'),
    btnRollMain: document.getElementById('btn-roll-main'),
    btnRollSub: document.getElementById('btn-roll-sub'),
    logList: document.getElementById('game-log-list'),

    modalBackdrop: document.getElementById('modal-backdrop'),
    modalCard: document.getElementById('modal-card'),
    modalHeader: document.getElementById('modal-header'),
    modalIcon: document.getElementById('modal-icon'),
    modalKicker: document.getElementById('modal-kicker'),
    modalTitle: document.getElementById('modal-title'),
    btnModalClose: document.getElementById('btn-modal-close'),
    modalBody: document.getElementById('modal-body'),
    modalFooter: document.getElementById('modal-footer'),

    toast: document.getElementById('toast'),
    confettiCanvas: document.getElementById('confetti-canvas')
  };

  let tileElements = [];
  let tokenElements = [];
  let activeModalResolve = null;

  // ================= UTILS =================
  function wait(ms) {
    const scaled = Math.max(40, Math.round(ms / prefs.speed));
    return new Promise((resolve) => setTimeout(resolve, scaled));
  }

  function showToast(msg, duration = 2600) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, duration);
  }

  function showSplash(icon, title, sub, duration = 1250) {
    el.centerSplashIcon.textContent = icon;
    el.centerSplashTitle.textContent = title;
    el.centerSplashSub.textContent = sub || '';
    el.centerSplash.classList.remove('hidden');
    clearTimeout(splashTimer);
    splashTimer = setTimeout(() => {
      el.centerSplash.classList.add('hidden');
    }, Math.max(550, Math.round(duration / prefs.speed)));
  }

  function formatMoney(val) {
    return `${val}만`;
  }

  // ================= STORAGE =================
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.sfxEnabled === 'boolean') prefs.sfxEnabled = parsed.sfxEnabled;
      if (typeof parsed.ttsEnabled === 'boolean') prefs.ttsEnabled = parsed.ttsEnabled;
      if (parsed.speed === 1 || parsed.speed === 2) prefs.speed = parsed.speed;
      if (parsed.screen === 'lobby' || parsed.screen === 'game') prefs.screen = parsed.screen;
      if ([2, 3, 4].includes(parsed.playerCount)) prefs.playerCount = parsed.playerCount;
      if (parsed.mode === 'speed20' || parsed.mode === 'endless') prefs.mode = parsed.mode;
      if (Array.isArray(parsed.slots) && parsed.slots.length === 4) {
        prefs.slots = parsed.slots.map((s, i) => ({
          name: String(s.name || DEFAULT_SLOTS[i].name).slice(0, 10),
          charId: Data.CHARACTERS.some((c) => c.id === s.charId) ? s.charId : DEFAULT_SLOTS[i].charId,
          type: ['human', 'ai_easy', 'ai_normal'].includes(s.type) ? s.type : DEFAULT_SLOTS[i].type
        }));
      }
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  function saveMatch() {
    if (!state) return;
    try {
      // Infinity 직렬화 안전 처리
      const snapshot = {
        ...state,
        maxTurns: Number.isFinite(state.maxTurns) ? state.maxTurns : null
      };
      localStorage.setItem(STORAGE_GAME_KEY, JSON.stringify(snapshot));
    } catch (_) {}
  }

  function loadMatch() {
    try {
      const raw = localStorage.getItem(STORAGE_GAME_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.players) || !Array.isArray(parsed.ownership) || parsed.ownership.length !== 40) {
        return null;
      }
      parsed.maxTurns = parsed.maxTurns === null ? Infinity : parsed.maxTurns;
      if (parsed.phase !== 'gameover') parsed.phase = 'ready';
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function clearSavedMatch() {
    try {
      localStorage.removeItem(STORAGE_GAME_KEY);
    } catch (_) {}
  }

  // ================= CONFETTI =================
  let confettiParticles = [];
  let confettiRunning = false;

  function launchConfetti(count = 70) {
    const canvas = el.confettiCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#fde047'];
    for (let i = 0; i < count; i++) {
      confettiParticles.push({
        x: canvas.width * (0.2 + Math.random() * 0.6),
        y: canvas.height * 0.35,
        vx: (Math.random() - 0.5) * 14,
        vy: -4 - Math.random() * 11,
        size: 6 + Math.random() * 7,
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 14,
        color: colors[i % colors.length],
        life: 75 + Math.random() * 55
      });
    }
    if (!confettiRunning) {
      confettiRunning = true;
      requestAnimationFrame(stepConfetti);
    }
  }

  function stepConfetti() {
    const canvas = el.confettiCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    confettiParticles = confettiParticles.filter((p) => p.life > 0);
    for (const p of confettiParticles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.34;
      p.rot += p.vrot;
      p.life -= 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.min(1, p.life / 25);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    if (confettiParticles.length > 0) {
      requestAnimationFrame(stepConfetti);
    } else {
      confettiRunning = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  // ================= DICE RENDERING =================
  function renderDieFace(dieEl, value) {
    const v = Math.min(6, Math.max(1, value || 1));
    dieEl.dataset.value = String(v);
    const activeCells = new Set(PIP_LAYOUTS[v]);
    let html = '';
    for (let i = 0; i < 9; i++) {
      if (activeCells.has(i)) {
        html += `<span class="die-pip ${v === 1 ? 'red' : ''}"></span>`;
      } else {
        html += '<span></span>';
      }
    }
    dieEl.innerHTML = html;
  }

  // ================= MODAL SYSTEM =================
  function openModal({ icon, kicker, title, accent, bodyHtml, buttons, closable = false, onMount }) {
    return new Promise((resolve) => {
      activeModalResolve = resolve;
      el.modalIcon.textContent = icon || '🎲';
      el.modalKicker.textContent = kicker || '';
      el.modalTitle.textContent = title || '';
      el.modalHeader.style.setProperty('--modal-accent', accent || 'linear-gradient(135deg, #0284c7, #2563eb)');
      el.btnModalClose.classList.toggle('hidden', !closable);
      el.modalBody.innerHTML = bodyHtml || '';
      el.modalFooter.innerHTML = '';

      (buttons || []).forEach((btnDef) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `btn ${btnDef.className || 'btn-sky'}`;
        b.innerHTML = btnDef.label;
        if (btnDef.disabled) b.disabled = true;
        if (btnDef.id) b.id = btnDef.id;
        b.addEventListener('click', () => {
          Sound.playSfx('click');
          if (typeof btnDef.onClick === 'function') {
            const res = btnDef.onClick();
            if (res === false) return; // keep modal open
          }
          closeModal(btnDef.value);
        });
        el.modalFooter.appendChild(b);
      });

      el.modalBackdrop.classList.remove('hidden');
      if (typeof onMount === 'function') onMount(el.modalBody, el.modalFooter, closeModal);
    });
  }

  function closeModal(result = null) {
    el.modalBackdrop.classList.add('hidden');
    if (activeModalResolve) {
      const fn = activeModalResolve;
      activeModalResolve = null;
      fn(result);
    }
  }

  el.btnModalClose.addEventListener('click', () => {
    Sound.playSfx('click');
    closeModal(null);
  });

  // ================= LOBBY =================
  function renderLobby() {
    // Segmented buttons
    el.playerCountGroup.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.count) === prefs.playerCount);
    });
    el.gameModeGroup.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === prefs.mode);
    });

    // Saved match banner
    const saved = loadMatch();
    if (saved && !saved.winner) {
      el.resumeBanner.classList.remove('hidden');
      const turnText = saved.mode === 'speed20' ? `${saved.round} / ${saved.maxTurns}턴` : `${saved.round}턴 (무한전)`;
      const names = saved.players.map((p) => `${p.emoji}${p.name}`).join(' · ');
      el.resumeMeta.textContent = `${turnText} · ${names}`;
    } else {
      el.resumeBanner.classList.add('hidden');
    }

    // Player slots
    el.lobbyPlayersGrid.innerHTML = '';
    for (let i = 0; i < prefs.playerCount; i++) {
      const slot = prefs.slots[i];
      const char = Data.CHARACTERS.find((c) => c.id === slot.charId) || Data.CHARACTERS[i];
      const card = document.createElement('div');
      card.className = 'lobby-slot';
      card.style.setProperty('--slot-color', char.color);
      card.style.setProperty('--slot-light', char.light);
      card.innerHTML = `
        <div class="slot-top">
          <button type="button" class="slot-avatar-btn" title="클릭해서 캐릭터 변경" data-slot="${i}">${char.emoji}</button>
          <div class="slot-name-wrap">
            <input type="text" class="slot-name-input" maxlength="10" value="${slot.name}" data-slot="${i}" aria-label="플레이어 ${i + 1} 이름" />
            <span class="slot-char-hint">${char.title} (아이콘 탭 변경)</span>
          </div>
        </div>
        <div class="slot-type-row">
          <button type="button" class="slot-type-btn ${slot.type === 'human' ? 'active' : ''}" data-slot="${i}" data-type="human">👤 사람</button>
          <button type="button" class="slot-type-btn ${slot.type === 'ai_easy' ? 'active' : ''}" data-slot="${i}" data-type="ai_easy">🤖 AI 쉬움</button>
          <button type="button" class="slot-type-btn ${slot.type === 'ai_normal' ? 'active' : ''}" data-slot="${i}" data-type="ai_normal">🧠 AI 보통</button>
        </div>
      `;
      el.lobbyPlayersGrid.appendChild(card);
    }

    el.lobbyPlayersGrid.querySelectorAll('.slot-avatar-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        Sound.playSfx('click');
        const idx = Number(btn.dataset.slot);
        const curCharIdx = Data.CHARACTERS.findIndex((c) => c.id === prefs.slots[idx].charId);
        const nextChar = Data.CHARACTERS[(curCharIdx + 1) % Data.CHARACTERS.length];
        const prevChar = Data.CHARACTERS[curCharIdx];
        prefs.slots[idx].charId = nextChar.id;
        // 기본 캐릭터 이름이면 새 캐릭터 이름으로 자동 업데이트
        if (!prefs.slots[idx].name || (prevChar && prefs.slots[idx].name === prevChar.name)) {
          prefs.slots[idx].name = nextChar.name;
        }
        savePrefs();
        renderLobby();
      });
    });

    el.lobbyPlayersGrid.querySelectorAll('.slot-name-input').forEach((input) => {
      input.addEventListener('input', () => {
        const idx = Number(input.dataset.slot);
        prefs.slots[idx].name = input.value.slice(0, 10);
        savePrefs();
      });
    });

    el.lobbyPlayersGrid.querySelectorAll('.slot-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        Sound.playSfx('click');
        const idx = Number(btn.dataset.slot);
        prefs.slots[idx].type = btn.dataset.type;
        // 최소 1명은 사람이어도 되고 전부 AI 관전도 가능!
        savePrefs();
        renderLobby();
      });
    });
  }

  function showLobbyScreen() {
    clearTimeout(aiTimer);
    Sound.stopSpeech();
    prefs.screen = 'lobby';
    savePrefs();
    el.gameScreen.classList.add('hidden');
    el.lobbyScreen.classList.remove('hidden');
    renderLobby();
  }

  function showGameScreen() {
    prefs.screen = 'game';
    savePrefs();
    el.lobbyScreen.classList.add('hidden');
    el.gameScreen.classList.remove('hidden');
    buildBoardDom();
    renderAll();
    requestAnimationFrame(() => positionTokens());
  }

  // ================= BOARD DOM & RENDER =================
  function buildBoardDom() {
    // 기존 타일 제거 (center와 tokens-layer 유지)
    el.boardGrid.querySelectorAll('.tile').forEach((n) => n.remove());
    tileElements = [];

    Data.BOARD_TILES.forEach((tile) => {
      const div = document.createElement('div');
      div.className = `tile tile-${tile.type}${tile.corner ? ' tile-corner' : ''}${tile.isFlagship ? ' tile-flagship' : ''}`;
      div.style.gridRow = String(tile.row);
      div.style.gridColumn = String(tile.col);
      div.dataset.index = String(tile.index);
      if (tile.type === 'city') {
        const grp = Data.COLOR_GROUPS[tile.group];
        div.style.setProperty('--group-color', grp.color);
      }
      div.addEventListener('click', () => onTileClicked(tile.index));
      el.boardGrid.insertBefore(div, el.tokensLayer);
      tileElements.push(div);
    });

    // 토큰 생성
    el.tokensLayer.innerHTML = '';
    tokenElements = state.players.map((p) => {
      const tok = document.createElement('div');
      tok.className = 'player-token';
      tok.style.setProperty('--p-color', p.color);
      tok.textContent = p.emoji;
      el.tokensLayer.appendChild(tok);
      return tok;
    });
  }

  function getBuildingIcons(level) {
    if (level <= 0) return '';
    if (level === 1) return '🏠';
    if (level === 2) return '🏠🏢';
    if (level === 3) return '🏠🏢🏨';
    return '👑🏛️';
  }

  function renderBoardTiles() {
    if (!state || !tileElements.length) return;
    const curPlayer = state.players[state.turnIndex];

    Data.BOARD_TILES.forEach((tile, idx) => {
      const div = tileElements[idx];
      const own = state.ownership[idx];
      const owner = own.ownerId !== null ? state.players[own.ownerId] : null;
      const tollInfo = Engine.getTileToll(state, idx);

      div.classList.toggle('owned', Boolean(owner));
      div.classList.toggle('has-landmark', Boolean(owner && own.level === 4));
      div.classList.toggle('active-landed', !curPlayer.bankrupt && curPlayer.pos === idx);

      if (owner) {
        div.style.setProperty('--owner-color', owner.color);
        div.style.setProperty('--owner-light', owner.light);
      } else {
        div.style.removeProperty('--owner-color');
        div.style.removeProperty('--owner-light');
      }

      // 선택 모드 강조 (우주여행 / 축제 개최)
      let isSelectable = false;
      if (state.phase === 'space_select' && idx !== 30) {
        isSelectable = true;
      } else if (state.phase === 'festival_select' && own.ownerId === state.turnIndex) {
        isSelectable = true;
      }
      div.classList.toggle('selectable-target', isSelectable);

      if (tile.corner) {
        const subMap = {
          start: '+20만',
          island: '3턴 휴식',
          welfare_receive: `${state.welfareFund}만`,
          space: '원하는 칸!'
        };
        div.innerHTML = `
          <span class="tile-corner-icon">${tile.icon}</span>
          <span class="tile-name">${tile.shortName}</span>
          <span class="tile-sub">${subMap[tile.type] || ''}</span>
        `;
        return;
      }

      if (tile.type === 'key' || tile.type === 'welfare_pay') {
        div.innerHTML = `
          <div class="tile-ribbon">${tile.type === 'key' ? '🔑 행운' : '💝 기부'}</div>
          <div class="tile-body">
            <span class="tile-name">${tile.shortName}</span>
          </div>
          <div class="tile-price">${tile.type === 'key' ? '카드' : '-15만'}</div>
        `;
        return;
      }

      // City or Tourist
      const badges = [];
      if (own.festival > 1) badges.push(`<span class="tile-festival-badge">🎪×${own.festival}</span>`);
      if (tollInfo.colorMonopoly) badges.push('<span class="tile-monopoly-star" title="컬러 독점 2배!">⭐</span>');

      const ribbonContent = tile.type === 'city'
        ? (own.level > 0 ? `<span class="tile-buildings">${getBuildingIcons(own.level)}</span>` : `<span>${tile.flag}</span>`)
        : `<span>${tile.icon}</span>`;

      const bottomLabel = owner
        ? `${tollInfo.total}만`
        : `${tile.price}만`;

      div.innerHTML = `
        ${badges.join('')}
        <div class="tile-ribbon">${ribbonContent}</div>
        <div class="tile-body">
          ${tile.type === 'city' && own.level === 4 ? `<span class="tile-flag">${tile.landmarkIcon}</span>` : ''}
          <span class="tile-name">${tile.shortName}</span>
        </div>
        <div class="tile-price">${bottomLabel}</div>
      `;
    });
  }

  function positionTokens(hoppingPlayerId = null) {
    if (!state || !tileElements.length || !tokenElements.length) return;
    // 같은 칸에 있는 플레이어 그룹핑
    const buckets = new Map();
    state.players.forEach((p) => {
      if (p.bankrupt) return;
      if (!buckets.has(p.pos)) buckets.set(p.pos, []);
      buckets.get(p.pos).push(p.id);
    });

    const offsets = [
      { dx: -0.22, dy: -0.18 },
      { dx: 0.22, dy: -0.18 },
      { dx: -0.22, dy: 0.2 },
      { dx: 0.22, dy: 0.2 }
    ];

    state.players.forEach((p, idx) => {
      const tok = tokenElements[idx];
      if (!tok) return;
      tok.classList.toggle('bankrupt', p.bankrupt);
      tok.classList.toggle('is-active', idx === state.turnIndex && !p.bankrupt);
      if (p.bankrupt) return;

      const tileEl = tileElements[p.pos];
      if (!tileEl) return;
      const group = buckets.get(p.pos) || [p.id];
      const slot = group.indexOf(p.id);
      const cx = tileEl.offsetLeft + tileEl.offsetWidth / 2;
      const cy = tileEl.offsetTop + tileEl.offsetHeight / 2;
      let ox = 0;
      let oy = 0;
      if (group.length > 1) {
        const off = offsets[slot % offsets.length];
        ox = tileEl.offsetWidth * off.dx;
        oy = tileEl.offsetHeight * off.dy;
      }
      tok.style.left = `${cx + ox}px`;
      tok.style.top = `${cy + oy}px`;

      if (hoppingPlayerId === p.id) {
        tok.classList.remove('hopping');
        void tok.offsetWidth;
        tok.classList.add('hopping');
      }
    });
  }

  function renderPlayersHud() {
    if (!state) return;
    const roundLabel = state.mode === 'speed20'
      ? `${Math.min(state.round, state.maxTurns)} / ${state.maxTurns}턴`
      : `${state.round}턴 · 무한`;
    el.desktopRoundPill.textContent = roundLabel;
    el.mobileRoundPill.textContent = roundLabel;

    el.welfareAmount.textContent = formatMoney(state.welfareFund);
    el.keyDeckCount.textContent = `${state.keyDeck.length}장`;

    // Desktop Sidebar Cards
    el.playersPanel.innerHTML = '';
    el.mobilePlayersStrip.innerHTML = '';

    state.players.forEach((p, idx) => {
      const isActive = idx === state.turnIndex && !p.bankrupt;
      const netWorth = Engine.getPlayerNetWorth(state, p.id);
      const tileCount = Engine.getPlayerOwnedTiles(state, p.id).length;
      const colorMon = Engine.getColorMonopolyGroups(state, p.id).length;
      const tourists = Engine.getTouristCount(state, p.id);

      const badges = [];
      if (p.islandTurns > 0) badges.push(`<span class="mini-badge warn">🏝️${p.islandTurns}턴</span>`);
      if (p.spaceReady) badges.push('<span class="mini-badge magic">🚀우주</span>');
      if (p.escapeCards > 0) badges.push(`<span class="mini-badge">🗝️${p.escapeCards}</span>`);
      if (p.angelCards > 0) badges.push(`<span class="mini-badge">😇${p.angelCards}</span>`);
      if (colorMon > 0) badges.push(`<span class="mini-badge warn">🎨${colorMon}/3</span>`);
      if (tourists > 0) badges.push(`<span class="mini-badge">🏝️${tourists}/4</span>`);

      const typeTag = p.type === 'human' ? '' : `<span class="p-tag">${p.type === 'ai_easy' ? 'AI쉬움' : 'AI'}</span>`;

      const card = document.createElement('div');
      card.className = `player-card${isActive ? ' active' : ''}${p.bankrupt ? ' bankrupt' : ''}`;
      card.style.setProperty('--p-color', p.color);
      card.style.setProperty('--p-light', p.light);
      card.innerHTML = `
        <div class="p-avatar">
          ${p.emoji}
          ${isActive ? '<span class="p-turn-crown">👑</span>' : ''}
        </div>
        <div class="p-main">
          <div class="p-row-top">
            <span class="p-name">${p.name} ${typeTag}</span>
            <span class="p-cash">${p.bankrupt ? '파산' : formatMoney(p.cash)}</span>
          </div>
          <div class="p-row-bot">
            <span>자산 ${formatMoney(netWorth)} · 땅 ${tileCount}</span>
            <span class="p-badges">${badges.join('')}</span>
          </div>
        </div>
      `;
      el.playersPanel.appendChild(card);

      // Mobile Mini Pill
      const pill = document.createElement('div');
      pill.className = `m-player-pill${isActive ? ' active' : ''}${p.bankrupt ? ' bankrupt' : ''}`;
      pill.style.setProperty('--p-color', p.color);
      pill.style.setProperty('--p-light', p.light);
      pill.innerHTML = `
        <div class="m-p-top">${p.emoji} <span>${p.name}</span></div>
        <div class="m-p-cash">${p.bankrupt ? '파산' : formatMoney(p.cash)}</div>
      `;
      el.mobilePlayersStrip.appendChild(pill);
    });
  }

  function renderTurnAndControls() {
    if (!state) return;
    const p = state.players[state.turnIndex];
    el.turnBanner.style.setProperty('--turn-color', p.color);
    el.turnBannerEmoji.textContent = p.emoji;

    if (state.phase === 'gameover' && state.winner) {
      const w = state.players[state.winner.playerId];
      el.turnBannerEmoji.textContent = '🏆';
      el.turnBannerText.textContent = `${w.name} 우승!`;
    } else if (state.phase === 'space_select') {
      el.turnBannerText.textContent = `${p.name} 우주여행 선택!`;
    } else if (state.phase === 'festival_select') {
      el.turnBannerText.textContent = `${p.name} 축제 도시 선택!`;
    } else {
      el.turnBannerText.textContent = `${p.name}의 차례!`;
    }

    // Center bottom prompt
    if (state.phase === 'space_select') {
      el.centerBottomBar.classList.add('select-mode');
      el.centerTipText.textContent = '🚀 보드에서 로켓을 타고 날아갈 도시를 터치하세요!';
      el.btnCancelSelect.classList.add('hidden');
    } else if (state.phase === 'festival_select') {
      el.centerBottomBar.classList.add('select-mode');
      el.centerTipText.textContent = '🎪 축제를 열 내 도시를 터치하세요! (통행료 배수 업!)';
      el.btnCancelSelect.classList.remove('hidden');
    } else {
      el.centerBottomBar.classList.remove('select-mode');
      el.centerTipText.textContent = '💡 도시 칸을 누르면 통행료·랜드마크 증서를 확인할 수 있어요!';
      el.btnCancelSelect.classList.add('hidden');
    }

    // Roll button & Odd/Even availability
    const isHumanReady = !busy && state.phase === 'ready' && !Engine.isPlayerAI(p) && !p.bankrupt;
    el.btnRoll.disabled = !isHumanReady;

    if (state.phase === 'gameover') {
      el.btnRollMain.textContent = '게임 종료';
      el.btnRollSub.textContent = '축하합니다!';
    } else if (Engine.isPlayerAI(p)) {
      el.btnRollMain.textContent = `${p.name} 생각 중...`;
      el.btnRollSub.textContent = 'AI가 차례를 진행하고 있어요';
    } else if (state.phase === 'space_select') {
      el.btnRollMain.textContent = '🚀 목적지 터치!';
      el.btnRollSub.textContent = '보드에서 원하는 칸을 고르세요';
    } else if (state.phase === 'festival_select') {
      el.btnRollMain.textContent = '🎪 축제 도시 터치!';
      el.btnRollSub.textContent = '내 도시 중 하나를 고르세요';
    } else if (p.islandTurns > 0) {
      el.btnRollMain.textContent = '🌴 무인도 탈출 도전!';
      el.btnRollSub.textContent = `남은 휴식 ${p.islandTurns}턴 · 더블이면 탈출!`;
    } else {
      el.btnRollMain.textContent = armedOddEven
        ? `주사위 굴리기! (${armedOddEven === 'odd' ? '홀수' : '짝수'} 장착)`
        : '주사위 굴리기!';
      el.btnRollSub.textContent = '탭하거나 꾹 눌러 파워 조절';
    }

    // Odd/Even item UI
    el.oddevenCount.textContent = `×${p.oddEvenItems}`;
    const canOddEven = isHumanReady && p.oddEvenItems > 0 && p.islandTurns === 0;
    el.btnPickOdd.disabled = !canOddEven;
    el.btnPickEven.disabled = !canOddEven;
    el.btnPickOdd.classList.toggle('armed', armedOddEven === 'odd' && canOddEven);
    el.btnPickEven.classList.toggle('armed', armedOddEven === 'even' && canOddEven);
  }

  function renderLogs() {
    if (!state) return;
    el.logList.innerHTML = state.logs
      .slice(0, 12)
      .map((item) => `<li class="log-item tone-${item.tone || 'info'}">${item.text}</li>`)
      .join('');
  }

  function syncToolbarIcons() {
    document.querySelectorAll('[data-action="toggle-sfx"]').forEach((b) => {
      b.textContent = prefs.sfxEnabled ? '🔊' : '🔇';
      b.classList.toggle('off', !prefs.sfxEnabled);
    });
    document.querySelectorAll('[data-action="toggle-tts"]').forEach((b) => {
      b.textContent = prefs.ttsEnabled ? '🗣️' : '🤫';
      b.classList.toggle('off', !prefs.ttsEnabled);
    });
    document.querySelectorAll('[data-action="toggle-speed"]').forEach((b) => {
      b.textContent = `${prefs.speed}x`;
    });
  }

  function renderAll() {
    renderBoardTiles();
    renderPlayersHud();
    renderTurnAndControls();
    renderLogs();
    syncToolbarIcons();
    renderDieFace(el.die1, state.lastDice[0]);
    renderDieFace(el.die2, state.lastDice[1]);
  }

  // ================= TURN LIFECYCLE =================
  function startNewGame() {
    const selectedSlots = prefs.slots.slice(0, prefs.playerCount);
    state = Engine.createGame({
      mode: prefs.mode,
      players: selectedSlots
    });
    busy = false;
    armedOddEven = null;
    saveMatch();
    showGameScreen();
    Sound.playSfx('win');
    const first = state.players[0];
    Sound.speakKorean(`신나는 부루마불 세계여행을 시작합니다! ${first.name}님부터 주사위를 굴려주세요!`);
    scheduleTurnStart();
  }

  function resumeSavedGame() {
    const saved = loadMatch();
    if (!saved) return;
    state = saved;
    busy = false;
    armedOddEven = null;
    showGameScreen();
    showToast('💾 이전 세계여행을 이어서 시작합니다!');
    scheduleTurnStart();
  }

  function scheduleTurnStart() {
    clearTimeout(aiTimer);
    if (!state || state.phase === 'gameover') return;
    const p = state.players[state.turnIndex];
    if (p.bankrupt) {
      finishCurrentTurn(false);
      return;
    }

    // 1. 우주여행 대기 상태!
    if (p.spaceReady) {
      p.spaceReady = false;
      handleSpaceTravelTurn(p);
      return;
    }

    // 2. 무인도 대기 상태!
    if (p.islandTurns > 0) {
      handleIslandTurn(p);
      return;
    }

    state.phase = 'ready';
    renderAll();
    saveMatch();

    if (Engine.isPlayerAI(p)) {
      aiTimer = setTimeout(() => {
        if (!state || state.phase !== 'ready' || busy) return;
        const zone = ['low', 'mid', 'high'][Math.floor(Math.random() * 3)];
        executeDiceRoll(zone, null);
      }, Math.round(700 / prefs.speed));
    }
  }

  async function handleSpaceTravelTurn(p) {
    busy = true;
    // 컬럼비아호(32) 소유주가 다른 사람이면 탑승료 20만 지불
    const colOwnerId = state.ownership[32].ownerId;
    if (colOwnerId !== null && colOwnerId !== p.id && !state.players[colOwnerId].bankrupt) {
      const colOwner = state.players[colOwnerId];
      showToast(`🛸 컬럼비아호 주인 ${colOwner.name}님에게 우주탑승료 ${Data.SPACE_FEE}만 원!`);
      await payMoneyWithCheck(p, Data.SPACE_FEE, colOwnerId, '우주여행 탑승료');
      if (p.bankrupt || state.winner) {
        busy = false;
        finishCurrentTurn(false);
        return;
      }
    }

    state.phase = 'space_select';
    busy = false;
    renderAll();
    Sound.playSfx('rocket');
    Sound.speakKorean(`${p.name}님, 우주여행 출발! 가고 싶은 도시를 선택하세요!`);

    if (Engine.isPlayerAI(p)) {
      busy = true;
      await wait(850);
      const target = Engine.chooseAiSpaceTarget(state, p.id);
      await launchSpaceRocketTo(p, target);
    }
  }

  async function launchSpaceRocketTo(p, targetIndex) {
    busy = true;
    state.phase = 'moving';
    renderAll();
    const targetTile = Data.BOARD_TILES[targetIndex];
    const info = Engine.computeTeleportPath(p.pos, targetIndex, true);
    Sound.playSfx('rocket');
    showSplash('🚀', '로켓 발사!', `${targetTile.name}(으)로 날아가요!`, 1100);
    Engine.addLog(state, `🚀 ${p.emoji} ${p.name}님이 우주여행으로 ${targetTile.name}(으)로 이동!`, 'info');

    if (info.passedStart) {
      p.cash += Data.START_SALARY;
      p.laps += 1;
      Sound.playSfx('coin');
      Engine.addLog(state, `🏁 ${p.name}님 출발 통과! 월급 +${Data.START_SALARY}만 원!`, 'buy');
    }

    p.pos = targetIndex;
    renderAll();
    positionTokens(p.id);
    await wait(650);
    await resolveTileLanding(p, targetIndex, false);
  }

  async function handleIslandTurn(p) {
    busy = true;
    renderAll();

    if (Engine.isPlayerAI(p)) {
      await wait(650);
      if (p.escapeCards > 0) {
        p.escapeCards -= 1;
        p.islandTurns = 0;
        Engine.addLog(state, `🗝️ ${p.name}님이 무인도 탈출권으로 즉시 탈출!`, 'buy');
        Sound.playSfx('key');
        showSplash('🗝️', '탈출권 사용!', `${p.name}님 무인도 탈출!`, 1000);
        busy = false;
        await wait(700);
        executeDiceRoll('mid', null);
        return;
      }
      if (p.cash >= Data.ISLAND_BAIL + 80) {
        p.cash -= Data.ISLAND_BAIL;
        p.islandTurns = 0;
        Engine.addLog(state, `🛥️ ${p.name}님이 ${Data.ISLAND_BAIL}만 원을 내고 보트로 탈출!`, 'info');
        Sound.playSfx('coin');
        busy = false;
        await wait(550);
        executeDiceRoll('mid', null);
        return;
      }
      // 더블 도전!
      busy = false;
      executeDiceRoll(null, null, true);
      return;
    }

    // Human player: show Island choice modal
    const buttons = [];
    if (p.escapeCards > 0) {
      buttons.push({ label: `🗝️ 탈출권 사용 (${p.escapeCards}장)`, value: 'card', className: 'btn-amber' });
    }
    if (p.cash >= Data.ISLAND_BAIL) {
      buttons.push({ label: `🛥️ ${Data.ISLAND_BAIL}만 원 내고 탈출`, value: 'pay', className: 'btn-emerald' });
    }
    buttons.push({ label: '🎲 더블로 탈출 도전!', value: 'roll', className: 'btn-sky' });

    const choice = await openModal({
      icon: '🌴',
      kicker: '무인도 휴식 중',
      title: `${p.emoji} ${p.name}님, 탈출 방법을 골라요!`,
      accent: 'linear-gradient(135deg, #f59e0b, #ea580c)',
      bodyHtml: `
        <div class="deed-summary">
          <span>남은 휴식 턴</span>
          <strong>${p.islandTurns}턴</strong>
        </div>
        <p style="margin:0; font-size:0.9rem; color:#475569; line-height:1.5;">
          주사위 두 개가 같은 숫자(<strong>더블</strong>)가 나오면 무료로 바로 탈출해서 이동해요!
        </p>
      `,
      buttons
    });

    if (choice === 'card' && p.escapeCards > 0) {
      p.escapeCards -= 1;
      p.islandTurns = 0;
      Sound.playSfx('key');
      Engine.addLog(state, `🗝️ ${p.name}님이 무인도 탈출권을 사용해 탈출!`, 'buy');
      showSplash('🗝️', '탈출 성공!', '이제 주사위를 굴려요!', 1000);
      busy = false;
      state.phase = 'ready';
      renderAll();
      return;
    }

    if (choice === 'pay' && p.cash >= Data.ISLAND_BAIL) {
      p.cash -= Data.ISLAND_BAIL;
      p.islandTurns = 0;
      Sound.playSfx('coin');
      Engine.addLog(state, `🛥️ ${p.name}님이 ${Data.ISLAND_BAIL}만 원으로 무인도 탈출!`, 'info');
      showSplash('🛥️', '보트 탑승!', '이제 주사위를 굴려요!', 1000);
      busy = false;
      state.phase = 'ready';
      renderAll();
      return;
    }

    // 더블 도전!
    busy = false;
    executeDiceRoll(null, null, true);
  }

  // ================= DICE ROLL & MOVEMENT =================
  async function executeDiceRoll(gaugeZone = null, oddEvenOverride = null, isIslandAttempt = false) {
    if (!state || busy || state.phase === 'gameover') return;
    const p = state.players[state.turnIndex];
    if (p.bankrupt) return;

    busy = true;
    state.phase = 'rolling';
    const useOddEven = oddEvenOverride !== null ? oddEvenOverride : armedOddEven;
    armedOddEven = null;
    renderTurnAndControls();

    // Tumble animation
    el.die1.classList.add('rolling');
    el.die2.classList.add('rolling');
    el.diceResultPill.classList.add('hidden');
    Sound.playSfx('dice');

    const rollTicks = 6;
    for (let i = 0; i < rollTicks; i++) {
      renderDieFace(el.die1, 1 + Math.floor(Math.random() * 6));
      renderDieFace(el.die2, 1 + Math.floor(Math.random() * 6));
      await wait(75);
    }

    const res = Engine.rollDice(state, {
      gaugeZone,
      oddEvenChoice: isIslandAttempt ? null : useOddEven
    });

    el.die1.classList.remove('rolling');
    el.die2.classList.remove('rolling');
    renderDieFace(el.die1, res.d1);
    renderDieFace(el.die2, res.d2);
    el.die1.classList.add('pop');
    el.die2.classList.add('pop');
    setTimeout(() => {
      el.die1.classList.remove('pop');
      el.die2.classList.remove('pop');
    }, 350);

    el.diceResultPill.textContent = res.isDouble
      ? `✨ ${res.d1} + ${res.d2} = ${res.sum} DOUBLE!`
      : `🎲 ${res.d1} + ${res.d2} = ${res.sum}`;
    el.diceResultPill.classList.toggle('is-double', res.isDouble);
    el.diceResultPill.classList.remove('hidden');

    // 무인도 탈출 판정
    if (isIslandAttempt || p.islandTurns > 0) {
      if (res.isDouble) {
        p.islandTurns = 0;
        Sound.playSfx('double');
        showSplash('🎉', '더블 탈출 성공!', `${res.sum}칸 전진합니다!`, 1100);
        Sound.speakKorean(`${p.name}님, 더블로 무인도 탈출 성공!`);
        Engine.addLog(state, `🎉 ${p.name}님이 더블(${res.d1}+${res.d2})로 무인도 탈출!`, 'buy');
        await wait(650);
        // 무인도 더블 탈출은 추가 턴 없음 (원작 규칙)
        await movePlayerBySteps(p, res.sum, false);
        return;
      } else {
        p.islandTurns = Math.max(0, p.islandTurns - 1);
        Sound.playSfx('island');
        showSplash('🌴', '탈출 실패!', p.islandTurns > 0 ? `남은 휴식 ${p.islandTurns}턴` : '다음 턴에 탈출!', 1000);
        Engine.addLog(state, `🌴 ${p.name}님 무인도 휴식 (${res.d1}+${res.d2}, 남은 ${p.islandTurns}턴)`, 'warn');
        await wait(900);
        busy = false;
        finishCurrentTurn(false);
        return;
      }
    }

    // 일반 주사위 더블 판정
    let extraTurn = false;
    if (res.isDouble) {
      p.doubleStreak += 1;
      if (p.doubleStreak >= 3) {
        p.doubleStreak = 0;
        p.pos = 10;
        p.islandTurns = 3;
        Sound.playSfx('island');
        showSplash('🌪️', '3연속 더블!', '과속으로 무인도 직행!', 1300);
        Sound.speakKorean(`어머나! ${p.name}님 3연속 더블로 무인도에 갇혔어요!`);
        Engine.addLog(state, `🌪️ ${p.name}님 3연속 더블로 무인도 직행!`, 'danger');
        renderAll();
        positionTokens(p.id);
        await wait(1100);
        busy = false;
        finishCurrentTurn(false);
        return;
      }
      extraTurn = true;
      Sound.playSfx('double');
      showSplash('✨', 'DOUBLE!', '이번 턴 끝나고 한 번 더!', 900);
    } else {
      p.doubleStreak = 0;
    }

    await wait(420);
    await movePlayerBySteps(p, res.sum, extraTurn);
  }

  async function movePlayerBySteps(p, steps, extraTurn) {
    state.phase = 'moving';
    const { path, destination } = Engine.computeMovePath(p.pos, steps);

    for (let i = 0; i < path.length; i++) {
      const nextTile = path[i];
      p.pos = nextTile;
      Sound.playSfx('hop', { step: i });
      positionTokens(p.id);

      if (steps > 0 && nextTile === 0) {
        p.cash += Data.START_SALARY;
        p.laps += 1;
        Sound.playSfx('coin');
        Engine.addLog(state, `🏁 ${p.emoji} ${p.name}님 출발 통과! 월급 +${Data.START_SALARY}만 원`, 'buy');
        showSplash('💰', `월급 +${Data.START_SALARY}만!`, `${p.name}님 ${p.laps}바퀴 완주!`, 850);
        renderPlayersHud();
      }
      await wait(185);
    }

    renderBoardTiles();
    await wait(240);
    await resolveTileLanding(p, destination, extraTurn);
  }

  // ================= TILE LANDING RESOLUTION =================
  async function resolveTileLanding(p, tileIndex, extraTurn) {
    state.phase = 'action';
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];

    // 1. 출발
    if (tile.type === 'start') {
      Sound.playSfx('coin');
      Sound.speakKorean(`${p.name}님 출발지 도착! 월급 이십만 원을 받았어요!`);
      await wait(450);
      busy = false;
      finishCurrentTurn(extraTurn);
      return;
    }

    // 2. 무인도
    if (tile.type === 'island') {
      p.islandTurns = 3;
      Sound.playSfx('island');
      showSplash('🌴', '무인도 표류!', '3턴 동안 쉬어가요', 1100);
      Sound.speakKorean(`${p.name}님, 무인도에 갇혔어요!`);
      Engine.addLog(state, `🌴 ${p.emoji} ${p.name}님이 무인도에 표류했어요!`, 'warn');
      renderAll();
      await wait(900);
      busy = false;
      finishCurrentTurn(false); // 무인도 도착 시 더블 무효
      return;
    }

    // 3. 우주여행
    if (tile.type === 'space') {
      p.spaceReady = true;
      Sound.playSfx('rocket');
      showSplash('🚀', '우주정거장 도착!', '다음 턴에 원하는 도시로 발사!', 1200);
      Sound.speakKorean(`${p.name}님 우주여행 도착! 다음 차례에 원하는 곳으로 날아갈 수 있어요!`);
      Engine.addLog(state, `🚀 ${p.emoji} ${p.name}님 우주여행 준비 완료!`, 'info');
      renderAll();
      await wait(950);
      busy = false;
      finishCurrentTurn(false); // 우주여행 대기
      return;
    }

    // 4. 사회복지기금 접수처 (38)
    if (tile.type === 'welfare_pay') {
      Sound.playSfx('pay');
      showSplash('💝', '사회복지기금', `${Data.WELFARE_FEE}만 원 기부!`, 950);
      const paid = await payMoneyWithCheck(p, Data.WELFARE_FEE, null, '사회복지기금 기부');
      if (paid) {
        state.welfareFund += Data.WELFARE_FEE;
        Engine.addLog(state, `💝 ${p.name}님이 사회복지기금 ${Data.WELFARE_FEE}만 원 기부! (누적 ${state.welfareFund}만)`, 'info');
      }
      renderAll();
      await wait(650);
      busy = false;
      finishCurrentTurn(extraTurn);
      return;
    }

    // 5. 사회복지기금 수령처 (20)
    if (tile.type === 'welfare_receive') {
      if (state.welfareFund > 0) {
        const bonus = state.welfareFund;
        p.cash += bonus;
        state.welfareFund = 0;
        Sound.playSfx('landmark');
        launchConfetti(45);
        showSplash('🎁', `복지기금 +${bonus}만!`, `${p.name}님 대박 행운!`, 1250);
        Sound.speakKorean(`축하해요! ${p.name}님이 사회복지기금 ${bonus}만 원을 모두 받았어요!`);
        Engine.addLog(state, `🎁 ${p.emoji} ${p.name}님이 사회복지기금 ${bonus}만 원 수령!`, 'landmark');
        renderAll();
        await wait(1000);
        busy = false;
        finishCurrentTurn(extraTurn);
        return;
      } else {
        // 기금이 비어있으면 내 도시 축제 개최 보너스! (보유 도시 없으면 격려금 +10만)
        const owned = Engine.getPlayerOwnedTiles(state, p.id);
        if (owned.length > 0) {
          Sound.playSfx('festival');
          showSplash('🎪', '복지기금 축제 찬스!', '내 도시 1곳에 축제를 열어요!', 1100);
          await triggerFestivalChoice(p, extraTurn);
          return;
        } else {
          p.cash += 10;
          Sound.playSfx('coin');
          showSplash('🎁', '여행 격려금 +10만!', '신나게 세계여행 해요!', 1000);
          Engine.addLog(state, `🎁 ${p.name}님 복지관 격려금 +10만 원!`, 'buy');
          renderAll();
          await wait(750);
          busy = false;
          finishCurrentTurn(extraTurn);
          return;
        }
      }
    }

    // 6. 황금열쇠
    if (tile.type === 'key') {
      await handleGoldenKey(p, extraTurn);
      return;
    }

    // 7. 도시 / 관광지
    if (tile.type === 'city' || tile.type === 'tourist') {
      // 7-A. 빈 땅
      if (own.ownerId === null) {
        await handleBuyOrUpgrade(p, tileIndex, false);
        busy = false;
        finishCurrentTurn(extraTurn);
        return;
      }

      // 7-B. 내 땅
      if (own.ownerId === p.id) {
        const maxLvl = Engine.getMaxBuildableLevel(state, p.id, tileIndex);
        if (tile.type === 'city' && own.level < maxLvl) {
          await handleBuyOrUpgrade(p, tileIndex, true);
        } else {
          showToast(`🏡 내 도시 ${tile.name}에서 편안하게 쉬어가요!`);
          await wait(450);
        }
        busy = false;
        finishCurrentTurn(extraTurn);
        return;
      }

      // 7-C. 상대방 땅!
      const owner = state.players[own.ownerId];
      const tollInfo = Engine.getTileToll(state, tileIndex);

      // 천사 우대권 확인
      let waived = false;
      if (p.angelCards > 0) {
        if (Engine.isPlayerAI(p)) {
          if (tollInfo.total >= 25 || p.cash < tollInfo.total + 30) waived = true;
        } else {
          const useAngel = await openModal({
            icon: '😇',
            kicker: '천사 우대권 발동!',
            title: `${tile.name} 통행료 ${tollInfo.total}만 원!`,
            accent: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
            bodyHtml: `
              <div class="deed-summary">
                <span>주인: ${owner.emoji} ${owner.name}</span>
                <strong style="color:#e11d48;">통행료 ${tollInfo.total}만 원</strong>
              </div>
              <p style="margin:0; font-size:0.92rem; color:#475569;">
                보유 중인 <strong>😇 천사 우대권 (${p.angelCards}장)</strong>을 사용하면 통행료를 무료로 면제받아요!
              </p>
            `,
            buttons: [
              { label: `통행료 내기 (${tollInfo.total}만)`, value: false, className: 'btn-ghost' },
              { label: '😇 우대권으로 무료 통과!', value: true, className: 'btn-purple' }
            ]
          });
          waived = Boolean(useAngel);
        }
      }

      if (waived) {
        p.angelCards -= 1;
        Sound.playSfx('key');
        showSplash('😇', '천사 우대권!', `${tollInfo.total}만 원 무료 통과!`, 1100);
        Sound.speakKorean(`${p.name}님, 천사 우대권으로 통행료를 면제받았어요!`);
        Engine.addLog(state, `😇 ${p.name}님이 천사 우대권으로 ${tile.name} 통행료(${tollInfo.total}만) 면제!`, 'buy');
        renderAll();
        await wait(750);
      } else {
        // 통행료 지불!
        Sound.playSfx('pay');
        const multText = [
          tollInfo.colorMonopoly ? '컬러독점×2' : '',
          tollInfo.festivalMult > 1 ? `축제×${tollInfo.festivalMult}` : ''
        ].filter(Boolean).join(' · ');

        showSplash('💸', `통행료 ${tollInfo.total}만!`, `${owner.emoji} ${owner.name}님에게 지불${multText ? ` (${multText})` : ''}`, 1150);
        Sound.speakKorean(`${p.name}님, ${owner.name}님의 ${tile.name}에 도착! 통행료 ${tollInfo.total}만 원입니다.`);

        const paid = await payMoneyWithCheck(p, tollInfo.total, owner.id, `${tile.name} 통행료`);
        if (paid && !p.bankrupt) {
          owner.stats.tollsEarned += tollInfo.total;
          Engine.addLog(state, `💸 ${p.name}님 → ${owner.name}님 ${tile.name} 통행료 ${tollInfo.total}만 원`, 'warn');
        }
        renderAll();
        await wait(700);
      }

      if (p.bankrupt || state.winner) {
        busy = false;
        finishCurrentTurn(false);
        return;
      }

      // 상대방 일반 도시 인수 기회! (모두의마블 핵심 재미!)
      const takeoverCost = Engine.getTakeoverCost(state, tileIndex);
      if (takeoverCost !== null && p.cash >= takeoverCost) {
        await handleTakeoverPrompt(p, tileIndex, takeoverCost);
      }

      busy = false;
      finishCurrentTurn(extraTurn);
    }
  }

  // ================= BUY / UPGRADE / LANDMARK =================
  async function handleBuyOrUpgrade(p, tileIndex, isUpgrade) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];

    if (Engine.isPlayerAI(p)) {
      await wait(550);
      const lvl = Engine.chooseAiBuildLevel(state, p.id, tileIndex);
      if (lvl !== null) {
        const res = Engine.buyOrBuild(state, p.id, tileIndex, lvl);
        if (res.ok) {
          if (lvl === 4) {
            Sound.playSfx('landmark');
            launchConfetti(55);
            showSplash('🏛️', '랜드마크 완성!', `${tile.landmarkName} 건설!`, 1250);
            Sound.speakKorean(`${p.name}님, ${tile.name}에 랜드마크 ${tile.landmarkName}을 세웠어요!`);
          } else {
            Sound.playSfx('buy');
            showSplash(tile.type === 'tourist' ? tile.icon : '🏗️', `${tile.name} ${isUpgrade ? '업그레이드!' : '구입!'}`, `-${res.cost}만 원`, 900);
          }
          renderAll();
          await wait(700);
        }
      }
      return;
    }

    // Human: Tourist Spot Purchase Modal
    if (tile.type === 'tourist') {
      if (p.cash < tile.price) {
        showToast(`💸 현금이 부족해 ${tile.name}을(를) 살 수 없어요 (${tile.price}만 필요)`);
        await wait(650);
        return;
      }
      const buy = await openModal({
        icon: tile.icon,
        kicker: tile.isFlagship ? '👑 부루마불 최고 명품 도시' : '🏝️ 특수 관광지 (인수 불가)',
        title: `${tile.flag} ${tile.name}`,
        accent: tile.isFlagship
          ? 'linear-gradient(135deg, #d97706, #dc2626)'
          : 'linear-gradient(135deg, #0891b2, #0284c7)',
        bodyHtml: `
          <div class="deed-summary">
            <span>구입 가격</span>
            <strong style="color:#0369a1;">${tile.price}만 원</strong>
          </div>
          <div class="deed-summary">
            <span>기본 통행료</span>
            <strong style="color:#059669;">${tile.toll}만 원</strong>
          </div>
          <p style="margin:0; font-size:0.86rem; color:#475569; line-height:1.45;">
            ${tile.desc}<br/>
            🏆 특수·관광지 <strong>4곳 이상</strong>을 모으면 즉시 <strong>관광지 독점 승리!</strong>
          </p>
        `,
        buttons: [
          { label: '패스하기', value: false, className: 'btn-ghost' },
          { label: `${tile.price}만 원으로 구입!`, value: true, className: 'btn-emerald' }
        ]
      });

      if (buy) {
        const res = Engine.buyOrBuild(state, p.id, tileIndex, 0);
        if (res.ok) {
          Sound.playSfx(tile.isFlagship ? 'landmark' : 'buy');
          if (tile.isFlagship) launchConfetti(50);
          showSplash(tile.icon, `${tile.name} 구입!`, `통행료 ${tile.toll}만 원!`, 1000);
          Sound.speakKorean(`${p.name}님, ${tile.name}을 구입했어요!`);
          renderAll();
          await wait(550);
        }
      }
      return;
    }

    // Human: City Buy / Upgrade / Landmark Modal
    const grp = Data.COLOR_GROUPS[tile.group];
    const maxLvl = Engine.getMaxBuildableLevel(state, p.id, tileIndex);
    const minLvl = isUpgrade ? own.level + 1 : 0;
    const minCost = Engine.getBuildCost(state, tileIndex, minLvl);
    if (p.cash < minCost) {
      showToast(`💸 현금이 부족해요! (최소 ${minCost}만 원 필요)`);
      await wait(650);
      return;
    }

    const levelMeta = [
      { lvl: 0, icon: '🚩', name: '대지만 구입' },
      { lvl: 1, icon: '🏠', name: '별장까지' },
      { lvl: 2, icon: '🏢', name: '빌딩까지' },
      { lvl: 3, icon: '🏨', name: '호텔까지' },
      { lvl: 4, icon: tile.landmarkIcon, name: `랜드마크 (${tile.landmarkName})` }
    ];

    // 기본 선택: 살 수 있는 가장 높은 단계
    let selectedLvl = minLvl;
    for (let l = maxLvl; l >= minLvl; l--) {
      if (p.cash >= Engine.getBuildCost(state, tileIndex, l)) {
        selectedLvl = l;
        break;
      }
    }

    const optionsHtml = levelMeta
      .filter((m) => m.lvl >= minLvl && m.lvl <= maxLvl)
      .map((m) => {
        const cost = Engine.getBuildCost(state, tileIndex, m.lvl);
        const canAfford = p.cash >= cost;
        const toll = tile.tolls[m.lvl];
        return `
          <button type="button"
            class="build-opt${m.lvl === 4 ? ' landmark-opt' : ''}${m.lvl === selectedLvl ? ' selected' : ''}"
            data-level="${m.lvl}"
            data-cost="${cost}"
            ${canAfford ? '' : 'disabled'}>
            <span class="build-opt-icon">${m.icon}</span>
            <span class="build-opt-name">${m.name}</span>
            <span class="build-opt-cost">${cost}만 원</span>
            <span class="build-opt-toll">통행료 ${toll}만</span>
          </button>
        `;
      })
      .join('');

    const chosenLevel = await openModal({
      icon: tile.flag,
      kicker: `${grp.name} · ${isUpgrade ? '내 도시 업그레이드' : '씨앗증서 구입'}`,
      title: `${tile.name} (${tile.country})`,
      accent: `linear-gradient(135deg, ${grp.color}, ${grp.border})`,
      bodyHtml: `
        <div class="deed-summary">
          <span>내 현금: <strong>${p.cash}만 원</strong></span>
          <span>랜드마크: <strong>${tile.landmarkIcon} ${tile.landmarkName}</strong></span>
        </div>
        <div class="build-options">${optionsHtml}</div>
        <p style="margin:0; font-size:0.78rem; color:#64748b; text-align:center;">
          ${isUpgrade && own.level === 3 ? '✨ 랜드마크를 지으면 통행료가 폭등하고 상대가 인수할 수 없어요!' : '같은 색 도시를 모두 모으면 통행료가 2배!'}
        </p>
      `,
      buttons: [
        { label: '안 지을래요', value: null, className: 'btn-ghost' },
        { id: 'btn-confirm-build', label: `건설하기 (${Engine.getBuildCost(state, tileIndex, selectedLvl)}만)`, value: 'confirm', className: 'btn-emerald' }
      ],
      onMount(bodyEl, footerEl, done) {
        const confirmBtn = footerEl.querySelector('#btn-confirm-build');
        const syncConfirm = () => {
          const c = Engine.getBuildCost(state, tileIndex, selectedLvl);
          confirmBtn.textContent = selectedLvl === 4 ? `🏛️ 랜드마크 완성! (${c}만)` : `건설하기 (${c}만 원)`;
        };
        syncConfirm();
        bodyEl.querySelectorAll('.build-opt').forEach((opt) => {
          opt.addEventListener('click', () => {
            Sound.playSfx('click');
            selectedLvl = Number(opt.dataset.level);
            bodyEl.querySelectorAll('.build-opt').forEach((o) => o.classList.remove('selected'));
            opt.classList.add('selected');
            syncConfirm();
          });
        });
        confirmBtn.onclick = () => {
          Sound.playSfx('click');
          done(selectedLvl);
        };
      }
    });

    if (typeof chosenLevel === 'number') {
      const res = Engine.buyOrBuild(state, p.id, tileIndex, chosenLevel);
      if (res.ok) {
        if (chosenLevel === 4) {
          Sound.playSfx('landmark');
          launchConfetti(60);
          showSplash('🏛️', '랜드마크 완성!', `${tile.landmarkIcon} ${tile.landmarkName}!`, 1350);
          Sound.speakKorean(`와우! ${p.name}님, ${tile.name}에 랜드마크 ${tile.landmarkName}을 완성했어요!`);
        } else {
          Sound.playSfx('buy');
          showSplash('🏗️', `${tile.name} 건설!`, `-${res.cost}만 원`, 900);
          Sound.speakKorean(`${p.name}님, ${tile.name}에 건물을 지었어요!`);
        }
        renderAll();
        await wait(550);
      }
    }
  }

  // ================= TAKEOVER (모두의마블 인수!) =================
  async function handleTakeoverPrompt(p, tileIndex, takeoverCost) {
    const tile = Data.BOARD_TILES[tileIndex];
    const owner = state.players[state.ownership[tileIndex].ownerId];
    const lmExtra = tile.build.landmark;
    const canAlsoLandmark = p.cash >= takeoverCost + lmExtra;

    if (Engine.isPlayerAI(p)) {
      const decision = Engine.chooseAiTakeover(state, p.id, tileIndex);
      if (decision.takeover) {
        await wait(500);
        const res = Engine.takeoverTile(state, p.id, tileIndex, decision.buildLandmark);
        if (res.ok) {
          Sound.playSfx(decision.buildLandmark ? 'landmark' : 'takeover');
          if (decision.buildLandmark) launchConfetti(50);
          showSplash('⚡', '도시 인수 성공!', `${tile.name} 내 땅으로!`, 1150);
          Sound.speakKorean(`${p.name}님이 ${tile.name}을 인수했어요!`);
          renderAll();
          await wait(700);
        }
      }
      return;
    }

    const buttons = [
      { label: '그냥 지나가기', value: 'skip', className: 'btn-ghost' },
      { label: `⚡ 인수 (${takeoverCost}만)`, value: 'takeover', className: 'btn-purple' }
    ];
    if (canAlsoLandmark) {
      buttons.push({
        label: `🏛️ 인수+랜드마크 (${takeoverCost + lmExtra}만)`,
        value: 'takeover_lm',
        className: 'btn-amber'
      });
    }

    const choice = await openModal({
      icon: '⚡',
      kicker: '모두의마블 스페셜 찬스!',
      title: `${tile.name} 인수할까요?`,
      accent: 'linear-gradient(135deg, #7c3aed, #ec4899)',
      bodyHtml: `
        <div class="deed-summary">
          <span>현재 주인: ${owner.emoji} ${owner.name}</span>
          <span>내 현금: <strong>${p.cash}만 원</strong></span>
        </div>
        <p style="margin:0; font-size:0.9rem; color:#475569; line-height:1.5;">
          <strong>${takeoverCost}만 원</strong>을 내면 ${owner.name}님의 <strong>${tile.name}</strong>을 내 땅으로 빼앗아 올 수 있어요!
          ${canAlsoLandmark ? `<br/>🏛️ <strong>+${lmExtra}만 원</strong>을 더 내면 바로 <strong>${tile.landmarkName}</strong> 랜드마크까지 세워 철벽 방어!` : ''}
        </p>
      `,
      buttons
    });

    if (choice === 'takeover' || choice === 'takeover_lm') {
      const withLm = choice === 'takeover_lm';
      const res = Engine.takeoverTile(state, p.id, tileIndex, withLm);
      if (res.ok) {
        Sound.playSfx(withLm ? 'landmark' : 'takeover');
        if (withLm) launchConfetti(60);
        showSplash(withLm ? '🏛️' : '⚡', withLm ? '인수 + 랜드마크!' : '인수 성공!', `${tile.name} 이제 내 땅!`, 1250);
        Sound.speakKorean(`${p.name}님, ${tile.name} 인수 성공!`);
        renderAll();
        await wait(600);
      }
    }
  }

  // ================= GOLDEN KEY =================
  async function handleGoldenKey(p, extraTurn) {
    const card = Engine.drawGoldenKey(state);
    Sound.playSfx('key');
    Sound.speakKorean(`황금열쇠! ${card.title}!`);

    if (Engine.isPlayerAI(p)) {
      showSplash(card.icon, `🔑 ${card.title}`, card.desc, 1300);
      await wait(1100);
    } else {
      await openModal({
        icon: '🔑',
        kicker: '두근두근 황금열쇠 카드!',
        title: `${p.emoji} ${p.name}님이 뽑았어요!`,
        accent: 'linear-gradient(135deg, #f59e0b, #ca8a04)',
        bodyHtml: `
          <div class="key-card-box">
            <div class="key-card-emoji">${card.icon}</div>
            <div class="key-card-title">${card.title}</div>
            <div class="key-card-desc">${card.desc}</div>
          </div>
        `,
        buttons: [{ label: '확인!', value: true, className: 'btn-amber' }]
      });
    }

    Engine.addLog(state, `🔑 ${p.name}님 황금열쇠: ${card.title}`, 'info');

    switch (card.kind) {
      case 'keep':
        if (card.item === 'escape') p.escapeCards += 1;
        if (card.item === 'angel') p.angelCards += 1;
        Sound.playSfx('coin');
        break;

      case 'oddeven':
        p.oddEvenItems += card.amount;
        Sound.playSfx('coin');
        break;

      case 'gain':
        p.cash += card.amount;
        Sound.playSfx('coin');
        showSplash('💰', `+${card.amount}만 원!`, card.title, 950);
        break;

      case 'collect_all': {
        let total = 0;
        for (const other of state.players) {
          if (other.id === p.id || other.bankrupt) continue;
          const gift = Math.min(other.cash, card.amount);
          other.cash -= gift;
          p.cash += gift;
          total += gift;
        }
        Sound.playSfx('coin');
        showSplash('🎂', `+${total}만 원!`, '친구들의 생일 축하금!', 1000);
        break;
      }

      case 'pay_bank':
        Sound.playSfx('pay');
        await payMoneyWithCheck(p, card.amount, null, card.title);
        break;

      case 'pay_welfare': {
        Sound.playSfx('pay');
        const ok = await payMoneyWithCheck(p, card.amount, null, card.title);
        if (ok) state.welfareFund += card.amount;
        break;
      }

      case 'repair': {
        let repairFee = 0;
        state.ownership.forEach((own, idx) => {
          if (own.ownerId !== p.id || Data.BOARD_TILES[idx].type !== 'city') return;
          if (own.level === 1) repairFee += card.villaFee;
          else if (own.level === 2) repairFee += card.buildingFee;
          else if (own.level >= 3) repairFee += card.hotelFee;
        });
        if (repairFee > 0) {
          Sound.playSfx('pay');
          showSplash('🛠️', `수리비 ${repairFee}만 원`, '건물을 튼튼하게!', 1000);
          await payMoneyWithCheck(p, repairFee, null, '건물 안전 점검');
        } else {
          showToast('🛠️ 보유한 건물이 없어 수리비 0원!');
        }
        break;
      }

      case 'go_island':
        p.pos = 10;
        p.islandTurns = 3;
        Sound.playSfx('island');
        renderAll();
        positionTokens(p.id);
        await wait(700);
        busy = false;
        finishCurrentTurn(false);
        return;

      case 'festival': {
        const owned = Engine.getPlayerOwnedTiles(state, p.id);
        if (owned.length > 0) {
          await triggerFestivalChoice(p, extraTurn);
          return;
        } else {
          p.cash += 15;
          Sound.playSfx('coin');
          showToast('🎪 보유한 도시가 없어 대신 축제 지원금 +15만 원!');
        }
        break;
      }

      case 'move_rel':
        renderAll();
        await movePlayerBySteps(p, card.steps, extraTurn);
        return;

      case 'move_to': {
        const info = Engine.computeTeleportPath(p.pos, card.target, Boolean(card.collectSalary));
        if (info.passedStart || (card.target === 0 && card.collectSalary)) {
          p.cash += Data.START_SALARY;
          p.laps += 1;
          Sound.playSfx('coin');
        }
        p.pos = card.target;
        renderAll();
        positionTokens(p.id);
        await wait(550);
        await resolveTileLanding(p, card.target, extraTurn);
        return;
      }
    }

    renderAll();
    await wait(550);
    busy = false;
    finishCurrentTurn(extraTurn);
  }

  // ================= FESTIVAL SELECTION =================
  let pendingFestivalExtraTurn = false;

  async function triggerFestivalChoice(p, extraTurn) {
    pendingFestivalExtraTurn = extraTurn;
    if (Engine.isPlayerAI(p)) {
      await wait(650);
      const target = Engine.chooseAiFestivalTarget(state, p.id);
      if (target !== null) {
        Engine.hostFestival(state, p.id, target);
        Sound.playSfx('festival');
        launchConfetti(35);
        showSplash('🎪', '세계 축제 개최!', `${Data.BOARD_TILES[target].name} 통행료 ×${state.ownership[target].festival}!`, 1150);
      }
      renderAll();
      await wait(700);
      busy = false;
      finishCurrentTurn(extraTurn);
      return;
    }

    state.phase = 'festival_select';
    busy = false;
    renderAll();
    Sound.speakKorean(`${p.name}님, 축제를 열 내 도시를 보드에서 선택하세요!`);
  }

  // ================= PAYMENT & LIQUIDATION =================
  async function payMoneyWithCheck(p, amount, creditorId, reason) {
    if (p.cash >= amount) {
      p.cash -= amount;
      if (creditorId !== null && creditorId !== p.id && state.players[creditorId] && !state.players[creditorId].bankrupt) {
        state.players[creditorId].cash += amount;
      }
      renderPlayersHud();
      return true;
    }

    // 보유 땅을 팔아도 갚을 수 없는지 확인
    const maxCash = Engine.getMaxRecoverableCash(state, p.id);
    if (maxCash < amount) {
      Sound.playSfx('island');
      showSplash('💥', `${p.name} 파산!`, `${reason} ${amount}만 원을 갚지 못했어요`, 1400);
      Sound.speakKorean(`아쉽지만 ${p.name}님이 파산했어요!`);
      Engine.declareBankruptcy(state, p.id, creditorId);
      renderAll();
      positionTokens();
      await wait(900);
      return false;
    }

    // AI 자동 매각
    if (Engine.isPlayerAI(p)) {
      const needed = amount - p.cash;
      const toSell = Engine.chooseAiTilesToSell(state, p.id, needed);
      for (const idx of toSell) {
        Engine.sellTile(state, p.id, idx);
      }
      p.cash -= amount;
      if (creditorId !== null && creditorId !== p.id && state.players[creditorId]) {
        state.players[creditorId].cash += amount;
      }
      renderAll();
      await wait(500);
      return true;
    }

    // Human: 내 땅 매각 모달!
    while (p.cash < amount) {
      const owned = Engine.getPlayerOwnedTiles(state, p.id);
      if (owned.length === 0) break;

      const shortBy = amount - p.cash;
      const sellIndex = await openModal({
        icon: '🏷️',
        kicker: '현금이 부족해요!',
        title: `${reason} ${amount}만 원 필요`,
        accent: 'linear-gradient(135deg, #e11d48, #f97316)',
        bodyHtml: `
          <div class="deed-summary">
            <span>현재 현금: <strong>${p.cash}만 원</strong></span>
            <strong style="color:#e11d48;">부족액: ${shortBy}만 원</strong>
          </div>
          <p style="margin:0; font-size:0.84rem; color:#475569;">
            보유 중인 도시를 매각(건설가의 70%)해서 현금을 마련하세요!
          </p>
          <div class="sell-list">
            ${owned.map((idx) => {
              const t = Data.BOARD_TILES[idx];
              const val = Engine.getTileSellValue(state, idx);
              return `
                <div class="sell-row">
                  <span><strong>${t.flag || t.icon} ${t.name}</strong> ${getBuildingIcons(state.ownership[idx].level)}</span>
                  <button type="button" class="btn btn-rose btn-xs" data-sell="${idx}">+${val}만 매각</button>
                </div>
              `;
            }).join('')}
          </div>
        `,
        buttons: [],
        onMount(bodyEl, _footerEl, done) {
          bodyEl.querySelectorAll('[data-sell]').forEach((b) => {
            b.addEventListener('click', () => {
              Sound.playSfx('coin');
              done(Number(b.dataset.sell));
            });
          });
        }
      });

      if (typeof sellIndex === 'number') {
        Engine.sellTile(state, p.id, sellIndex);
        renderAll();
      } else {
        break;
      }
    }

    if (p.cash >= amount) {
      p.cash -= amount;
      if (creditorId !== null && creditorId !== p.id && state.players[creditorId]) {
        state.players[creditorId].cash += amount;
      }
      renderAll();
      return true;
    }

    Engine.declareBankruptcy(state, p.id, creditorId);
    renderAll();
    positionTokens();
    return false;
  }

  // ================= END OF TURN & VICTORY =================
  function finishCurrentTurn(extraTurn) {
    if (!state) return;

    if (state.winner) {
      showVictoryModal();
      return;
    }

    const survivor = Engine.checkSurvivorVictory(state);
    if (survivor) {
      state.winner = survivor;
      state.phase = 'gameover';
      showVictoryModal();
      return;
    }

    const p = state.players[state.turnIndex];
    if (extraTurn && !p.bankrupt && p.islandTurns === 0 && !p.spaceReady) {
      state.phase = 'ready';
      renderAll();
      saveMatch();
      if (Engine.isPlayerAI(p)) {
        aiTimer = setTimeout(() => executeDiceRoll('mid', null), Math.round(700 / prefs.speed));
      } else {
        showToast(`✨ ${p.name}님 더블 보너스! 한 번 더 굴리세요!`);
      }
      return;
    }

    const res = Engine.advanceTurn(state);
    renderAll();
    saveMatch();

    if (res.gameover) {
      showVictoryModal();
      return;
    }

    scheduleTurnStart();
  }

  async function showVictoryModal() {
    clearTimeout(aiTimer);
    clearSavedMatch();
    state.phase = 'gameover';
    renderAll();

    const win = state.winner;
    const winnerPlayer = state.players[win.playerId];
    const rankings = Engine.getPlayerRankings(state);

    Sound.playSfx('win');
    launchConfetti(120);
    Sound.speakKorean(`축하합니다! ${winnerPlayer.name}님이 ${win.reasonText} 우승했어요!`);

    const medals = ['🥇', '🥈', '🥉', '4️⃣'];
    const podiumHtml = rankings
      .map((r, i) => `
        <div class="podium-row ${i === 0 ? 'rank-1' : ''}">
          <div>
            <strong>${medals[i] || `${i + 1}위`} ${r.emoji} ${r.name}</strong>
            <div style="font-size:0.76rem; color:#64748b;">
              보유 땅 ${r.tileCount}곳 · 컬러독점 ${r.colorMonopolies} · 관광지 ${r.tourists}
            </div>
          </div>
          <strong style="font-family:var(--font-display); font-size:1.1rem; color:#0f766e;">
            ${r.bankrupt ? '파산' : `총 ${r.netWorth}만`}
          </strong>
        </div>
      `)
      .join('');

    const act = await openModal({
      icon: '🏆',
      kicker: win.reasonText,
      title: `${winnerPlayer.emoji} ${winnerPlayer.name} 우승!`,
      accent: 'linear-gradient(135deg, #f59e0b, #ea580c)',
      bodyHtml: `<div class="podium-list">${podiumHtml}</div>`,
      buttons: [
        { label: '🏠 로비로', value: 'lobby', className: 'btn-ghost' },
        { label: '🔄 같은 멤버로 다시!', value: 'rematch', className: 'btn-hero' }
      ]
    });

    if (act === 'rematch') startNewGame();
    else showLobbyScreen();
  }

  // ================= TILE CLICK (SELECT MODE OR INSPECTOR) =================
  async function onTileClicked(tileIndex) {
    if (!state) return;
    const p = state.players[state.turnIndex];

    // 1. 우주여행 목적지 선택 중
    if (state.phase === 'space_select' && !busy && !Engine.isPlayerAI(p)) {
      if (tileIndex === 30) {
        showToast('🚀 현재 우주여행 칸이에요! 다른 칸을 골라주세요.');
        return;
      }
      await launchSpaceRocketTo(p, tileIndex);
      return;
    }

    // 2. 축제 도시 선택 중
    if (state.phase === 'festival_select' && !busy && !Engine.isPlayerAI(p)) {
      if (state.ownership[tileIndex].ownerId !== p.id) {
        showToast('🎪 내가 소유한 도시만 축제를 열 수 있어요!');
        return;
      }
      const res = Engine.hostFestival(state, p.id, tileIndex);
      if (res.ok) {
        Sound.playSfx('festival');
        launchConfetti(45);
        showSplash('🎪', '세계 축제 개막!', `${Data.BOARD_TILES[tileIndex].name} 통행료 ×${res.festival}!`, 1200);
        Sound.speakKorean(`${Data.BOARD_TILES[tileIndex].name}에서 신나는 세계 축제가 열렸어요!`);
        renderAll();
        await wait(650);
        finishCurrentTurn(pendingFestivalExtraTurn);
      }
      return;
    }

    // 3. 일반 도시/칸 상세 증서 보기
    Sound.playSfx('click');
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    const owner = own.ownerId !== null ? state.players[own.ownerId] : null;
    const tollInfo = Engine.getTileToll(state, tileIndex);

    if (tile.type === 'city') {
      const grp = Data.COLOR_GROUPS[tile.group];
      const rows = [
        ['대지 (기본)', tile.tolls[0], 0],
        [`🏠 별장 (+${tile.build.villa}만)`, tile.tolls[1], 1],
        [`🏢 빌딩 (+${tile.build.building}만)`, tile.tolls[2], 2],
        [`🏨 호텔 (+${tile.build.hotel}만)`, tile.tolls[3], 3],
        [`${tile.landmarkIcon} ${tile.landmarkName} (+${tile.build.landmark}만)`, tile.tolls[4], 4]
      ];
      await openModal({
        icon: tile.flag,
        kicker: `${grp.name} · 씨앗증서`,
        title: `${tile.name} (${tile.country})`,
        accent: `linear-gradient(135deg, ${grp.color}, ${grp.border})`,
        closable: true,
        bodyHtml: `
          <div class="deed-summary">
            <span>주인: ${owner ? `${owner.emoji} ${owner.name}` : '미소유 (구입 가능)'}</span>
            <strong>${owner ? `현재 통행료 ${tollInfo.total}만` : `땅값 ${tile.price}만`}</strong>
          </div>
          <table class="toll-table">
            <thead><tr><th>단계</th><th style="text-align:right;">기본 통행료</th></tr></thead>
            <tbody>
              ${rows.map(([label, tVal, lvl]) => `
                <tr class="${owner && own.level === lvl ? 'current-lvl' : ''}">
                  <td>${label}</td>
                  <td>${tVal}만 원</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${tollInfo.colorMonopoly ? '<div style="font-size:0.82rem; font-weight:800; color:#b45309;">⭐ 컬러 독점 보너스 통행료 ×2 적용 중!</div>' : ''}
          ${own.festival > 1 ? `<div style="font-size:0.82rem; font-weight:800; color:#be185d;">🎪 세계 축제 보너스 통행료 ×${own.festival} 적용 중!</div>` : ''}
        `,
        buttons: [{ label: '닫기', value: null, className: 'btn-sky' }]
      });
    } else if (tile.type === 'tourist') {
      await openModal({
        icon: tile.icon,
        kicker: tile.isFlagship ? '👑 최고 명품 도시' : '🏝️ 특수·관광지 (인수 불가)',
        title: `${tile.flag} ${tile.name}`,
        accent: tile.isFlagship
          ? 'linear-gradient(135deg, #d97706, #dc2626)'
          : 'linear-gradient(135deg, #0891b2, #0284c7)',
        closable: true,
        bodyHtml: `
          <div class="deed-summary">
            <span>주인: ${owner ? `${owner.emoji} ${owner.name}` : '미소유'}</span>
            <strong>구입 ${tile.price}만 · 통행료 ${owner ? tollInfo.total : tile.toll}만</strong>
          </div>
          <p style="margin:0; font-size:0.9rem; color:#475569; line-height:1.5;">${tile.desc}</p>
        `,
        buttons: [{ label: '닫기', value: null, className: 'btn-sky' }]
      });
    } else {
      await openModal({
        icon: tile.icon,
        kicker: '특수 칸 안내',
        title: tile.name,
        accent: 'linear-gradient(135deg, #0284c7, #6366f1)',
        closable: true,
        bodyHtml: `<p style="margin:0; font-size:0.95rem; color:#334155; line-height:1.55;">${tile.desc}</p>`,
        buttons: [{ label: '알겠어요!', value: null, className: 'btn-sky' }]
      });
    }
  }

  // ================= RULES MODAL =================
  async function openRulesModal() {
    await openModal({
      icon: '📖',
      kicker: '초등학생도 1분 만에 마스터!',
      title: '부루마불 월드 게임 방법',
      accent: 'linear-gradient(135deg, #0284c7, #0d9488)',
      closable: true,
      bodyHtml: `
        <div class="rules-grid">
          <div class="rule-box"><strong>🎲 1. 주사위 & 파워 게이지</strong><br/>버튼을 탭하거나 꾹 누르면 파워 게이지가 움직여요! 같은 숫자가 나오면 <strong>더블(한 번 더!)</strong>, <strong>홀/짝 아이템</strong>으로 원하는 칸을 노려보세요.</div>
          <div class="rule-box"><strong>🏛️ 2. 건물 & 랜드마크</strong><br/>빈 도시에 별장·빌딩·호텔을 짓고, 내 호텔에 다시 도착하면 멋진 <strong>랜드마크</strong> 완성! 랜드마크는 상대가 빼앗을 수 없어요.</div>
          <div class="rule-box"><strong>⚡ 3. 모두의마블 인수 & 축제</strong><br/>상대 일반 도시 통행료를 낸 뒤 <strong>인수</strong>해서 내 땅으로 빼앗을 수 있어요! <strong>🎪 축제</strong>가 열린 도시는 통행료가 2배~5배로 폭등해요.</div>
          <div class="rule-box"><strong>🏆 4. 짜릿한 4가지 승리 조건</strong><br/>① <strong>트리플 컬러 독점</strong>(같은 색 3구역)<br/>② <strong>라인 독점</strong>(보드 한 변 전체)<br/>③ <strong>관광지 독점</strong>(특수·관광지 4곳)<br/>④ 상대 모두 파산 또는 20턴 종료 시 총자산 1위!</div>
        </div>
      `,
      buttons: [{ label: '신나게 놀아볼까요!', value: true, className: 'btn-hero' }]
    });
  }

  // ================= POWER GAUGE INPUT =================
  function startGaugeCharge(e) {
    if (el.btnRoll.disabled || gaugeCharging) return;
    e.preventDefault();
    gaugeCharging = true;
    gaugeStartTime = performance.now();
    el.btnRoll.classList.add('charging');
    el.gaugeWrap.classList.add('charging');

    const tick = (now) => {
      if (!gaugeCharging) return;
      const elapsed = (now - gaugeStartTime) / 720; // 왕복 주기
      const tri = 1 - Math.abs(((elapsed * 2) % 2) - 1); // 0 -> 1 -> 0
      gaugeValue = tri;
      el.gaugeFill.style.transform = `scaleX(${1 - gaugeValue})`;
      el.gaugeNeedle.style.left = `calc(${gaugeValue * 100}% - 3px)`;
      gaugeRaf = requestAnimationFrame(tick);
    };
    gaugeRaf = requestAnimationFrame(tick);
  }

  function releaseGaugeCharge() {
    if (!gaugeCharging) return;
    gaugeCharging = false;
    cancelAnimationFrame(gaugeRaf);
    el.btnRoll.classList.remove('charging');
    el.gaugeWrap.classList.remove('charging');
    el.gaugeFill.style.transform = 'scaleX(1)';

    const heldMs = performance.now() - gaugeStartTime;
    let zone = null;
    if (heldMs >= 160) {
      if (gaugeValue < 0.34) zone = 'low';
      else if (gaugeValue < 0.68) zone = 'mid';
      else zone = 'high';
    }
    executeDiceRoll(zone, null);
  }

  // ================= EVENT BINDINGS =================
  function bindEvents() {
    // Lobby controls
    el.playerCountGroup.querySelectorAll('.seg-btn').forEach((b) => {
      b.addEventListener('click', () => {
        Sound.playSfx('click');
        prefs.playerCount = Number(b.dataset.count);
        savePrefs();
        renderLobby();
      });
    });

    el.gameModeGroup.querySelectorAll('.seg-btn').forEach((b) => {
      b.addEventListener('click', () => {
        Sound.playSfx('click');
        prefs.mode = b.dataset.mode;
        savePrefs();
        renderLobby();
      });
    });

    el.btnStartGame.addEventListener('click', () => {
      Sound.playSfx('click');
      startNewGame();
    });

    el.btnResumeGame.addEventListener('click', () => {
      Sound.playSfx('click');
      resumeSavedGame();
    });

    el.btnDiscardSave.addEventListener('click', () => {
      Sound.playSfx('click');
      clearSavedMatch();
      renderLobby();
      showToast('저장된 게임을 지웠어요.');
    });

    el.btnLobbyRules.addEventListener('click', () => {
      Sound.playSfx('click');
      openRulesModal();
    });

    // Dice Roll (Pointer + Keyboard)
    el.btnRoll.addEventListener('pointerdown', startGaugeCharge);
    window.addEventListener('pointerup', releaseGaugeCharge);
    window.addEventListener('pointercancel', releaseGaugeCharge);
    el.btnRoll.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !el.btnRoll.disabled) {
        e.preventDefault();
        executeDiceRoll(null, null);
      }
    });

    // Odd / Even buttons
    el.btnPickOdd.addEventListener('click', () => {
      Sound.playSfx('click');
      armedOddEven = armedOddEven === 'odd' ? null : 'odd';
      renderTurnAndControls();
    });

    el.btnPickEven.addEventListener('click', () => {
      Sound.playSfx('click');
      armedOddEven = armedOddEven === 'even' ? null : 'even';
      renderTurnAndControls();
    });

    // Cancel festival selection
    el.btnCancelSelect.addEventListener('click', () => {
      Sound.playSfx('click');
      if (state && state.phase === 'festival_select') {
        finishCurrentTurn(pendingFestivalExtraTurn);
      }
    });

    // Shared toolbar buttons (both mobile & desktop)
    document.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (action === 'toggle-sfx') {
          prefs.sfxEnabled = !prefs.sfxEnabled;
          Sound.configure({ sfxEnabled: prefs.sfxEnabled });
          if (prefs.sfxEnabled) Sound.playSfx('click');
          savePrefs();
          syncToolbarIcons();
          showToast(prefs.sfxEnabled ? '🔊 효과음을 켰어요!' : '🔇 효과음을 껐어요.');
        } else if (action === 'toggle-tts') {
          prefs.ttsEnabled = !prefs.ttsEnabled;
          Sound.configure({ ttsEnabled: prefs.ttsEnabled });
          savePrefs();
          syncToolbarIcons();
          if (prefs.ttsEnabled) {
            Sound.speakKorean('한국어 음성 안내를 켰어요!', { userTriggered: true });
            showToast('🗣️ 한국어 음성 안내를 켰어요!');
          } else {
            showToast('🤫 음성 안내를 껐어요.');
          }
        } else if (action === 'toggle-speed') {
          prefs.speed = prefs.speed === 1 ? 2 : 1;
          Sound.playSfx('click');
          savePrefs();
          syncToolbarIcons();
          showToast(prefs.speed === 2 ? '⚡ 2배속 빠른 진행!' : '🐢 1배속 기본 진행');
        } else if (action === 'open-rules') {
          Sound.playSfx('click');
          openRulesModal();
        } else if (action === 'open-lobby') {
          Sound.playSfx('click');
          saveMatch();
          showLobbyScreen();
        }
      });
    });

    // Responsive token re-alignment
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state && !el.gameScreen.classList.contains('hidden')) {
          positionTokens();
        }
      }, 180);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    // Native App Touch Guards (prevent long-press context menu & drag artifacts)
    document.addEventListener('contextmenu', (e) => {
      if (!e.target || !e.target.closest('input, textarea')) e.preventDefault();
    });
    document.addEventListener('dragstart', (e) => {
      if (!e.target || !e.target.closest('input, textarea')) e.preventDefault();
    });

    // PWA Install Prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      el.btnInstallLobby.classList.remove('hidden');
      el.btnInstallGame.classList.remove('hidden');
    });

    const triggerInstall = async () => {
      if (!deferredInstallPrompt) return;
      Sound.playSfx('click');
      deferredInstallPrompt.prompt();
      try {
        await deferredInstallPrompt.userChoice;
      } catch (_) {}
      deferredInstallPrompt = null;
      el.btnInstallLobby.classList.add('hidden');
      el.btnInstallGame.classList.add('hidden');
    };

    el.btnInstallLobby.addEventListener('click', triggerInstall);
    el.btnInstallGame.addEventListener('click', triggerInstall);

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      el.btnInstallLobby.classList.add('hidden');
      el.btnInstallGame.classList.add('hidden');
      showToast('🎉 부루마불 월드 앱이 설치되었어요!');
    });

    // Service Worker Registration
    if (
      'serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  // ================= INIT =================
  function init() {
    loadPrefs();
    Sound.configure({
      sfxEnabled: prefs.sfxEnabled,
      ttsEnabled: prefs.ttsEnabled,
      onToast: showToast
    });
    bindEvents();
    syncToolbarIcons();

    const saved = loadMatch();
    if (prefs.screen === 'game' && saved && !saved.winner) {
      state = saved;
      showGameScreen();
      scheduleTurnStart();
    } else {
      renderLobby();
    }
  }

  init();
})();
