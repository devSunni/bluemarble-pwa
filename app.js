(function () {
  'use strict';

  const Data = window.BlueMarbleData;
  const Engine = window.BlueMarbleEngine;
  const Sound = window.BlueMarbleSound;

  const STORAGE_PREFS_KEY = 'bluemarble_classic_prefs_v2';
  const STORAGE_GAME_KEY = 'bluemarble_classic_match_v2';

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

  let prefs = {
    sfxEnabled: true,
    ttsEnabled: true,
    speed: 1,
    screen: 'lobby',
    playerCount: 4,
    mode: 'classic',
    slots: DEFAULT_SLOTS.map((s) => ({ ...s }))
  };

  let state = null;
  let busy = false;
  let deferredInstallPrompt = null;
  let toastTimer = null;
  let splashTimer = null;
  let aiTimer = null;
  let resizeTimer = null;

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

    desktopRoundPill: document.getElementById('desktop-round-pill'),
    mobileRoundPill: document.getElementById('mobile-round-pill'),
    playersPanel: document.getElementById('players-panel'),
    mobilePlayersStrip: document.getElementById('mobile-players-strip'),
    btnRoll: document.getElementById('btn-roll'),
    btnRollMain: document.getElementById('btn-roll-main'),
    btnRollSub: document.getElementById('btn-roll-sub'),
    walletBtnLabel: document.getElementById('wallet-btn-label'),
    logList: document.getElementById('game-log-list'),

    modalBackdrop: document.getElementById('modal-backdrop'),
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
    return new Promise((resolve) => setTimeout(resolve, Math.max(40, Math.round(ms / prefs.speed))));
  }

  function showToast(msg, duration = 2600) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), duration);
  }

  function showSplash(icon, title, sub, duration = 1200) {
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

  function renderBuildingBlocks(level, large = false) {
    const cls = large ? ' b-block-lg' : '';
    if (level <= 0) return '';
    if (level === 1) return `<i class="b-block b-villa${cls}" title="별장"></i>`;
    if (level === 2) return `<i class="b-block b-villa${cls}" title="별장"></i><i class="b-block b-building${cls}" title="빌딩"></i>`;
    return `<i class="b-block b-villa${cls}" title="별장"></i><i class="b-block b-building${cls}" title="빌딩"></i><i class="b-block b-hotel${cls}" title="호텔"></i>`;
  }

  function renderBanknotesHtml(cash) {
    const notes = Engine.getBanknoteBreakdown(cash);
    if (!notes.length) return '<span style="font-size:0.84rem; color:#64748b;">보유 현금 0원</span>';
    return notes
      .map((n) => `
        <span class="banknote-chip" style="--note-color:${n.color}; --note-bg:${n.bg};">
          💵 ${n.label} <strong>×${n.count}</strong>
        </span>
      `)
      .join('');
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
      if (parsed.mode === 'classic' || parsed.mode === 'turns25') prefs.mode = parsed.mode;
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
    try { localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function saveMatch() {
    if (!state) return;
    try {
      const snapshot = { ...state, maxTurns: Number.isFinite(state.maxTurns) ? state.maxTurns : null };
      localStorage.setItem(STORAGE_GAME_KEY, JSON.stringify(snapshot));
    } catch (_) {}
  }

  function loadMatch() {
    try {
      const raw = localStorage.getItem(STORAGE_GAME_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.players) || !Array.isArray(parsed.ownership) || parsed.ownership.length !== 40) {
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
    try { localStorage.removeItem(STORAGE_GAME_KEY); } catch (_) {}
  }

  // ================= CONFETTI =================
  let confettiParticles = [];
  let confettiRunning = false;

  function launchConfetti(count = 65) {
    const canvas = el.confettiCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#dc2626', '#f59e0b', '#16a34a', '#2563eb', '#7c3aed', '#db2777', '#fde047'];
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
    if (confettiParticles.length > 0) requestAnimationFrame(stepConfetti);
    else { confettiRunning = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  // ================= DICE RENDER =================
  function renderDieFace(dieEl, value) {
    const v = Math.min(6, Math.max(1, value || 1));
    dieEl.dataset.value = String(v);
    const active = new Set(PIP_LAYOUTS[v]);
    let html = '';
    for (let i = 0; i < 9; i++) {
      html += active.has(i) ? `<span class="die-pip ${v === 1 ? 'red' : ''}"></span>` : '<span></span>';
    }
    dieEl.innerHTML = html;
  }

  // ================= MODAL SYSTEM =================
  function openModal({ icon, kicker, title, accent, bodyHtml, buttons, closable = false, onMount }) {
    return new Promise((resolve) => {
      activeModalResolve = resolve;
      el.modalIcon.textContent = icon || '📜';
      el.modalKicker.textContent = kicker || '';
      el.modalTitle.textContent = title || '';
      el.modalHeader.style.setProperty('--modal-accent', accent || 'linear-gradient(135deg, #0f766e, #0284c7)');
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
          if (typeof btnDef.onClick === 'function' && btnDef.onClick() === false) return;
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
    el.playerCountGroup.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.count) === prefs.playerCount);
    });
    el.gameModeGroup.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === prefs.mode);
    });

    const saved = loadMatch();
    if (saved && !saved.winner) {
      el.resumeBanner.classList.remove('hidden');
      const turnText = saved.mode === 'turns25' ? `${saved.round} / ${saved.maxTurns}턴` : `${saved.round}턴 (정통전)`;
      el.resumeMeta.textContent = `${turnText} · ${saved.players.map((p) => `${p.emoji}${p.name}`).join(' · ')}`;
    } else {
      el.resumeBanner.classList.add('hidden');
    }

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
        const curIdx = Data.CHARACTERS.findIndex((c) => c.id === prefs.slots[idx].charId);
        const nextChar = Data.CHARACTERS[(curIdx + 1) % Data.CHARACTERS.length];
        const prevChar = Data.CHARACTERS[curIdx];
        prefs.slots[idx].charId = nextChar.id;
        if (!prefs.slots[idx].name || (prevChar && prefs.slots[idx].name === prevChar.name)) {
          prefs.slots[idx].name = nextChar.name;
        }
        savePrefs();
        renderLobby();
      });
    });

    el.lobbyPlayersGrid.querySelectorAll('.slot-name-input').forEach((input) => {
      input.addEventListener('input', () => {
        prefs.slots[Number(input.dataset.slot)].name = input.value.slice(0, 10);
        savePrefs();
      });
    });

    el.lobbyPlayersGrid.querySelectorAll('.slot-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        Sound.playSfx('click');
        prefs.slots[Number(btn.dataset.slot)].type = btn.dataset.type;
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
    el.boardGrid.querySelectorAll('.tile').forEach((n) => n.remove());
    tileElements = [];

    Data.BOARD_TILES.forEach((tile) => {
      const div = document.createElement('div');
      div.className = `tile tile-${tile.type}${tile.corner ? ' tile-corner' : ''}${tile.isFlagship ? ' tile-flagship' : ''}`;
      div.style.gridRow = String(tile.row);
      div.style.gridColumn = String(tile.col);
      div.dataset.index = String(tile.index);
      if (tile.type === 'city') {
        div.style.setProperty('--group-color', Data.COLOR_GROUPS[tile.group].color);
      }
      div.addEventListener('click', () => onTileClicked(tile.index));
      el.boardGrid.insertBefore(div, el.tokensLayer);
      tileElements.push(div);
    });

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

  function renderBoardTiles() {
    if (!state || !tileElements.length) return;
    const curPlayer = state.players[state.turnIndex];

    Data.BOARD_TILES.forEach((tile, idx) => {
      const div = tileElements[idx];
      const own = state.ownership[idx];
      const owner = own.ownerId !== null ? state.players[own.ownerId] : null;
      const toll = Engine.getTileToll(state, idx);

      div.classList.toggle('owned', Boolean(owner));
      div.classList.toggle('active-landed', !curPlayer.bankrupt && curPlayer.pos === idx);

      if (owner) {
        div.style.setProperty('--owner-color', owner.color);
        div.style.setProperty('--owner-light', owner.light);
      } else {
        div.style.removeProperty('--owner-color');
        div.style.removeProperty('--owner-light');
      }

      div.classList.toggle('selectable-target', state.phase === 'space_select' && idx !== 30);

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

      const ribbonContent = tile.type === 'city'
        ? (own.level > 0 ? `<span class="tile-buildings">${renderBuildingBlocks(own.level)}</span>` : `<span>${tile.flag}</span>`)
        : `<span>${tile.icon}</span>`;

      div.innerHTML = `
        <div class="tile-ribbon">${ribbonContent}</div>
        <div class="tile-body">
          <span class="tile-name">${tile.shortName}</span>
        </div>
        <div class="tile-price">${owner ? `${toll}만` : `${tile.price}만`}</div>
      `;
    });
  }

  function positionTokens(hoppingPlayerId = null) {
    if (!state || !tileElements.length || !tokenElements.length) return;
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
      let ox = 0, oy = 0;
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
    const roundLabel = state.mode === 'turns25'
      ? `${Math.min(state.round, state.maxTurns)} / ${state.maxTurns}턴`
      : `${state.round}턴 · 정통`;
    el.desktopRoundPill.textContent = roundLabel;
    el.mobileRoundPill.textContent = roundLabel;

    el.welfareAmount.textContent = formatMoney(state.welfareFund);
    el.keyDeckCount.textContent = `${state.keyDeck.length}장`;

    el.playersPanel.innerHTML = '';
    el.mobilePlayersStrip.innerHTML = '';

    state.players.forEach((p, idx) => {
      const isActive = idx === state.turnIndex && !p.bankrupt;
      const netWorth = Engine.getPlayerNetWorth(state, p.id);
      const ownedCount = Engine.getPlayerOwnedTiles(state, p.id).length;

      const badges = [];
      if (p.islandTurns > 0) badges.push(`<span class="mini-badge warn">🏝️${p.islandTurns}턴</span>`);
      if (p.spaceReady) badges.push('<span class="mini-badge magic">🚀우주</span>');
      if (p.passCards > 0) badges.push(`<span class="mini-badge warn">🎫×${p.passCards}</span>`);
      if (p.escapeCards > 0) badges.push(`<span class="mini-badge">🗝️×${p.escapeCards}</span>`);

      const typeTag = p.type === 'human' ? '' : `<span class="p-tag">${p.type === 'ai_easy' ? 'AI쉬움' : 'AI'}</span>`;

      const card = document.createElement('div');
      card.className = `player-card${isActive ? ' active' : ''}${p.bankrupt ? ' bankrupt' : ''}`;
      card.style.setProperty('--p-color', p.color);
      card.style.setProperty('--p-light', p.light);
      card.title = `${p.name}님의 씨앗증서·지폐 보기`;
      card.innerHTML = `
        <div class="p-avatar">
          ${p.emoji}
          ${isActive ? '<span class="p-turn-crown">👑</span>' : ''}
        </div>
        <div class="p-main">
          <div class="p-row-top">
            <span class="p-name">${p.name} ${typeTag}</span>
            <span class="p-cash">💵 ${p.bankrupt ? '파산' : formatMoney(p.cash)}</span>
          </div>
          <div class="p-row-bot">
            <span>자산 ${formatMoney(netWorth)} · 증서 ${ownedCount}</span>
            <span class="p-badges">${badges.join('')}</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => {
        Sound.playSfx('click');
        openWalletModal(p.id);
      });
      el.playersPanel.appendChild(card);

      const pill = document.createElement('div');
      pill.className = `m-player-pill${isActive ? ' active' : ''}${p.bankrupt ? ' bankrupt' : ''}`;
      pill.style.setProperty('--p-color', p.color);
      pill.style.setProperty('--p-light', p.light);
      pill.innerHTML = `
        <div class="m-p-top">${p.emoji} <span>${p.name}</span></div>
        <div class="m-p-cash">${p.bankrupt ? '파산' : formatMoney(p.cash)}</div>
      `;
      pill.addEventListener('click', () => {
        Sound.playSfx('click');
        openWalletModal(p.id);
      });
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
    } else {
      el.turnBannerText.textContent = `${p.name}의 차례!`;
    }

    if (state.phase === 'space_select') {
      el.centerBottomBar.classList.add('select-mode');
      el.centerTipText.textContent = '🚀 보드판에서 우주선을 타고 날아갈 도시를 터치하세요!';
    } else {
      el.centerBottomBar.classList.remove('select-mode');
      el.centerTipText.textContent = '💡 보드 칸이나 플레이어 카드를 누르면 씨앗증서·지폐를 볼 수 있어요!';
    }

    const isHumanReady = !busy && state.phase === 'ready' && !Engine.isPlayerAI(p) && !p.bankrupt;
    el.btnRoll.disabled = !isHumanReady;

    if (state.phase === 'gameover') {
      el.btnRollMain.textContent = '게임 종료';
      el.btnRollSub.textContent = '수고하셨습니다!';
    } else if (Engine.isPlayerAI(p)) {
      el.btnRollMain.textContent = `${p.name} 생각 중...`;
      el.btnRollSub.textContent = 'AI가 차례를 진행하고 있어요';
    } else if (state.phase === 'space_select') {
      el.btnRollMain.textContent = '🚀 목적지 터치!';
      el.btnRollSub.textContent = '보드에서 원하는 칸을 고르세요';
    } else if (p.islandTurns > 0) {
      el.btnRollMain.textContent = '🌴 무인도 탈출 도전!';
      el.btnRollSub.textContent = `남은 휴식 ${p.islandTurns}턴 · 더블이면 탈출!`;
    } else {
      el.btnRollMain.textContent = '주사위 굴리기!';
      el.btnRollSub.textContent = '같은 숫자가 나오면 더블로 한 번 더!';
    }

    el.walletBtnLabel.textContent = `${p.emoji} ${p.name}의 씨앗증서 · 지폐 보기`;
  }

  function renderLogs() {
    if (!state) return;
    el.logList.innerHTML = state.logs
      .slice(0, 14)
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
    state = Engine.createGame({
      mode: prefs.mode,
      players: prefs.slots.slice(0, prefs.playerCount)
    });
    busy = false;
    saveMatch();
    showGameScreen();
    Sound.playSfx('win');
    Sound.speakKorean(`오리지널 부루마불 세계여행을 시작합니다! ${state.players[0].name}님부터 주사위를 굴려주세요!`);
    scheduleTurnStart();
  }

  function resumeSavedGame() {
    const saved = loadMatch();
    if (!saved) return;
    state = saved;
    busy = false;
    showGameScreen();
    showToast('💾 이전 세계여행을 이어서 시작합니다!');
    scheduleTurnStart();
  }

  function scheduleTurnStart() {
    clearTimeout(aiTimer);
    if (!state || state.phase === 'gameover') return;
    const p = state.players[state.turnIndex];
    if (p.bankrupt) { finishCurrentTurn(false); return; }

    if (p.spaceReady) {
      p.spaceReady = false;
      handleSpaceTravelTurn(p);
      return;
    }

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
        executeDiceRoll(false);
      }, Math.round(700 / prefs.speed));
    }
  }

  async function handleSpaceTravelTurn(p) {
    busy = true;
    const colOwnerId = state.ownership[32].ownerId;
    if (colOwnerId !== null && colOwnerId !== p.id && !state.players[colOwnerId].bankrupt) {
      const colOwner = state.players[colOwnerId];
      showToast(`🛸 컬럼비아호 주인 ${colOwner.name}님에게 탑승료 ${Data.SPACE_FEE}만 원!`);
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
      await launchSpaceRocketTo(p, Engine.chooseAiSpaceTarget(state, p.id));
    }
  }

  async function launchSpaceRocketTo(p, targetIndex) {
    busy = true;
    state.phase = 'moving';
    renderAll();
    const targetTile = Data.BOARD_TILES[targetIndex];
    const info = Engine.computeTeleportPath(p.pos, targetIndex, true);
    Sound.playSfx('rocket');
    showSplash('🚀', '우주여행 출발!', `${targetTile.name}(으)로 날아가요!`, 1100);
    Engine.addLog(state, `🚀 ${p.emoji} ${p.name}님이 우주여행으로 ${targetTile.name}(으)로 이동!`, 'info');

    if (info.passedStart) {
      p.cash += Data.START_SALARY;
      p.laps += 1;
      Sound.playSfx('coin');
      Engine.addLog(state, `🏁 ${p.name}님 출발 통과! 월급 +${Data.START_SALARY}만 원`, 'buy');
    }

    p.pos = targetIndex;
    renderAll();
    positionTokens(p.id);
    await wait(620);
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
        Engine.addLog(state, `🗝️ ${p.name}님 무인도 탈출권 사용!`, 'buy');
        Sound.playSfx('key');
        showSplash('🗝️', '탈출권 사용!', `${p.name}님 무인도 탈출!`, 950);
        busy = false;
        await wait(650);
        executeDiceRoll(false);
        return;
      }
      if (p.cash >= Data.ISLAND_BAIL + 90) {
        p.cash -= Data.ISLAND_BAIL;
        p.islandTurns = 0;
        Engine.addLog(state, `🛥️ ${p.name}님 ${Data.ISLAND_BAIL}만 원으로 무인도 탈출!`, 'info');
        Sound.playSfx('coin');
        busy = false;
        await wait(550);
        executeDiceRoll(false);
        return;
      }
      busy = false;
      executeDiceRoll(true);
      return;
    }

    const buttons = [];
    if (p.escapeCards > 0) buttons.push({ label: `🗝️ 탈출권 사용 (${p.escapeCards}장)`, value: 'card', className: 'btn-amber' });
    if (p.cash >= Data.ISLAND_BAIL) buttons.push({ label: `🛥️ ${Data.ISLAND_BAIL}만 원 내고 탈출`, value: 'pay', className: 'btn-emerald' });
    buttons.push({ label: '🎲 주사위 더블로 탈출 도전!', value: 'roll', className: 'btn-sky' });

    const choice = await openModal({
      icon: '🌴',
      kicker: '무인도에 갇혔어요',
      title: `${p.emoji} ${p.name}님, 탈출 방법 선택`,
      accent: 'linear-gradient(135deg, #d97706, #ea580c)',
      bodyHtml: `
        <div class="deed-summary"><span>남은 휴식 턴</span><strong>${p.islandTurns}턴</strong></div>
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
      Engine.addLog(state, `🗝️ ${p.name}님 무인도 탈출권 사용!`, 'buy');
      showSplash('🗝️', '탈출 성공!', '이제 주사위를 굴리세요!', 950);
      busy = false;
      state.phase = 'ready';
      renderAll();
      return;
    }

    if (choice === 'pay' && p.cash >= Data.ISLAND_BAIL) {
      p.cash -= Data.ISLAND_BAIL;
      p.islandTurns = 0;
      Sound.playSfx('coin');
      Engine.addLog(state, `🛥️ ${p.name}님 ${Data.ISLAND_BAIL}만 원으로 무인도 탈출!`, 'info');
      showSplash('🛥️', '무인도 탈출!', '이제 주사위를 굴리세요!', 950);
      busy = false;
      state.phase = 'ready';
      renderAll();
      return;
    }

    busy = false;
    executeDiceRoll(true);
  }

  // ================= DICE ROLL & MOVEMENT =================
  async function executeDiceRoll(isIslandAttempt = false) {
    if (!state || busy || state.phase === 'gameover') return;
    const p = state.players[state.turnIndex];
    if (p.bankrupt) return;

    busy = true;
    state.phase = 'rolling';
    renderTurnAndControls();

    el.die1.classList.add('rolling');
    el.die2.classList.add('rolling');
    el.diceResultPill.classList.add('hidden');
    Sound.playSfx('dice');

    for (let i = 0; i < 6; i++) {
      renderDieFace(el.die1, 1 + Math.floor(Math.random() * 6));
      renderDieFace(el.die2, 1 + Math.floor(Math.random() * 6));
      await wait(75);
    }

    const res = Engine.rollDice(state);
    el.die1.classList.remove('rolling');
    el.die2.classList.remove('rolling');
    renderDieFace(el.die1, res.d1);
    renderDieFace(el.die2, res.d2);
    el.die1.classList.add('pop');
    el.die2.classList.add('pop');
    setTimeout(() => { el.die1.classList.remove('pop'); el.die2.classList.remove('pop'); }, 350);

    el.diceResultPill.textContent = res.isDouble
      ? `✨ ${res.d1} + ${res.d2} = ${res.sum} DOUBLE!`
      : `🎲 ${res.d1} + ${res.d2} = ${res.sum}`;
    el.diceResultPill.classList.toggle('is-double', res.isDouble);
    el.diceResultPill.classList.remove('hidden');

    if (isIslandAttempt || p.islandTurns > 0) {
      if (res.isDouble) {
        p.islandTurns = 0;
        Sound.playSfx('double');
        showSplash('🎉', '더블 탈출 성공!', `${res.sum}칸 전진!`, 1050);
        Sound.speakKorean(`${p.name}님 더블로 무인도 탈출 성공!`);
        Engine.addLog(state, `🎉 ${p.name}님 더블(${res.d1}+${res.d2})로 무인도 탈출!`, 'buy');
        await wait(650);
        await movePlayerBySteps(p, res.sum, false);
        return;
      } else {
        p.islandTurns = Math.max(0, p.islandTurns - 1);
        Sound.playSfx('island');
        showSplash('🌴', '탈출 실패!', p.islandTurns > 0 ? `남은 휴식 ${p.islandTurns}턴` : '다음 턴에 탈출!', 1000);
        Engine.addLog(state, `🌴 ${p.name}님 무인도 휴식 (${res.d1}+${res.d2}, 남은 ${p.islandTurns}턴)`, 'warn');
        await wait(850);
        busy = false;
        finishCurrentTurn(false);
        return;
      }
    }

    let extraTurn = false;
    if (res.isDouble) {
      p.doubleStreak += 1;
      if (p.doubleStreak >= 3) {
        p.doubleStreak = 0;
        p.pos = 10;
        p.islandTurns = 3;
        Sound.playSfx('island');
        showSplash('🌪️', '3연속 더블!', '무인도로 직행합니다!', 1250);
        Sound.speakKorean(`${p.name}님, 3연속 더블로 무인도에 갇혔어요!`);
        Engine.addLog(state, `🌪️ ${p.name}님 3연속 더블로 무인도 직행!`, 'danger');
        renderAll();
        positionTokens(p.id);
        await wait(1050);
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

    await wait(400);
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
        showSplash('💵', `월급 +${Data.START_SALARY}만!`, `${p.name}님 ${p.laps}바퀴 완주!`, 850);
        renderPlayersHud();
      }
      await wait(185);
    }

    renderBoardTiles();
    await wait(240);
    await resolveTileLanding(p, destination, extraTurn);
  }

  // ================= TILE LANDING =================
  async function resolveTileLanding(p, tileIndex, extraTurn) {
    state.phase = 'action';
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];

    if (tile.type === 'start') {
      Sound.playSfx('coin');
      Sound.speakKorean(`${p.name}님 출발지 도착! 월급 이십만 원을 받았어요!`);
      await wait(450);
      busy = false;
      finishCurrentTurn(extraTurn);
      return;
    }

    if (tile.type === 'island') {
      p.islandTurns = 3;
      Sound.playSfx('island');
      showSplash('🌴', '무인도 도착!', '3턴 동안 쉬어갑니다', 1100);
      Sound.speakKorean(`${p.name}님, 무인도에 갇혔어요!`);
      Engine.addLog(state, `🌴 ${p.emoji} ${p.name}님 무인도에 도착!`, 'warn');
      renderAll();
      await wait(850);
      busy = false;
      finishCurrentTurn(false);
      return;
    }

    if (tile.type === 'space') {
      p.spaceReady = true;
      Sound.playSfx('rocket');
      showSplash('🚀', '우주여행 도착!', '다음 턴에 원하는 칸으로!', 1150);
      Sound.speakKorean(`${p.name}님 우주여행 도착! 다음 차례에 원하는 도시로 날아갈 수 있어요!`);
      Engine.addLog(state, `🚀 ${p.emoji} ${p.name}님 우주여행 대기!`, 'info');
      renderAll();
      await wait(900);
      busy = false;
      finishCurrentTurn(false);
      return;
    }

    if (tile.type === 'welfare_pay') {
      Sound.playSfx('pay');
      showSplash('💝', '사회복지기금', `${Data.WELFARE_FEE}만 원 납부!`, 950);
      const paid = await payMoneyWithCheck(p, Data.WELFARE_FEE, null, '사회복지기금 납부');
      if (paid) {
        state.welfareFund += Data.WELFARE_FEE;
        Engine.addLog(state, `💝 ${p.name}님 사회복지기금 ${Data.WELFARE_FEE}만 원 납부 (누적 ${state.welfareFund}만)`, 'info');
      }
      renderAll();
      await wait(620);
      busy = false;
      finishCurrentTurn(extraTurn);
      return;
    }

    if (tile.type === 'welfare_receive') {
      if (state.welfareFund > 0) {
        const bonus = state.welfareFund;
        p.cash += bonus;
        state.welfareFund = 0;
        Sound.playSfx('hotel');
        launchConfetti(50);
        showSplash('🎁', `복지기금 +${bonus}만!`, `${p.name}님 잭팟 수령!`, 1250);
        Sound.speakKorean(`축하해요! ${p.name}님이 사회복지기금 ${bonus}만 원을 모두 받았어요!`);
        Engine.addLog(state, `🎁 ${p.emoji} ${p.name}님 사회복지기금 ${bonus}만 원 전액 수령!`, 'hotel');
      } else {
        showToast('🎁 아직 모여있는 사회복지기금이 없어요!');
      }
      renderAll();
      await wait(850);
      busy = false;
      finishCurrentTurn(extraTurn);
      return;
    }

    if (tile.type === 'key') {
      await handleGoldenKey(p, extraTurn);
      return;
    }

    // 도시 / 특수 증서 (제주도·콩코드·부산·유람선·컬럼비아·서울)
    if (tile.type === 'city' || tile.type === 'special_asset') {
      if (own.ownerId === null) {
        await handleBuyOrUpgrade(p, tileIndex, false);
        busy = false;
        finishCurrentTurn(extraTurn);
        return;
      }

      if (own.ownerId === p.id) {
        const maxLvl = Engine.getMaxBuildableLevel(state, p.id, tileIndex);
        if (tile.type === 'city' && own.level < maxLvl) {
          await handleBuyOrUpgrade(p, tileIndex, true);
        } else {
          showToast(`🏡 내 소유지 ${tile.name}에서 편안히 쉬어가요!`);
          await wait(450);
        }
        busy = false;
        finishCurrentTurn(extraTurn);
        return;
      }

      // 상대방 소유지 도착!
      const owner = state.players[own.ownerId];
      const toll = Engine.getTileToll(state, tileIndex);

      let waived = false;
      if (p.passCards > 0) {
        if (Engine.isPlayerAI(p)) {
          if (toll >= 25 || p.cash < toll + 30) waived = true;
        } else {
          const usePass = await openModal({
            icon: '🎫',
            kicker: '오리지널 황금열쇠 우대권',
            title: `${tile.name} 통행료 ${toll}만 원!`,
            accent: 'linear-gradient(135deg, #d97706, #b45309)',
            bodyHtml: `
              <div class="deed-summary">
                <span>주인: ${owner.emoji} ${owner.name}</span>
                <strong style="color:#dc2626;">통행료 ${toll}만 원</strong>
              </div>
              <p style="margin:0; font-size:0.92rem; color:#475569;">
                보유 중인 <strong>🎫 우대권 (${p.passCards}장)</strong>을 사용하면 이번 통행료를 무료로 면제받아요!
              </p>
            `,
            buttons: [
              { label: `통행료 내기 (${toll}만)`, value: false, className: 'btn-ghost' },
              { label: '🎫 우대권 사용하기!', value: true, className: 'btn-amber' }
            ]
          });
          waived = Boolean(usePass);
        }
      }

      if (waived) {
        p.passCards -= 1;
        Sound.playSfx('key');
        showSplash('🎫', '우대권 사용!', `${toll}만 원 무료 통과!`, 1100);
        Sound.speakKorean(`${p.name}님, 우대권으로 통행료를 면제받았어요!`);
        Engine.addLog(state, `🎫 ${p.name}님, 우대권으로 ${tile.name} 통행료(${toll}만) 면제!`, 'buy');
      } else {
        Sound.playSfx('pay');
        showSplash('💵', `통행료 ${toll}만!`, `${owner.emoji} ${owner.name}님에게 지불`, 1150);
        Sound.speakKorean(`${p.name}님, ${owner.name}님의 ${tile.name}에 도착! 통행료 ${toll}만 원입니다.`);
        const paid = await payMoneyWithCheck(p, toll, owner.id, `${tile.name} 통행료`);
        if (paid && !p.bankrupt) {
          owner.stats.tollsEarned += toll;
          Engine.addLog(state, `💵 ${p.name}님 → ${owner.name}님 ${tile.name} 통행료 ${toll}만 원`, 'warn');
        }
      }

      renderAll();
      await wait(650);
      busy = false;
      finishCurrentTurn(p.bankrupt ? false : extraTurn);
    }
  }

  // ================= BUY / BUILD (별장 · 빌딩 · 호텔) =================
  async function handleBuyOrUpgrade(p, tileIndex, isUpgrade) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];

    if (Engine.isPlayerAI(p)) {
      await wait(550);
      const lvl = Engine.chooseAiBuildLevel(state, p.id, tileIndex);
      if (lvl !== null) {
        const res = Engine.buyOrBuild(state, p.id, tileIndex, lvl);
        if (res.ok) {
          if (lvl === 3) {
            Sound.playSfx('hotel');
            launchConfetti(45);
            showSplash('🏨', `${tile.name} 호텔 완성!`, `통행료 ${Engine.getTileToll(state, tileIndex)}만 원!`, 1200);
            Sound.speakKorean(`${p.name}님, ${tile.name}에 빨간 호텔을 지었어요!`);
          } else {
            Sound.playSfx('buy');
            showSplash(tile.type === 'special_asset' ? tile.icon : '📜', `${tile.name} ${isUpgrade ? '건설!' : '증서 구입!'}`, `-${res.cost}만 원`, 900);
          }
          renderAll();
          await wait(650);
        }
      }
      return;
    }

    // 특수 증서 (제주도·콩코드·부산·유람선·컬럼비아·서울)
    if (tile.type === 'special_asset') {
      if (p.cash < tile.price) {
        showToast(`💵 현금이 부족해 ${tile.name}을(를) 구입할 수 없어요 (${tile.price}만 필요)`);
        await wait(650);
        return;
      }
      const buy = await openModal({
        icon: tile.icon,
        kicker: tile.isFlagship ? '👑 오리지널 부루마불 최고 명품 증서' : '📜 특수 씨앗증서',
        title: `${tile.flag} ${tile.name}`,
        accent: tile.isFlagship
          ? 'linear-gradient(135deg, #d97706, #dc2626)'
          : 'linear-gradient(135deg, #0891b2, #0284c7)',
        bodyHtml: `
          <div class="deed-summary"><span>씨앗증서 가격</span><strong style="color:#0f766e;">${tile.price}만 원</strong></div>
          <div class="deed-summary"><span>고정 통행료</span><strong style="color:#dc2626;">${tile.toll}만 원</strong></div>
          <p style="margin:0; font-size:0.88rem; color:#475569; line-height:1.5;">${tile.desc}</p>
        `,
        buttons: [
          { label: '안 살래요', value: false, className: 'btn-ghost' },
          { label: `📜 ${tile.price}만 원으로 구입!`, value: true, className: 'btn-emerald' }
        ]
      });
      if (buy) {
        const res = Engine.buyOrBuild(state, p.id, tileIndex, 0);
        if (res.ok) {
          Sound.playSfx(tile.isFlagship ? 'hotel' : 'buy');
          if (tile.isFlagship) launchConfetti(60);
          showSplash(tile.icon, `${tile.name} 구입!`, `통행료 ${tile.toll}만 원!`, 1050);
          Sound.speakKorean(`${p.name}님, ${tile.name} 씨앗증서를 구입했어요!`);
          renderAll();
          await wait(550);
        }
      }
      return;
    }

    // 일반 도시 (씨앗증서 + 별장·빌딩·호텔 건설)
    const grp = Data.COLOR_GROUPS[tile.group];
    const maxLvl = Engine.getMaxBuildableLevel(state, p.id, tileIndex);
    const minLvl = isUpgrade ? own.level + 1 : 0;
    const minCost = Engine.getBuildCost(state, tileIndex, minLvl);
    if (p.cash < minCost) {
      showToast(`💵 현금이 부족해요! (최소 ${minCost}만 원 필요)`);
      await wait(650);
      return;
    }

    const levelMeta = [
      { lvl: 0, visual: '<span style="font-size:1.45rem;">📜</span>', name: '대지만 구입' },
      { lvl: 1, visual: renderBuildingBlocks(1, true), name: '별장 건설 (초록)' },
      { lvl: 2, visual: renderBuildingBlocks(2, true), name: '빌딩 건설 (파랑)' },
      { lvl: 3, visual: renderBuildingBlocks(3, true), name: '호텔 건설 (빨강)' }
    ];

    let selectedLvl = minLvl;
    for (let l = maxLvl; l >= minLvl; l--) {
      if (p.cash >= Engine.getBuildCost(state, tileIndex, l)) { selectedLvl = l; break; }
    }

    const optionsHtml = levelMeta
      .filter((m) => m.lvl >= minLvl && m.lvl <= maxLvl)
      .map((m) => {
        const cost = Engine.getBuildCost(state, tileIndex, m.lvl);
        const canAfford = p.cash >= cost;
        return `
          <button type="button"
            class="build-opt${m.lvl === selectedLvl ? ' selected' : ''}"
            data-level="${m.lvl}"
            ${canAfford ? '' : 'disabled'}>
            <div style="min-height:30px; display:flex; align-items:flex-end; gap:4px;">${m.visual}</div>
            <span class="build-opt-name">${m.name}</span>
            <span class="build-opt-cost">${cost}만 원</span>
            <span class="build-opt-toll">통행료 ${tile.tolls[m.lvl]}만</span>
          </button>
        `;
      })
      .join('');

    const chosenLevel = await openModal({
      icon: tile.flag,
      kicker: `${grp.name} · ${isUpgrade ? '내 도시 건물 추가' : '씨앗증서 구입'}`,
      title: `${tile.name} (${tile.country})`,
      accent: `linear-gradient(135deg, ${grp.color}, ${grp.border})`,
      bodyHtml: `
        <div class="deed-summary">
          <span>내 현금: <strong>${p.cash}만 원</strong></span>
          <span style="font-size:0.82rem; color:#64748b;">${tile.lapsHint || (maxLvl < 3 ? '첫 바퀴는 빌딩까지!' : '호텔까지 건설 가능!')}</span>
        </div>
        <div class="build-options">${optionsHtml}</div>
        <p style="margin:0; font-size:0.8rem; color:#64748b; text-align:center;">${tile.desc}</p>
      `,
      buttons: [
        { label: '안 지을래요', value: null, className: 'btn-ghost' },
        { id: 'btn-confirm-build', label: '건설하기', value: 'confirm', className: 'btn-emerald' }
      ],
      onMount(bodyEl, footerEl, done) {
        const confirmBtn = footerEl.querySelector('#btn-confirm-build');
        const sync = () => {
          const c = Engine.getBuildCost(state, tileIndex, selectedLvl);
          confirmBtn.textContent = selectedLvl === 3 ? `🏨 호텔 건설! (${c}만 원)` : `확정 (${c}만 원)`;
        };
        sync();
        bodyEl.querySelectorAll('.build-opt').forEach((opt) => {
          opt.addEventListener('click', () => {
            Sound.playSfx('click');
            selectedLvl = Number(opt.dataset.level);
            bodyEl.querySelectorAll('.build-opt').forEach((o) => o.classList.remove('selected'));
            opt.classList.add('selected');
            sync();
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
        if (chosenLevel === 3) {
          Sound.playSfx('hotel');
          launchConfetti(50);
          showSplash('🏨', `${tile.name} 호텔 완성!`, `통행료 ${Engine.getTileToll(state, tileIndex)}만 원!`, 1250);
          Sound.speakKorean(`멋져요! ${p.name}님, ${tile.name}에 빨간 호텔을 완성했어요!`);
        } else {
          Sound.playSfx('buy');
          showSplash('🏗️', `${tile.name} ${chosenLevel === 0 ? '구입!' : '건설!'}`, `-${res.cost}만 원`, 900);
          Sound.speakKorean(`${p.name}님, ${tile.name} 씨앗증서를 얻었어요!`);
        }
        renderAll();
        await wait(550);
      }
    }
  }

  // ================= GOLDEN KEY (정통 24장) =================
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
        kicker: '오리지널 황금열쇠 카드',
        title: `${p.emoji} ${p.name}님이 뽑았어요!`,
        accent: 'linear-gradient(135deg, #d97706, #b45309)',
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
        if (card.item === 'pass') p.passCards += 1;
        Sound.playSfx('coin');
        break;

      case 'gain':
        p.cash += card.amount;
        Sound.playSfx('coin');
        showSplash('💵', `+${card.amount}만 원!`, card.title, 950);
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

      case 'half_sale': {
        const res = Engine.executeHalfSale(state, p.id);
        if (res.sold) {
          Sound.playSfx('pay');
          showSplash('🏷️', '반액 대매출!', `${res.tileName} → 은행 반값 매각 (+${res.refund}만)`, 1350);
          Sound.speakKorean(`어머나! 반액 대매출로 ${res.tileName}을 은행에 반값으로 팔았어요!`);
        } else {
          showToast('🏷️ 보유한 부동산이 없어 반액 대매출을 무사히 넘겼어요!');
        }
        break;
      }

      case 'building_tax': {
        const tax = Engine.calculateBuildingTax(state, p.id, card);
        if (tax.total > 0) {
          Sound.playSfx('pay');
          showSplash(card.icon, `${card.title} ${tax.total}만 원`, `별장 ${tax.villas} · 빌딩 ${tax.buildings} · 호텔 ${tax.hotels}`, 1200);
          await payMoneyWithCheck(p, tax.total, null, card.title);
        } else {
          showToast(`${card.icon} 보유한 건물이 없어 납부할 금액이 0원이에요!`);
        }
        break;
      }

      case 'pay_bank':
        Sound.playSfx('pay');
        await payMoneyWithCheck(p, card.amount, null, card.title);
        break;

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

  // ================= PAYMENT & BANK HALF-SALE =================
  async function payMoneyWithCheck(p, amount, creditorId, reason) {
    if (p.cash >= amount) {
      p.cash -= amount;
      if (creditorId !== null && creditorId !== p.id && state.players[creditorId] && !state.players[creditorId].bankrupt) {
        state.players[creditorId].cash += amount;
      }
      renderPlayersHud();
      return true;
    }

    if (Engine.getMaxRecoverableCash(state, p.id) < amount) {
      Sound.playSfx('island');
      showSplash('💥', `${p.name} 파산!`, `${reason} ${amount}만 원을 갚지 못했어요`, 1400);
      Sound.speakKorean(`아쉽지만 ${p.name}님이 파산했어요!`);
      Engine.declareBankruptcy(state, p.id, creditorId);
      renderAll();
      positionTokens();
      await wait(900);
      return false;
    }

    if (Engine.isPlayerAI(p)) {
      const toSell = Engine.chooseAiTilesToSell(state, p.id, amount - p.cash);
      for (const idx of toSell) Engine.sellTile(state, p.id, idx);
      p.cash -= amount;
      if (creditorId !== null && creditorId !== p.id && state.players[creditorId]) {
        state.players[creditorId].cash += amount;
      }
      renderAll();
      await wait(500);
      return true;
    }

    // Human: 오리지널 은행 반액 매각 모달 (건물만 반액 매각 or 증서 전체 반액 매각!)
    while (p.cash < amount) {
      const owned = Engine.getPlayerOwnedTiles(state, p.id);
      if (!owned.length) break;

      const shortBy = amount - p.cash;
      const action = await openModal({
        icon: '🏦',
        kicker: '은행 긴급 매각 (오리지널 반액 50%)',
        title: `${reason} ${amount}만 원 필요`,
        accent: 'linear-gradient(135deg, #dc2626, #ea580c)',
        bodyHtml: `
          <div class="deed-summary">
            <span>현재 현금: <strong>${p.cash}만 원</strong></span>
            <strong style="color:#dc2626;">부족액: ${shortBy}만 원</strong>
          </div>
          <p style="margin:0; font-size:0.84rem; color:#475569;">
            건물만 은행에 반값으로 팔아 땅을 지키거나, 도시 증서 전체를 반값으로 매각할 수 있어요!
          </p>
          <div class="sell-list">
            ${owned.map((idx) => {
              const t = Data.BOARD_TILES[idx];
              const own = state.ownership[idx];
              const fullVal = Engine.getTileSellValue(state, idx);
              const bVal = Engine.getBuildingsOnlySellValue(state, idx);
              return `
                <div class="sell-row">
                  <span><strong>${t.flag || t.icon} ${t.name}</strong> ${renderBuildingBlocks(own.level)}</span>
                  <div class="sell-row-btns">
                    ${bVal > 0 ? `<button type="button" class="btn btn-amber btn-xs" data-sell-b="${idx}">건물 +${bVal}만</button>` : ''}
                    <button type="button" class="btn btn-rose btn-xs" data-sell-all="${idx}">증서 +${fullVal}만</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `,
        buttons: [],
        onMount(bodyEl, _footerEl, done) {
          bodyEl.querySelectorAll('[data-sell-b]').forEach((b) => {
            b.addEventListener('click', () => { Sound.playSfx('coin'); done({ kind: 'buildings', idx: Number(b.dataset.sellB) }); });
          });
          bodyEl.querySelectorAll('[data-sell-all]').forEach((b) => {
            b.addEventListener('click', () => { Sound.playSfx('coin'); done({ kind: 'all', idx: Number(b.dataset.sellAll) }); });
          });
        }
      });

      if (action && action.kind === 'buildings') {
        Engine.sellBuildingsOnly(state, p.id, action.idx);
        renderAll();
      } else if (action && action.kind === 'all') {
        Engine.sellTile(state, p.id, action.idx);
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

    if (state.winner) { showVictoryModal(); return; }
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
        aiTimer = setTimeout(() => executeDiceRoll(false), Math.round(700 / prefs.speed));
      } else {
        showToast(`✨ ${p.name}님 더블! 주사위를 한 번 더 굴리세요!`);
      }
      return;
    }

    const res = Engine.advanceTurn(state);
    renderAll();
    saveMatch();
    if (res.gameover) { showVictoryModal(); return; }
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
    Sound.speakKorean(`축하합니다! ${winnerPlayer.name}님이 부루마불 세계여행에서 우승했어요!`);

    const medals = ['🥇', '🥈', '🥉', '4️⃣'];
    const podiumHtml = rankings
      .map((r, i) => `
        <div class="podium-row ${i === 0 ? 'rank-1' : ''}">
          <div>
            <strong>${medals[i] || `${i + 1}위`} ${r.emoji} ${r.name}</strong>
            <div style="font-size:0.78rem; color:#64748b;">
              씨앗증서 ${r.tileCount}장 · 호텔 ${r.hotels}채 · 현금 ${r.cash}만
            </div>
          </div>
          <strong style="font-family:var(--font-display); font-size:1.12rem; color:#0f766e;">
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

  // ================= WALLET & DEED INSPECTOR =================
  async function openWalletModal(playerId) {
    if (!state) return;
    const p = state.players[playerId !== undefined ? playerId : state.turnIndex];
    const owned = Engine.getPlayerOwnedTiles(state, p.id);
    const netWorth = Engine.getPlayerNetWorth(state, p.id);

    const deedsHtml = owned.length
      ? `<div class="deed-wallet-grid">${owned.map((idx) => {
          const t = Data.BOARD_TILES[idx];
          const own = state.ownership[idx];
          const col = t.type === 'city' ? Data.COLOR_GROUPS[t.group].color : (t.isFlagship ? '#d97706' : '#0891b2');
          return `
            <div class="mini-deed-card">
              <div class="mini-deed-top" style="--deed-color:${col};">
                <span>${t.flag || t.icon} ${t.name}</span>
                <span>${renderBuildingBlocks(own.level)}</span>
              </div>
              <div class="mini-deed-body">
                <span>통행료</span>
                <strong style="color:#0f766e;">${Engine.getTileToll(state, idx)}만 원</strong>
              </div>
            </div>
          `;
        }).join('')}</div>`
      : '<p style="margin:0; font-size:0.88rem; color:#64748b; text-align:center; padding:12px 0;">아직 보유한 씨앗증서가 없어요!</p>';

    await openModal({
      icon: p.emoji,
      kicker: '오리지널 부루마불 지갑 · 씨앗증서함',
      title: `${p.name}님의 재산 (${netWorth}만 원)`,
      accent: `linear-gradient(135deg, ${p.color}, ${p.dark})`,
      closable: true,
      bodyHtml: `
        <div>
          <div style="font-size:0.8rem; font-weight:800; color:#64748b; margin-bottom:6px;">💵 보유 지폐 (현금 ${p.cash}만 원)</div>
          <div class="banknote-strip">${renderBanknotesHtml(p.cash)}</div>
        </div>
        <div class="deed-summary">
          <span>🎫 우대권 <strong>${p.passCards}장</strong></span>
          <span>🗝️ 무인도 탈출권 <strong>${p.escapeCards}장</strong></span>
        </div>
        <div>
          <div style="font-size:0.8rem; font-weight:800; color:#64748b; margin-bottom:6px;">📜 보유 씨앗증서 (${owned.length}장)</div>
          ${deedsHtml}
        </div>
      `,
      buttons: [{ label: '닫기', value: null, className: 'btn-sky' }]
    });
  }

  async function onTileClicked(tileIndex) {
    if (!state) return;
    const p = state.players[state.turnIndex];

    if (state.phase === 'space_select' && !busy && !Engine.isPlayerAI(p)) {
      if (tileIndex === 30) {
        showToast('🚀 현재 우주여행 칸이에요! 다른 칸을 골라주세요.');
        return;
      }
      await launchSpaceRocketTo(p, tileIndex);
      return;
    }

    Sound.playSfx('click');
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    const owner = own.ownerId !== null ? state.players[own.ownerId] : null;
    const toll = Engine.getTileToll(state, tileIndex);

    if (tile.type === 'city') {
      const grp = Data.COLOR_GROUPS[tile.group];
      const rows = [
        ['📜 대지료 (기본)', tile.tolls[0], 0],
        [`${renderBuildingBlocks(1)} 별장 (+${tile.build.villa}만)`, tile.tolls[1], 1],
        [`${renderBuildingBlocks(2)} 빌딩 (+${tile.build.building}만)`, tile.tolls[2], 2],
        [`${renderBuildingBlocks(3)} 호텔 (+${tile.build.hotel}만)`, tile.tolls[3], 3]
      ];
      await openModal({
        icon: tile.flag,
        kicker: `${grp.name} · 씨앗증서`,
        title: `${tile.name} (${tile.country})`,
        accent: `linear-gradient(135deg, ${grp.color}, ${grp.border})`,
        closable: true,
        bodyHtml: `
          <div class="deed-summary">
            <span>주인: ${owner ? `${owner.emoji} ${owner.name}` : '미소유 (은행)'}</span>
            <strong>${owner ? `현재 통행료 ${toll}만` : `땅값 ${tile.price}만`}</strong>
          </div>
          <table class="toll-table">
            <thead><tr><th>건물 단계</th><th style="text-align:right;">통행료</th></tr></thead>
            <tbody>
              ${rows.map(([label, tVal, lvl]) => `
                <tr class="${owner && own.level === lvl ? 'current-lvl' : ''}">
                  <td>${label}</td>
                  <td>${tVal}만 원</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <p style="margin:0; font-size:0.82rem; color:#64748b;">${tile.desc}</p>
        `,
        buttons: [{ label: '닫기', value: null, className: 'btn-sky' }]
      });
    } else if (tile.type === 'special_asset') {
      await openModal({
        icon: tile.icon,
        kicker: tile.isFlagship ? '👑 오리지널 부루마불 최강 도시' : '📜 특수 씨앗증서',
        title: `${tile.flag} ${tile.name}`,
        accent: tile.isFlagship
          ? 'linear-gradient(135deg, #d97706, #dc2626)'
          : 'linear-gradient(135deg, #0891b2, #0284c7)',
        closable: true,
        bodyHtml: `
          <div class="deed-summary">
            <span>주인: ${owner ? `${owner.emoji} ${owner.name}` : '미소유 (은행)'}</span>
            <strong>구입 ${tile.price}만 · 통행료 ${tile.toll}만</strong>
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
        accent: 'linear-gradient(135deg, #0f766e, #0284c7)',
        closable: true,
        bodyHtml: `<p style="margin:0; font-size:0.95rem; color:#334155; line-height:1.55;">${tile.desc}</p>`,
        buttons: [{ label: '알겠어요!', value: null, className: 'btn-sky' }]
      });
    }
  }

  async function openRulesModal() {
    await openModal({
      icon: '📖',
      kicker: '씨앗사 정통 오리지널 부루마불',
      title: '정통 부루마불 게임 방법',
      accent: 'linear-gradient(135deg, #0f766e, #0284c7)',
      closable: true,
      bodyHtml: `
        <div class="rules-grid">
          <div class="rule-box"><strong>🎲 1. 주사위 & 더블</strong><br/>주사위 2개를 굴려 시계 방향으로 세계를 여행해요. 같은 숫자가 나오면 <strong>더블(한 번 더!)</strong>, 3번 연속 더블이면 무인도로 갑니다.</div>
          <div class="rule-box"><strong>🏗️ 2. 씨앗증서 & 별장·빌딩·호텔</strong><br/>빈 도시에 도착하면 씨앗증서를 사고 <strong>초록 별장 → 파랑 빌딩 → 빨강 호텔</strong>을 차례로 지어요! (첫 바퀴는 빌딩까지, 한 바퀴 돌면 호텔까지!)</div>
          <div class="rule-box"><strong>🔑 3. 정통 황금열쇠 24장</strong><br/><strong>🎫 우대권</strong>(통행료 1회 면제), <strong>🗝️ 무인도 탈출권</strong>, <strong>🏷️ 반액 대매출</strong>, <strong>🧾 정기종합소득세</strong>, <strong>제주·부산·서울 관광여행</strong> 등 원작의 짜릿한 반전이 가득해요.</div>
          <div class="rule-box"><strong>🎁 4. 사회복지기금 & 🚀 우주여행 & 🏦 반액 매각</strong><br/>기금 접수처(15만)에 쌓인 돈을 수령처에서 한 방에 잭팟! 현금이 부족하면 건물만 반값에 팔거나 증서를 은행에 반액 매각해 버틸 수 있어요. 끝까지 살아남거나(정통전) 25턴 종료 시 총자산 1위가 우승!</div>
        </div>
      `,
      buttons: [{ label: '신나게 세계여행 출발!', value: true, className: 'btn-hero' }]
    });
  }

  // ================= EVENT BINDINGS =================
  function bindEvents() {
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

    el.btnStartGame.addEventListener('click', () => { Sound.playSfx('click'); startNewGame(); });
    el.btnResumeGame.addEventListener('click', () => { Sound.playSfx('click'); resumeSavedGame(); });
    el.btnDiscardSave.addEventListener('click', () => {
      Sound.playSfx('click');
      clearSavedMatch();
      renderLobby();
      showToast('저장된 게임을 지웠어요.');
    });
    el.btnLobbyRules.addEventListener('click', () => { Sound.playSfx('click'); openRulesModal(); });

    el.btnRoll.addEventListener('click', () => {
      if (!el.btnRoll.disabled) executeDiceRoll(false);
    });

    document.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (action === 'open-wallet') {
          Sound.playSfx('click');
          openWalletModal();
        } else if (action === 'toggle-sfx') {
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

    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state && !el.gameScreen.classList.contains('hidden')) positionTokens();
      }, 180);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    // Native touch guards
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
      try { await deferredInstallPrompt.userChoice; } catch (_) {}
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
      showToast('🎉 오리지널 부루마불 앱이 설치되었어요!');
    });

    if (
      'serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  function init() {
    loadPrefs();
    Sound.configure({ sfxEnabled: prefs.sfxEnabled, ttsEnabled: prefs.ttsEnabled, onToast: showToast });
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
