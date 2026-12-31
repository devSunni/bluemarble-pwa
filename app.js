(function () {
  'use strict';

  const Data = window.BlueMarbleData;
  const Engine = window.BlueMarbleEngine;
  const Sound = window.BlueMarbleSound;

  const STORAGE_PREFS_KEY = 'bluemarble_classic_prefs_v3';
  const STORAGE_GAME_KEY = 'bluemarble_classic_match_v3';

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

  // Offline Crisp Vector SVG Flags (23 countries — works identically on Windows/Android/iOS/TV!)
  const FLAG_SHAPES = {
    KR: '<rect width="24" height="16" fill="#fff"/><circle cx="12" cy="8" r="4.2" fill="#dc2626"/><path d="M12,8 A4.2,4.2 0 0,1 16.2,8 A2.1,2.1 0 0,1 12,8 A2.1,2.1 0 0,0 7.8,8 A4.2,4.2 0 0,0 12,12.2 Z" fill="#2563eb"/><path d="M4,4 l3,-2 M4,6 l3,-2 M17,2 l3,2 M17,4 l3,2 M4,12 l3,2 M17,14 l3,-2" stroke="#1e293b" stroke-width="1"/>',
    TW: '<rect width="24" height="16" fill="#dc2626"/><rect width="12" height="8.5" fill="#1d4ed8"/><circle cx="6" cy="4.2" r="2.2" fill="#fff"/>',
    CN: '<rect width="24" height="16" fill="#dc2626"/><circle cx="5.5" cy="5" r="2" fill="#facc15"/><circle cx="9.5" cy="3" r="0.7" fill="#facc15"/><circle cx="10.5" cy="5.5" r="0.7" fill="#facc15"/><circle cx="9.5" cy="8" r="0.7" fill="#facc15"/>',
    PH: '<rect width="24" height="8" fill="#1d4ed8"/><rect y="8" width="24" height="8" fill="#dc2626"/><polygon points="0,0 10,8 0,16" fill="#fff"/><circle cx="3.8" cy="8" r="1.8" fill="#facc15"/>',
    SG: '<rect width="24" height="8" fill="#dc2626"/><rect y="8" width="24" height="8" fill="#fff"/><circle cx="5.5" cy="4" r="2.3" fill="#fff"/><circle cx="6.6" cy="4" r="2" fill="#dc2626"/>',
    EG: '<rect width="24" height="5.3" fill="#dc2626"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#111827"/><circle cx="12" cy="8" r="1.4" fill="#d97706"/>',
    TR: '<rect width="24" height="16" fill="#dc2626"/><circle cx="10" cy="8" r="3.8" fill="#fff"/><circle cx="11.3" cy="8" r="3" fill="#dc2626"/><circle cx="15.2" cy="8" r="1.1" fill="#fff"/>',
    GR: '<rect width="24" height="16" fill="#1d4ed8"/><rect y="2" width="24" height="2" fill="#fff"/><rect y="6" width="24" height="2" fill="#fff"/><rect y="10" width="24" height="2" fill="#fff"/><rect y="14" width="24" height="2" fill="#fff"/><rect width="10" height="9" fill="#1d4ed8"/><rect x="4" width="2" height="9" fill="#fff"/><rect y="3.5" width="10" height="2" fill="#fff"/>',
    DK: '<rect width="24" height="16" fill="#dc2626"/><rect x="7" width="3" height="16" fill="#fff"/><rect y="6.5" width="24" height="3" fill="#fff"/>',
    SE: '<rect width="24" height="16" fill="#1d4ed8"/><rect x="7" width="3" height="16" fill="#facc15"/><rect y="6.5" width="24" height="3" fill="#facc15"/>',
    CH: '<rect width="24" height="16" fill="#dc2626"/><rect x="10.2" y="3.5" width="3.6" height="9" fill="#fff"/><rect x="7.5" y="6.2" width="9" height="3.6" fill="#fff"/>',
    DE: '<rect width="24" height="5.3" fill="#111827"/><rect y="5.3" width="24" height="5.4" fill="#dc2626"/><rect y="10.7" width="24" height="5.3" fill="#facc15"/>',
    CA: '<rect width="24" height="16" fill="#dc2626"/><rect x="6" width="12" height="16" fill="#fff"/><polygon points="12,4 14,8 16,7.5 13.5,10.5 14,12 10,12 10.5,10.5 8,7.5 10,8" fill="#dc2626"/>',
    AR: '<rect width="24" height="5.3" fill="#38bdf8"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#38bdf8"/><circle cx="12" cy="8" r="1.8" fill="#f59e0b"/>',
    BR: '<rect width="24" height="16" fill="#16a34a"/><polygon points="12,2.2 21,8 12,13.8 3,8" fill="#facc15"/><circle cx="12" cy="8" r="3.1" fill="#1d4ed8"/>',
    AU: '<rect width="24" height="16" fill="#1e3a8a"/><rect width="11" height="8" fill="#1d4ed8"/><path d="M0,0 L11,8 M11,0 L0,8" stroke="#fff" stroke-width="1.4"/><rect x="4.6" width="1.8" height="8" fill="#dc2626"/><rect y="3.1" width="11" height="1.8" fill="#dc2626"/><circle cx="18" cy="5" r="1" fill="#fff"/><circle cx="19" cy="11" r="1.1" fill="#fff"/><circle cx="15" cy="12" r="0.9" fill="#fff"/>',
    US: '<rect width="24" height="16" fill="#fff"/><rect y="0" width="24" height="2" fill="#dc2626"/><rect y="4" width="24" height="2" fill="#dc2626"/><rect y="8" width="24" height="2" fill="#dc2626"/><rect y="12" width="24" height="2" fill="#dc2626"/><rect width="11" height="8.5" fill="#1e3a8a"/><circle cx="3" cy="3" r="0.8" fill="#fff"/><circle cx="6" cy="3" r="0.8" fill="#fff"/><circle cx="9" cy="3" r="0.8" fill="#fff"/><circle cx="4.5" cy="5.8" r="0.8" fill="#fff"/><circle cx="7.5" cy="5.8" r="0.8" fill="#fff"/>',
    PT: '<rect width="9.5" height="16" fill="#15803d"/><rect x="9.5" width="14.5" height="16" fill="#dc2626"/><circle cx="9.5" cy="8" r="2.7" fill="#facc15"/>',
    ES: '<rect width="24" height="4" fill="#dc2626"/><rect y="4" width="24" height="8" fill="#facc15"/><rect y="12" width="24" height="4" fill="#dc2626"/><rect x="6" y="6.2" width="3" height="3.6" rx="0.6" fill="#b45309"/>',
    JP: '<rect width="24" height="16" fill="#fff"/><circle cx="12" cy="8" r="4.2" fill="#dc2626"/>',
    FR: '<rect width="8" height="16" fill="#1d4ed8"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#dc2626"/>',
    IT: '<rect width="8" height="16" fill="#16a34a"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#dc2626"/>',
    GB: '<rect width="24" height="16" fill="#1e3a8a"/><path d="M0,0 L24,16 M24,0 L0,16" stroke="#fff" stroke-width="3"/><path d="M0,0 L24,16 M24,0 L0,16" stroke="#dc2626" stroke-width="1.3"/><rect x="9.5" width="5" height="16" fill="#fff"/><rect y="5.5" width="24" height="5" fill="#fff"/><rect x="10.6" width="2.8" height="16" fill="#dc2626"/><rect y="6.6" width="24" height="2.8" fill="#dc2626"/>'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderFlagSvg(code, width = 18, extraClass = '') {
    if (!code || !FLAG_SHAPES[code]) return '';
    const height = Math.round((width * 2) / 3);
    return `<svg class="flag-svg ${extraClass}" viewBox="0 0 24 16" width="${width}" height="${height}" aria-hidden="true">${FLAG_SHAPES[code]}</svg>`;
  }

  // Distinct 3D-Style SVG Building Miniatures (Green Villa / Blue Building / Red Crown Hotel)
  function renderBuildingSvg(kind, large = false) {
    const cls = large ? 'bldg-svg bldg-svg-lg' : 'bldg-svg bldg-svg-tile';
    if (kind === 'villa') {
      return `<svg class="${cls}" viewBox="0 0 24 24" aria-label="별장">
        <path d="M3,12 L12,4 L21,12 Z" fill="#15803d" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>
        <rect x="5.5" y="11.5" width="13" height="10" rx="1.8" fill="#22c55e" stroke="#fff" stroke-width="1.6"/>
        <rect x="9.5" y="14.5" width="5" height="5" rx="1" fill="#fef08a"/>
        <rect x="15.5" y="5.5" width="3" height="4.5" rx="0.8" fill="#166534"/>
      </svg>`;
    }
    if (kind === 'building') {
      return `<svg class="${cls}" viewBox="0 0 24 28" aria-label="빌딩">
        <rect x="11" y="1" width="2" height="4" fill="#93c5fd"/>
        <rect x="5" y="4.5" width="14" height="21" rx="2.2" fill="#2563eb" stroke="#fff" stroke-width="1.8"/>
        <rect x="8" y="8" width="3" height="3" rx="0.6" fill="#fef08a"/>
        <rect x="13" y="8" width="3" height="3" rx="0.6" fill="#fef08a"/>
        <rect x="8" y="13.5" width="3" height="3" rx="0.6" fill="#fef08a"/>
        <rect x="13" y="13.5" width="3" height="3" rx="0.6" fill="#fef08a"/>
        <rect x="10" y="19.5" width="4" height="5.5" rx="0.8" fill="#bfdbfe"/>
      </svg>`;
    }
    // hotel
    return `<svg class="${cls}" viewBox="0 0 30 28" aria-label="호텔">
      <polygon points="8,7 10,2 15,5.5 20,2 22,7" fill="#facc15" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>
      <rect x="3" y="7" width="24" height="18.5" rx="2.6" fill="#dc2626" stroke="#fff" stroke-width="1.8"/>
      <rect x="6.5" y="10.5" width="3.5" height="3.2" rx="0.7" fill="#fef08a"/>
      <rect x="13.2" y="10.5" width="3.5" height="3.2" rx="0.7" fill="#fef08a"/>
      <rect x="20" y="10.5" width="3.5" height="3.2" rx="0.7" fill="#fef08a"/>
      <path d="M11.5,25 V19.5 A3.5,3.5 0 0,1 18.5,19.5 V25 Z" fill="#facc15"/>
    </svg>`;
  }

  function renderBuildingBlocks(level, large = false) {
    if (level <= 0) return '';
    if (level === 1) return renderBuildingSvg('villa', large);
    if (level === 2) return renderBuildingSvg('villa', large) + renderBuildingSvg('building', large);
    return renderBuildingSvg('villa', large) + renderBuildingSvg('building', large) + renderBuildingSvg('hotel', large);
  }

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
  let gameSessionId = 0; // Monotonic session guard preventing stale async turn leaks!
  let activeModalKind = null; // null | 'info' | 'game'
  let activeModalClosable = false;
  let activeModalResolve = null;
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
    fxLayer: document.getElementById('fx-layer'),
    welfareWidget: document.getElementById('welfare-widget'),
    keyWidget: document.getElementById('key-widget'),
    welfareAmount: document.getElementById('welfare-amount'),
    keyDeckCount: document.getElementById('key-deck-count'),
    legendBlocks: document.getElementById('legend-blocks'),
    turnBanner: document.getElementById('turn-banner'),
    turnBannerEmoji: document.getElementById('turn-banner-emoji'),
    turnBannerText: document.getElementById('turn-banner-text'),
    turnDoubleBadge: document.getElementById('turn-double-badge'),
    diceArena: document.getElementById('dice-arena'),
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
    walletMobileCount: document.getElementById('wallet-mobile-count'),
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

  // ================= UTILS & FX =================
  function isStale(sid) {
    return sid !== gameSessionId || !state;
  }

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

  function spawnCashFloat(tileIndex, delta, playerId = null) {
    if (!delta || !tileElements[tileIndex]) return;
    const tileEl = tileElements[tileIndex];
    const badge = document.createElement('div');
    badge.className = `cash-float ${delta > 0 ? 'gain' : 'loss'}`;
    badge.textContent = delta > 0 ? `+${delta}만 💰` : `${delta}만 💸`;
    badge.style.left = `${tileEl.offsetLeft + tileEl.offsetWidth / 2}px`;
    badge.style.top = `${tileEl.offsetTop + tileEl.offsetHeight * 0.35}px`;
    el.fxLayer.appendChild(badge);
    setTimeout(() => badge.remove(), 1100);

    if (playerId !== null) {
      const cardCash = el.playersPanel.querySelector(`.player-card[data-pid="${playerId}"] .p-cash`);
      if (cardCash) {
        const cls = delta > 0 ? 'cash-gain' : 'cash-loss';
        cardCash.classList.remove('cash-gain', 'cash-loss');
        void cardCash.offsetWidth;
        cardCash.classList.add(cls);
      }
    }
  }

  function celebrateClaimedTile(tileIndex) {
    const div = tileElements[tileIndex];
    if (!div) return;
    div.classList.remove('just-claimed');
    void div.offsetWidth;
    div.classList.add('just-claimed');
    setTimeout(() => div.classList.remove('just-claimed'), 700);
  }

  function renderBanknotesHtml(cash) {
    const notes = Engine.getBanknoteBreakdown(cash);
    if (!notes.length) return '<span style="font-size:0.84rem; color:#64748b;">보유 현금 0원</span>';
    return notes
      .map((n) => `
        <div class="banknote-bill${n.count > 1 ? ' stacked' : ''}" style="--note-color:${n.color}; --note-bg:${n.bg};">
          <span class="bill-oval">${n.label}</span>
          <strong class="bill-count">×${n.count}</strong>
        </div>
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
      if (
        !parsed ||
        parsed.version !== 3 ||
        !Array.isArray(parsed.players) ||
        parsed.players.length < 2 ||
        parsed.players.length > 4 ||
        !Array.isArray(parsed.ownership) ||
        parsed.ownership.length !== 40 ||
        !Number.isInteger(parsed.turnIndex) ||
        parsed.turnIndex < 0 ||
        parsed.turnIndex >= parsed.players.length ||
        !Array.isArray(parsed.keyDeck)
      ) {
        return null;
      }
      parsed.maxTurns = parsed.maxTurns === null ? Infinity : parsed.maxTurns;
      if (parsed.phase !== 'gameover' && parsed.phase !== 'space_select') {
        parsed.phase = 'ready';
      }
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

  // ================= MODAL SYSTEM (RE-ENTRANCY SAFE) =================
  function openModal({ iconHtml, icon, kicker, title, accent, bodyHtml, buttons, closable = false, isDeed = false, kind = 'game', onMount }) {
    // Prevent info modal from overwriting an active game-required modal
    if (kind === 'info' && activeModalKind === 'game') {
      return Promise.resolve(null);
    }
    // If a game modal opens while an info modal is shown, cleanly close the info modal first
    if (activeModalResolve) {
      closeModal(null);
    }

    return new Promise((resolve) => {
      activeModalResolve = resolve;
      activeModalKind = kind;
      activeModalClosable = Boolean(closable);

      el.modalCard.classList.toggle('is-deed', Boolean(isDeed));
      if (iconHtml) el.modalIcon.innerHTML = iconHtml;
      else el.modalIcon.textContent = icon || '📜';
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
          if (typeof btnDef.onClick === 'function') {
            const ret = btnDef.onClick();
            if (ret === false) return;
          }
          closeModal(btnDef.value);
        });
        el.modalFooter.appendChild(b);
      });

      el.modalBackdrop.classList.remove('hidden');
      el.modalCard.focus({ preventScroll: true });
      if (typeof onMount === 'function') onMount(el.modalBody, el.modalFooter, closeModal);
    });
  }

  function closeModal(result = null) {
    el.modalBackdrop.classList.add('hidden');
    activeModalKind = null;
    activeModalClosable = false;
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

  el.modalBackdrop.addEventListener('click', (e) => {
    if (e.target === el.modalBackdrop && activeModalClosable) {
      Sound.playSfx('click');
      closeModal(null);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeModalClosable && !el.modalBackdrop.classList.contains('hidden')) {
      Sound.playSfx('click');
      closeModal(null);
    }
  });

  function canOpenInfoModal() {
    if (activeModalKind === 'game') return false;
    if (el.gameScreen.classList.contains('hidden')) return true; // Rules from lobby
    if (busy) return false;
    if (state && (state.phase === 'moving' || state.phase === 'rolling' || state.phase === 'action')) return false;
    return true;
  }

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
          <button type="button" class="slot-avatar-btn" title="클릭해서 캐릭터 변경" data-slot="${i}">
            <span>${char.emoji}</span>
            <span class="slot-swap-badge" aria-hidden="true">🔄</span>
          </button>
          <div class="slot-name-wrap">
            <input type="text" class="slot-name-input" maxlength="10" value="${escapeHtml(slot.name)}" data-slot="${i}" aria-label="플레이어 ${i + 1} 이름" />
            <span class="slot-char-hint">${escapeHtml(char.title)}</span>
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
    gameSessionId += 1; // Invalidate ALL in-flight async turn coroutines!
    clearTimeout(aiTimer);
    clearTimeout(splashTimer);
    el.centerSplash.classList.add('hidden');
    closeModal(null);
    busy = false;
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

    // Populate legend with exact SVG building miniatures
    el.legendBlocks.innerHTML = `
      <span class="legend-chip">${renderBuildingSvg('villa', false)}별장</span>
      <span class="legend-chip">${renderBuildingSvg('building', false)}빌딩</span>
      <span class="legend-chip">${renderBuildingSvg('hotel', false)}호텔</span>
    `;

    Data.BOARD_TILES.forEach((tile) => {
      const div = document.createElement('div');
      div.className = `tile tile-${tile.type}${tile.corner ? ' tile-corner' : ''}${tile.isFlagship ? ' tile-flagship' : ''}`;
      div.style.gridRow = String(tile.row);
      div.style.gridColumn = String(tile.col);
      div.dataset.index = String(tile.index);
      div.dataset.side = String(tile.side);
      if (tile.type === 'city') {
        div.style.setProperty('--group-color', Data.COLOR_GROUPS[tile.group].color);
      }
      div.addEventListener('click', () => onTileClicked(tile.index));
      el.boardGrid.insertBefore(div, el.tokensLayer);
      tileElements.push(div);
    });

    el.tokensLayer.innerHTML = '';
    el.fxLayer.innerHTML = '';
    tokenElements = state.players.map((p) => {
      const tok = document.createElement('div');
      tok.className = 'player-token';
      tok.style.setProperty('--p-color', p.color);
      tok.style.setProperty('--p-dark', p.dark);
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
      div.classList.toggle('has-hotel', Boolean(owner && tile.type === 'city' && own.level === 3));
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
          ${tile.type === 'start' ? '<span class="start-dir-arrow" aria-hidden="true">◀</span>' : ''}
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

      // City or Special Asset — decoupled Group Ribbon (top), Dedicated Building Shelf (middle), Owner Medallion + Toll (bottom)
      const ribbonHtml = tile.type === 'city'
        ? renderFlagSvg(tile.countryCode, 16)
        : (tile.countryCode ? `${renderFlagSvg(tile.countryCode, 14)}<span>${tile.icon}</span>` : `<span>${tile.icon}</span>`);

      const shelfHtml = tile.type === 'city' && own.level > 0
        ? `<div class="tile-buildings-shelf">${renderBuildingBlocks(own.level, false)}</div>`
        : '';

      const priceHtml = owner
        ? `<span class="tile-owner-chip">${owner.emoji}</span><span class="tile-toll-val">${toll}만</span>`
        : `<span>${tile.price}만</span>`;

      div.innerHTML = `
        <div class="tile-ribbon">${ribbonHtml}</div>
        <div class="tile-body">
          <span class="tile-name">${tile.shortName}</span>
          ${shelfHtml}
        </div>
        <div class="tile-price">${priceHtml}</div>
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
      { dx: -0.23, dy: -0.14 },
      { dx: 0.23, dy: -0.14 },
      { dx: -0.23, dy: 0.22 },
      { dx: 0.23, dy: 0.22 }
    ];

    state.players.forEach((p, idx) => {
      const tok = tokenElements[idx];
      if (!tok) return;
      tok.classList.toggle('bankrupt', p.bankrupt);
      tok.classList.toggle('is-active', idx === state.turnIndex && !p.bankrupt);
      if (p.bankrupt) return;

      // Update status micro-badge on token
      let badgeHtml = '';
      if (p.islandTurns > 0) badgeHtml = `<span class="token-status-badge">🌴${p.islandTurns}</span>`;
      else if (p.spaceReady) badgeHtml = '<span class="token-status-badge">🚀</span>';
      tok.innerHTML = `<span>${p.emoji}</span>${badgeHtml}`;

      const tileEl = tileElements[p.pos];
      if (!tileEl) return;
      const group = buckets.get(p.pos) || [p.id];
      const slot = group.indexOf(p.id);
      const cx = tileEl.offsetLeft + tileEl.offsetWidth / 2;
      const cy = tileEl.offsetTop + tileEl.offsetHeight / 2;
      let ox = 0;
      let oy = tileEl.offsetHeight * 0.14; // Anchor slightly lower so city names stay crisp!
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
    el.welfareWidget.classList.toggle('has-jackpot', state.welfareFund > 0);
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
      const safeName = escapeHtml(p.name);

      const card = document.createElement('div');
      card.className = `player-card${isActive ? ' active' : ''}${p.bankrupt ? ' bankrupt' : ''}`;
      card.dataset.pid = String(p.id);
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
            <span class="p-name">${safeName} ${typeTag}</span>
            <span class="p-cash">💵 ${p.bankrupt ? '파산' : formatMoney(p.cash)}</span>
          </div>
          <div class="p-row-bot">
            <span>자산 ${formatMoney(netWorth)} · 증서 ${ownedCount}</span>
            <span class="p-badges">${badges.join('')}</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => {
        if (!canOpenInfoModal()) return;
        Sound.playSfx('click');
        openWalletModal(p.id);
      });
      el.playersPanel.appendChild(card);

      const mSubParts = [`📜${ownedCount}`];
      if (p.passCards > 0) mSubParts.push(`🎫${p.passCards}`);
      if (p.islandTurns > 0) mSubParts.push(`🌴${p.islandTurns}`);
      if (p.spaceReady) mSubParts.push('🚀');

      const pill = document.createElement('div');
      pill.className = `m-player-pill${isActive ? ' active' : ''}${p.bankrupt ? ' bankrupt' : ''}`;
      pill.style.setProperty('--p-color', p.color);
      pill.style.setProperty('--p-light', p.light);
      pill.innerHTML = `
        <div class="m-p-top">${p.emoji} <span>${safeName}</span></div>
        <div class="m-p-cash">${p.bankrupt ? '파산' : formatMoney(p.cash)}</div>
        <div class="m-p-sub">${mSubParts.join(' ')}</div>
      `;
      pill.addEventListener('click', () => {
        if (!canOpenInfoModal()) return;
        Sound.playSfx('click');
        openWalletModal(p.id);
      });
      el.mobilePlayersStrip.appendChild(pill);
    });
  }

  function renderTurnAndControls() {
    if (!state) return;
    const p = state.players[state.turnIndex];
    const ownedCount = Engine.getPlayerOwnedTiles(state, p.id).length;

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

    if (p.doubleStreak > 0 && state.phase !== 'gameover') {
      el.turnDoubleBadge.textContent = p.doubleStreak === 2 ? '⚠️ 더블×2!' : `🔥 더블×${p.doubleStreak}`;
      el.turnDoubleBadge.classList.remove('hidden');
    } else {
      el.turnDoubleBadge.classList.add('hidden');
    }

    if (state.phase === 'space_select') {
      el.centerBottomBar.classList.add('select-mode');
      el.centerTipText.textContent = '🚀 보드판에서 우주선을 타고 날아갈 도시를 터치하세요!';
    } else {
      el.centerBottomBar.classList.remove('select-mode');
      el.centerTipText.textContent = '💡 주사위를 직접 탭하거나 아래 버튼으로 굴려보세요!';
    }

    const isHumanReady = !busy && state.phase === 'ready' && !Engine.isPlayerAI(p) && !p.bankrupt;
    el.btnRoll.disabled = !isHumanReady;
    el.diceArena.classList.toggle('can-roll', isHumanReady);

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

    el.walletBtnLabel.textContent = `${p.emoji} ${p.name}의 씨앗증서 · 지폐`;
    el.walletMobileCount.textContent = String(ownedCount);
  }

  function renderLogs() {
    if (!state) return;
    el.logList.innerHTML = state.logs
      .slice(0, 14)
      .map((item) => `<li class="log-item tone-${item.tone || 'info'}">${escapeHtml(item.text)}</li>`)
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
    gameSessionId += 1;
    clearTimeout(aiTimer);
    clearTimeout(splashTimer);
    closeModal(null);

    state = Engine.createGame({
      mode: prefs.mode,
      players: prefs.slots.slice(0, prefs.playerCount)
    });
    busy = false;
    saveMatch();
    showGameScreen();
    Sound.playSfx('win');
    Sound.speakKorean(`오리지널 부루마불 세계여행을 시작합니다! ${state.players[0].name}님부터 주사위를 굴려주세요!`);
    scheduleTurnStart(gameSessionId);
  }

  function resumeSavedGame() {
    const saved = loadMatch();
    if (!saved) return;
    gameSessionId += 1;
    clearTimeout(aiTimer);
    clearTimeout(splashTimer);
    closeModal(null);

    state = saved;
    busy = false;
    showGameScreen();
    showToast('💾 이전 세계여행을 이어서 시작합니다!');
    scheduleTurnStart(gameSessionId);
  }

  function scheduleTurnStart(sid = gameSessionId) {
    clearTimeout(aiTimer);
    if (isStale(sid) || state.phase === 'gameover') return;
    const p = state.players[state.turnIndex];
    if (p.bankrupt) { finishCurrentTurn(false, sid); return; }

    if (p.spaceReady || state.phase === 'space_select') {
      p.spaceReady = true;
      handleSpaceTravelTurn(p, sid);
      return;
    }

    if (p.islandTurns > 0) {
      handleIslandTurn(p, sid);
      return;
    }

    state.phase = 'ready';
    renderAll();
    saveMatch();

    if (Engine.isPlayerAI(p)) {
      aiTimer = setTimeout(() => {
        if (isStale(sid) || state.phase !== 'ready' || busy) return;
        executeDiceRoll(false, sid);
      }, Math.round(700 / prefs.speed));
    }
  }

  async function handleSpaceTravelTurn(p, sid) {
    busy = true;
    const colOwnerId = state.ownership[32].ownerId;
    if (!p.spaceFeePaid && colOwnerId !== null && colOwnerId !== p.id && !state.players[colOwnerId].bankrupt) {
      const colOwner = state.players[colOwnerId];
      showToast(`🛸 컬럼비아호 주인 ${colOwner.name}님에게 탑승료 ${Data.SPACE_FEE}만 원!`);
      const paid = await payMoneyWithCheck(p, Data.SPACE_FEE, colOwnerId, '우주여행 탑승료', sid);
      if (isStale(sid)) return;
      if (paid && !p.bankrupt) {
        p.spaceFeePaid = true;
        colOwner.stats.tollsEarned += Data.SPACE_FEE;
        Engine.addLog(state, `🛸 ${p.name}님 → ${colOwner.name}님 우주여행 탑승료 ${Data.SPACE_FEE}만 원`, 'warn');
        spawnCashFloat(30, -Data.SPACE_FEE, p.id);
      }
      if (p.bankrupt || state.winner) {
        busy = false;
        finishCurrentTurn(false, sid);
        return;
      }
    }

    state.phase = 'space_select';
    busy = false;
    renderAll();
    saveMatch();
    Sound.playSfx('rocket');
    Sound.speakKorean(`${p.name}님, 우주여행 출발! 가고 싶은 도시를 선택하세요!`);

    if (Engine.isPlayerAI(p)) {
      busy = true;
      await wait(850);
      if (isStale(sid)) return;
      await launchSpaceRocketTo(p, Engine.chooseAiSpaceTarget(state, p.id), sid);
    }
  }

  async function launchSpaceRocketTo(p, targetIndex, sid = gameSessionId) {
    if (isStale(sid)) return;
    busy = true;
    p.spaceReady = false;
    p.spaceFeePaid = false;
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
      spawnCashFloat(0, Data.START_SALARY, p.id);
    }

    p.pos = targetIndex;
    renderAll();
    positionTokens(p.id);
    await wait(620);
    if (isStale(sid)) return;
    await resolveTileLanding(p, targetIndex, false, sid, info.passedStart);
  }

  async function handleIslandTurn(p, sid) {
    busy = true;
    renderAll();

    if (Engine.isPlayerAI(p)) {
      await wait(650);
      if (isStale(sid)) return;
      if (p.escapeCards > 0) {
        p.escapeCards -= 1;
        p.islandTurns = 0;
        Engine.addLog(state, `🗝️ ${p.name}님 무인도 탈출권 사용!`, 'buy');
        Sound.playSfx('key');
        showSplash('🗝️', '탈출권 사용!', `${p.name}님 무인도 탈출!`, 950);
        renderAll();
        saveMatch();
        await wait(650);
        if (isStale(sid)) return;
        executeDiceRoll(false, sid, true);
        return;
      }
      if (p.cash >= Data.ISLAND_BAIL + 90) {
        p.cash -= Data.ISLAND_BAIL;
        p.islandTurns = 0;
        Engine.addLog(state, `🛥️ ${p.name}님 ${Data.ISLAND_BAIL}만 원으로 무인도 탈출!`, 'info');
        Sound.playSfx('coin');
        spawnCashFloat(10, -Data.ISLAND_BAIL, p.id);
        renderAll();
        saveMatch();
        await wait(550);
        if (isStale(sid)) return;
        executeDiceRoll(false, sid, true);
        return;
      }
      executeDiceRoll(true, sid, true);
      return;
    }

    const buttons = [];
    if (p.escapeCards > 0) buttons.push({ label: `🗝️ 탈출권 (${p.escapeCards}장)`, value: 'card', className: 'btn-amber' });
    if (p.cash >= Data.ISLAND_BAIL) buttons.push({ label: `🛥️ ${Data.ISLAND_BAIL}만 탈출`, value: 'pay', className: 'btn-emerald' });
    buttons.push({ label: '🎲 더블 도전!', value: 'roll', className: 'btn-sky' });

    const choice = await openModal({
      icon: '🌴',
      kicker: '무인도에 갇혔어요',
      title: `${p.emoji} ${p.name}님 탈출 선택`,
      accent: 'linear-gradient(135deg, #d97706, #ea580c)',
      kind: 'game',
      bodyHtml: `
        <div class="deed-summary"><span>남은 휴식 턴</span><strong>${p.islandTurns}턴</strong></div>
        <p style="margin:0; font-size:0.9rem; color:#475569; line-height:1.5;">
          주사위 두 개가 같은 숫자(<strong>더블</strong>)가 나오면 무료로 바로 탈출해서 이동해요!
        </p>
      `,
      buttons
    });
    if (isStale(sid)) return;

    if (choice === 'card' && p.escapeCards > 0) {
      p.escapeCards -= 1;
      p.islandTurns = 0;
      Sound.playSfx('key');
      Engine.addLog(state, `🗝️ ${p.name}님 무인도 탈출권 사용!`, 'buy');
      showSplash('🗝️', '탈출 성공!', '이제 주사위를 굴리세요!', 950);
      busy = false;
      state.phase = 'ready';
      renderAll();
      positionTokens();
      saveMatch();
      return;
    }

    if (choice === 'pay' && p.cash >= Data.ISLAND_BAIL) {
      p.cash -= Data.ISLAND_BAIL;
      p.islandTurns = 0;
      Sound.playSfx('coin');
      Engine.addLog(state, `🛥️ ${p.name}님 ${Data.ISLAND_BAIL}만 원으로 무인도 탈출!`, 'info');
      spawnCashFloat(10, -Data.ISLAND_BAIL, p.id);
      showSplash('🛥️', '무인도 탈출!', '이제 주사위를 굴리세요!', 950);
      busy = false;
      state.phase = 'ready';
      renderAll();
      positionTokens();
      saveMatch();
      return;
    }

    executeDiceRoll(true, sid, true);
  }

  // ================= DICE ROLL & MOVEMENT =================
  async function executeDiceRoll(isIslandAttempt = false, sid = gameSessionId, fromBusy = false) {
    if (isStale(sid) || (!fromBusy && busy) || state.phase === 'gameover') return;
    const p = state.players[state.turnIndex];
    if (p.bankrupt) return;

    // Close any open info modal cleanly before rolling
    if (activeModalKind === 'info') closeModal(null);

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
      if (isStale(sid)) return;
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
        if (isStale(sid)) return;
        await movePlayerBySteps(p, res.sum, false, sid);
        return;
      } else {
        p.islandTurns = Math.max(0, p.islandTurns - 1);
        Sound.playSfx('island');
        showSplash('🌴', '탈출 실패!', p.islandTurns > 0 ? `남은 휴식 ${p.islandTurns}턴` : '다음 턴에 탈출!', 1000);
        Engine.addLog(state, `🌴 ${p.name}님 무인도 휴식 (${res.d1}+${res.d2}, 남은 ${p.islandTurns}턴)`, 'warn');
        renderAll();
        positionTokens();
        await wait(850);
        if (isStale(sid)) return;
        busy = false;
        finishCurrentTurn(false, sid);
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
        if (isStale(sid)) return;
        busy = false;
        finishCurrentTurn(false, sid);
        return;
      }
      extraTurn = true;
      Sound.playSfx('double');
      showSplash('✨', 'DOUBLE!', '이번 턴 끝나고 한 번 더!', 900);
    } else {
      p.doubleStreak = 0;
    }

    await wait(400);
    if (isStale(sid)) return;
    await movePlayerBySteps(p, res.sum, extraTurn, sid);
  }

  async function movePlayerBySteps(p, steps, extraTurn, sid) {
    state.phase = 'moving';
    const { path, destination } = Engine.computeMovePath(p.pos, steps);
    let receivedSalary = false;

    for (let i = 0; i < path.length; i++) {
      const nextTile = path[i];
      p.pos = nextTile;
      Sound.playSfx('hop', { step: i });
      positionTokens(p.id);

      if (steps > 0 && nextTile === 0) {
        p.cash += Data.START_SALARY;
        p.laps += 1;
        receivedSalary = true;
        Sound.playSfx('coin');
        Engine.addLog(state, `🏁 ${p.emoji} ${p.name}님 출발 통과! 월급 +${Data.START_SALARY}만 원`, 'buy');
        showSplash('💵', `월급 +${Data.START_SALARY}만!`, `${p.name}님 ${p.laps}바퀴 완주!`, 850);
        renderPlayersHud();
        spawnCashFloat(0, Data.START_SALARY, p.id);
      }
      await wait(185);
      if (isStale(sid)) return;
    }

    renderBoardTiles();
    await wait(240);
    if (isStale(sid)) return;
    await resolveTileLanding(p, destination, extraTurn, sid, receivedSalary);
  }

  // ================= TILE LANDING =================
  async function resolveTileLanding(p, tileIndex, extraTurn, sid, receivedSalary = false) {
    if (isStale(sid)) return;
    state.phase = 'action';
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];

    if (tile.type === 'start') {
      if (receivedSalary) {
        Sound.playSfx('coin');
        Sound.speakKorean(`${p.name}님 출발지 도착! 월급 이십만 원을 받았어요!`);
      } else {
        showToast(`🏁 ${p.name}님 출발지에 돌아왔어요!`);
      }
      await wait(450);
      if (isStale(sid)) return;
      busy = false;
      finishCurrentTurn(extraTurn, sid);
      return;
    }

    if (tile.type === 'island') {
      p.islandTurns = 3;
      Sound.playSfx('island');
      showSplash('🌴', '무인도 도착!', '3턴 동안 쉬어갑니다', 1100);
      Sound.speakKorean(`${p.name}님, 무인도에 갇혔어요!`);
      Engine.addLog(state, `🌴 ${p.emoji} ${p.name}님 무인도에 도착!`, 'warn');
      renderAll();
      positionTokens();
      await wait(850);
      if (isStale(sid)) return;
      busy = false;
      finishCurrentTurn(false, sid);
      return;
    }

    if (tile.type === 'space') {
      p.spaceReady = true;
      p.spaceFeePaid = false;
      Sound.playSfx('rocket');
      showSplash('🚀', '우주여행 도착!', '다음 턴에 원하는 칸으로!', 1150);
      Sound.speakKorean(`${p.name}님 우주여행 도착! 다음 차례에 원하는 도시로 날아갈 수 있어요!`);
      Engine.addLog(state, `🚀 ${p.emoji} ${p.name}님 우주여행 대기!`, 'info');
      renderAll();
      positionTokens();
      await wait(900);
      if (isStale(sid)) return;
      busy = false;
      finishCurrentTurn(false, sid);
      return;
    }

    if (tile.type === 'welfare_pay') {
      Sound.playSfx('pay');
      showSplash('💝', '사회복지기금', `${Data.WELFARE_FEE}만 원 납부!`, 950);
      const paid = await payMoneyWithCheck(p, Data.WELFARE_FEE, null, '사회복지기금 납부', sid);
      if (isStale(sid)) return;
      if (paid) {
        state.welfareFund += Data.WELFARE_FEE;
        Engine.addLog(state, `💝 ${p.name}님 사회복지기금 ${Data.WELFARE_FEE}만 원 납부 (누적 ${state.welfareFund}만)`, 'info');
        spawnCashFloat(38, -Data.WELFARE_FEE, p.id);
      }
      renderAll();
      await wait(620);
      if (isStale(sid)) return;
      busy = false;
      finishCurrentTurn(p.bankrupt ? false : extraTurn, sid);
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
        renderAll();
        spawnCashFloat(20, bonus, p.id);
      } else {
        showToast('🎁 아직 모여있는 사회복지기금이 없어요!');
      }
      await wait(850);
      if (isStale(sid)) return;
      busy = false;
      finishCurrentTurn(extraTurn, sid);
      return;
    }

    if (tile.type === 'key') {
      await handleGoldenKey(p, extraTurn, sid);
      return;
    }

    // 도시 / 특수 증서
    if (tile.type === 'city' || tile.type === 'special_asset') {
      if (own.ownerId === null) {
        await handleBuyOrUpgrade(p, tileIndex, false, sid);
        if (isStale(sid)) return;
        busy = false;
        finishCurrentTurn(extraTurn, sid);
        return;
      }

      if (own.ownerId === p.id) {
        const maxLvl = Engine.getMaxBuildableLevel(state, p.id, tileIndex);
        if (tile.type === 'city' && own.level < maxLvl) {
          await handleBuyOrUpgrade(p, tileIndex, true, sid);
          if (isStale(sid)) return;
        } else {
          showToast(`🏡 내 소유지 ${tile.name}에서 편안히 쉬어가요!`);
          await wait(450);
          if (isStale(sid)) return;
        }
        busy = false;
        finishCurrentTurn(extraTurn, sid);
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
            kind: 'game',
            bodyHtml: `
              <div class="deed-summary">
                <span>주인: ${owner.emoji} ${escapeHtml(owner.name)}</span>
                <strong style="color:#dc2626;">통행료 ${toll}만 원</strong>
              </div>
              <p style="margin:0; font-size:0.92rem; color:#475569;">
                보유 중인 <strong>🎫 우대권 (${p.passCards}장)</strong>을 사용하면 이번 통행료를 무료로 면제받아요!
              </p>
            `,
            buttons: [
              { label: `통행료 · ${toll}만`, value: false, className: 'btn-ghost' },
              { label: '🎫 우대권 사용!', value: true, className: 'btn-amber' }
            ]
          });
          if (isStale(sid)) return;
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
        const paid = await payMoneyWithCheck(p, toll, owner.id, `${tile.name} 통행료`, sid);
        if (isStale(sid)) return;
        if (paid && !p.bankrupt) {
          owner.stats.tollsEarned += toll;
          Engine.addLog(state, `💵 ${p.name}님 → ${owner.name}님 ${tile.name} 통행료 ${toll}만 원`, 'warn');
          spawnCashFloat(tileIndex, -toll, p.id);
          spawnCashFloat(owner.pos, toll, owner.id);
        }
      }

      renderAll();
      await wait(650);
      if (isStale(sid)) return;
      busy = false;
      finishCurrentTurn(p.bankrupt ? false : extraTurn, sid);
    }
  }

  // ================= BUY / BUILD (별장 · 빌딩 · 호텔) =================
  async function handleBuyOrUpgrade(p, tileIndex, isUpgrade, sid) {
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];

    if (Engine.isPlayerAI(p)) {
      await wait(550);
      if (isStale(sid)) return;
      const lvl = Engine.chooseAiBuildLevel(state, p.id, tileIndex);
      if (lvl !== null) {
        const res = Engine.buyOrBuild(state, p.id, tileIndex, lvl);
        if (res.ok) {
          renderAll();
          celebrateClaimedTile(tileIndex);
          spawnCashFloat(tileIndex, -res.cost, p.id);
          if (lvl === 3) {
            Sound.playSfx('hotel');
            launchConfetti(45);
            showSplash('🏨', `${tile.name} 호텔 완성!`, `통행료 ${Engine.getTileToll(state, tileIndex)}만 원!`, 1200);
            Sound.speakKorean(`${p.name}님, ${tile.name}에 빨간 호텔을 지었어요!`);
          } else {
            Sound.playSfx('buy');
            showSplash(tile.type === 'special_asset' ? tile.icon : '📜', `${tile.name} ${isUpgrade ? '건설!' : '증서 구입!'}`, `-${res.cost}만 원`, 900);
          }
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
      const remCash = p.cash - tile.price;
      const buy = await openModal({
        iconHtml: tile.countryCode ? renderFlagSvg(tile.countryCode, 30, 'flag-svg-lg') : null,
        icon: tile.icon,
        kicker: tile.isFlagship ? '👑 오리지널 부루마불 최강 씨앗증서' : '📜 특수 씨앗증서',
        title: `${tile.name} (${tile.country})`,
        accent: tile.isFlagship
          ? 'linear-gradient(135deg, #d97706, #dc2626)'
          : 'linear-gradient(135deg, #0891b2, #0284c7)',
        isDeed: true,
        kind: 'game',
        bodyHtml: `
          <div class="deed-summary">
            <span>내 현금 ${p.cash}만</span>
            <span class="cash-preview-pill">구입 후 ${remCash}만 원</span>
          </div>
          <div class="deed-summary">
            <span>씨앗증서 가격: <strong style="color:#0f766e;">${tile.price}만 원</strong></span>
            <span>고정 통행료: <strong style="color:#dc2626;">${tile.toll}만 원</strong></span>
          </div>
          <p style="margin:0; font-size:0.88rem; color:#475569; line-height:1.5;">${escapeHtml(tile.desc)}</p>
        `,
        buttons: [
          { label: '안 살래요', value: false, className: 'btn-ghost' },
          { label: `📜 구입 · ${tile.price}만`, value: true, className: 'btn-emerald' }
        ]
      });
      if (isStale(sid)) return;

      if (buy) {
        const res = Engine.buyOrBuild(state, p.id, tileIndex, 0);
        if (res.ok) {
          renderAll();
          celebrateClaimedTile(tileIndex);
          spawnCashFloat(tileIndex, -res.cost, p.id);
          Sound.playSfx(tile.isFlagship ? 'hotel' : 'buy');
          if (tile.isFlagship) launchConfetti(60);
          showSplash(tile.icon, `${tile.name} 구입!`, `통행료 ${tile.toll}만 원!`, 1050);
          Sound.speakKorean(`${p.name}님, ${tile.name} 씨앗증서를 구입했어요!`);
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
      { lvl: 0, visual: '<span style="font-size:1.55rem;">📜</span>', name: '대지만 구입' },
      { lvl: 1, visual: renderBuildingBlocks(1, true), name: '별장 건설' },
      { lvl: 2, visual: renderBuildingBlocks(2, true), name: '빌딩 건설' },
      { lvl: 3, visual: renderBuildingBlocks(3, true), name: '호텔 건설' }
    ];

    const availableMeta = levelMeta.filter((m) => m.lvl >= minLvl && m.lvl <= maxLvl);

    let selectedLvl = minLvl;
    for (let l = maxLvl; l >= minLvl; l--) {
      if (p.cash >= Engine.getBuildCost(state, tileIndex, l)) { selectedLvl = l; break; }
    }

    const optionsHtml = availableMeta
      .map((m) => {
        const cost = Engine.getBuildCost(state, tileIndex, m.lvl);
        const canAfford = p.cash >= cost;
        return `
          <button type="button"
            class="build-opt${m.lvl === selectedLvl ? ' selected' : ''}"
            data-level="${m.lvl}"
            ${canAfford ? '' : 'disabled'}>
            <div class="build-opt-visual">${m.visual}</div>
            <span class="build-opt-name">${m.name}</span>
            <span class="build-opt-cost">${cost}만 원</span>
            <span class="build-opt-toll">통행료 ${tile.tolls[m.lvl]}만</span>
          </button>
        `;
      })
      .join('');

    const chosenLevel = await openModal({
      iconHtml: renderFlagSvg(tile.countryCode, 30, 'flag-svg-lg'),
      kicker: `${grp.name} · ${isUpgrade ? '내 도시 건물 추가' : '씨앗증서 구입'}`,
      title: `${tile.name} (${tile.country})`,
      accent: `linear-gradient(135deg, ${grp.color}, ${grp.border})`,
      isDeed: true,
      kind: 'game',
      bodyHtml: `
        <div class="deed-summary">
          <span>내 현금 <strong>${p.cash}만</strong></span>
          <span id="cash-after-preview" class="cash-preview-pill">구입 후 ${p.cash - Engine.getBuildCost(state, tileIndex, selectedLvl)}만 원</span>
        </div>
        <div class="build-options" data-count="${availableMeta.length}">${optionsHtml}</div>
        <p style="margin:0; font-size:0.82rem; color:#64748b; text-align:center;">
          ${escapeHtml(tile.desc)}${maxLvl < 3 ? ' · (첫 바퀴는 빌딩까지, 한 바퀴 돌면 호텔 건설!)' : ''}
        </p>
      `,
      buttons: [
        { label: '안 지을래요', value: null, className: 'btn-ghost' },
        {
          id: 'btn-confirm-build',
          label: '확정',
          className: 'btn-emerald',
          // P0-1 FIX: Resolve directly with the live numeric selectedLvl!
          onClick: () => {
            closeModal(selectedLvl);
            return false;
          }
        }
      ],
      onMount(bodyEl, footerEl) {
        const confirmBtn = footerEl.querySelector('#btn-confirm-build');
        const previewEl = bodyEl.querySelector('#cash-after-preview');
        const sync = () => {
          const c = Engine.getBuildCost(state, tileIndex, selectedLvl);
          confirmBtn.textContent = selectedLvl === 3 ? `🏨 호텔 · ${c}만` : `확정 · ${c}만`;
          if (previewEl) previewEl.textContent = `구입 후 ${p.cash - c}만 원`;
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
      }
    });
    if (isStale(sid)) return;

    if (typeof chosenLevel === 'number') {
      const res = Engine.buyOrBuild(state, p.id, tileIndex, chosenLevel);
      if (res.ok) {
        renderAll();
        celebrateClaimedTile(tileIndex);
        spawnCashFloat(tileIndex, -res.cost, p.id);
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
        await wait(550);
      }
    }
  }

  // ================= GOLDEN KEY (정통 24장) =================
  async function handleGoldenKey(p, extraTurn, sid) {
    const card = Engine.drawGoldenKey(state);
    el.keyWidget.classList.remove('deck-bump');
    void el.keyWidget.offsetWidth;
    el.keyWidget.classList.add('deck-bump');

    Sound.playSfx('key');
    Sound.speakKorean(`황금열쇠! ${card.title}!`);

    if (Engine.isPlayerAI(p)) {
      showSplash(card.icon, `🔑 ${card.title}`, card.desc, 1300);
      await wait(1100);
      if (isStale(sid)) return;
    } else {
      await openModal({
        icon: '🔑',
        kicker: '오리지널 황금열쇠 카드',
        title: `${p.emoji} ${p.name}님이 뽑았어요!`,
        accent: 'linear-gradient(135deg, #d97706, #b45309)',
        kind: 'game',
        bodyHtml: `
          <div class="key-card-box">
            <div class="key-card-emoji">${card.icon}</div>
            <div class="key-card-title">${escapeHtml(card.title)}</div>
            <div class="key-card-desc">${escapeHtml(card.desc)}</div>
          </div>
        `,
        buttons: [{ label: '확인!', value: true, className: 'btn-amber' }]
      });
      if (isStale(sid)) return;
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
        renderAll();
        spawnCashFloat(p.pos, card.amount, p.id);
        break;

      case 'collect_all': {
        let total = 0;
        for (const other of state.players) {
          if (other.id === p.id || other.bankrupt) continue;
          const gift = Math.min(other.cash, card.amount);
          other.cash -= gift;
          p.cash += gift;
          total += gift;
          if (gift > 0) spawnCashFloat(other.pos, -gift, other.id);
        }
        Sound.playSfx('coin');
        showSplash('🎂', `+${total}만 원!`, '친구들의 생일 축하금!', 1000);
        if (total > 0) {
          Engine.addLog(state, `🎂 ${p.name}님 생일 축하금 총 +${total}만 원 수령!`, 'buy');
          spawnCashFloat(p.pos, total, p.id);
        }
        break;
      }

      case 'half_sale': {
        const res = Engine.executeHalfSale(state, p.id);
        if (res.sold) {
          Sound.playSfx('pay');
          showSplash('🏷️', '반액 대매출!', `${res.tileName} → 은행 반값 매각 (+${res.refund}만)`, 1350);
          Sound.speakKorean(`어머나! 반액 대매출로 ${res.tileName}을 은행에 반값으로 팔았어요!`);
          renderAll();
          spawnCashFloat(res.tileIndex, res.refund, p.id);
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
          const paid = await payMoneyWithCheck(p, tax.total, null, card.title, sid);
          if (isStale(sid)) return;
          if (paid && !p.bankrupt) {
            Engine.addLog(state, `${card.icon} ${p.name}님 ${card.title} ${tax.total}만 원 납부`, 'warn');
            spawnCashFloat(p.pos, -tax.total, p.id);
          }
        } else {
          showToast(`${card.icon} 보유한 건물이 없어 납부할 금액이 0원이에요!`);
        }
        break;
      }

      case 'pay_bank': {
        Sound.playSfx('pay');
        const paid = await payMoneyWithCheck(p, card.amount, null, card.title, sid);
        if (isStale(sid)) return;
        if (paid && !p.bankrupt) spawnCashFloat(p.pos, -card.amount, p.id);
        break;
      }

      case 'go_island':
        p.pos = 10;
        p.islandTurns = 3;
        Sound.playSfx('island');
        renderAll();
        positionTokens(p.id);
        await wait(700);
        if (isStale(sid)) return;
        busy = false;
        finishCurrentTurn(false, sid);
        return;

      case 'move_rel':
        renderAll();
        await movePlayerBySteps(p, card.steps, extraTurn, sid);
        return;

      case 'move_to': {
        const info = Engine.computeTeleportPath(p.pos, card.target, Boolean(card.collectSalary));
        const gotSalary = info.passedStart || (card.target === 0 && Boolean(card.collectSalary));
        if (gotSalary) {
          p.cash += Data.START_SALARY;
          p.laps += 1;
          Sound.playSfx('coin');
          Engine.addLog(state, `🏁 ${p.name}님 출발 통과! 월급 +${Data.START_SALARY}만 원`, 'buy');
          spawnCashFloat(0, Data.START_SALARY, p.id);
        }
        p.pos = card.target;
        renderAll();
        positionTokens(p.id);
        await wait(550);
        if (isStale(sid)) return;
        await resolveTileLanding(p, card.target, extraTurn, sid, gotSalary);
        return;
      }
    }

    renderAll();
    await wait(550);
    if (isStale(sid)) return;
    busy = false;
    finishCurrentTurn(p.bankrupt ? false : extraTurn, sid);
  }

  // ================= PAYMENT & BANK HALF-SALE =================
  async function payMoneyWithCheck(p, amount, creditorId, reason, sid) {
    if (p.cash >= amount) {
      p.cash -= amount;
      if (creditorId !== null && creditorId !== p.id && state.players[creditorId] && !state.players[creditorId].bankrupt) {
        state.players[creditorId].cash += amount;
      }
      renderPlayersHud();
      return true;
    }

    const triggerBankruptcyUi = async () => {
      Sound.playSfx('island');
      showSplash('💥', `${p.name} 파산!`, `${reason} ${amount}만 원을 갚지 못했어요`, 1400);
      Sound.speakKorean(`아쉽지만 ${p.name}님이 파산했어요!`);
      Engine.declareBankruptcy(state, p.id, creditorId);
      renderAll();
      positionTokens();
      await wait(900);
    };

    if (Engine.getMaxRecoverableCash(state, p.id) < amount) {
      await triggerBankruptcyUi();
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

    while (p.cash < amount) {
      const owned = Engine.getPlayerOwnedTiles(state, p.id);
      if (!owned.length) break;

      const shortBy = amount - p.cash;
      const action = await openModal({
        icon: '🏦',
        kicker: '은행 긴급 매각 (오리지널 반액 50%)',
        title: `${reason} ${amount}만 원 필요`,
        accent: 'linear-gradient(135deg, #dc2626, #ea580c)',
        isDeed: true,
        kind: 'game',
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
              const badge = t.countryCode ? renderFlagSvg(t.countryCode, 16) : `<span>${t.icon}</span>`;
              return `
                <div class="sell-row">
                  <span class="sell-row-name">${badge} ${escapeHtml(t.name)} ${renderBuildingBlocks(own.level, false)}</span>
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
      if (isStale(sid)) return false;

      if (action && action.kind === 'buildings') {
        const r = Engine.sellBuildingsOnly(state, p.id, action.idx);
        if (r.ok) spawnCashFloat(action.idx, r.refund, p.id);
        renderAll();
      } else if (action && action.kind === 'all') {
        const r = Engine.sellTile(state, p.id, action.idx);
        if (r.ok) spawnCashFloat(action.idx, r.refund, p.id);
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

    await triggerBankruptcyUi();
    return false;
  }

  // ================= END OF TURN & VICTORY =================
  function finishCurrentTurn(extraTurn, sid = gameSessionId) {
    if (isStale(sid)) return;

    if (state.winner) { showVictoryModal(sid); return; }
    const survivor = Engine.checkSurvivorVictory(state);
    if (survivor) {
      state.winner = survivor;
      state.phase = 'gameover';
      showVictoryModal(sid);
      return;
    }

    const p = state.players[state.turnIndex];
    if (extraTurn && !p.bankrupt && p.islandTurns === 0 && !p.spaceReady) {
      state.phase = 'ready';
      renderAll();
      saveMatch();
      if (Engine.isPlayerAI(p)) {
        clearTimeout(aiTimer);
        aiTimer = setTimeout(() => {
          if (isStale(sid) || state.phase !== 'ready' || busy) return;
          executeDiceRoll(false, sid);
        }, Math.round(700 / prefs.speed));
      } else {
        showToast(`✨ ${p.name}님 더블! 주사위를 한 번 더 굴리세요!`);
      }
      return;
    }

    const res = Engine.advanceTurn(state);
    renderAll();
    saveMatch();
    if (res.gameover) { showVictoryModal(sid); return; }
    scheduleTurnStart(sid);
  }

  async function showVictoryModal(sid) {
    if (isStale(sid)) return;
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
            <strong>${medals[i] || `${i + 1}위`} ${r.emoji} ${escapeHtml(r.name)}</strong>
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
      kind: 'game',
      bodyHtml: `<div class="podium-list">${podiumHtml}</div>`,
      buttons: [
        { label: '🏠 로비로', value: 'lobby', className: 'btn-ghost' },
        { label: '🔄 다시 하기!', value: 'rematch', className: 'btn-hero' }
      ]
    });
    if (isStale(sid)) return;

    if (act === 'rematch') startNewGame();
    else showLobbyScreen();
  }

  // ================= WALLET & DEED INSPECTOR =================
  async function openWalletModal(playerId) {
    if (!state || !canOpenInfoModal()) return;
    const p = state.players[playerId !== undefined ? playerId : state.turnIndex];
    const owned = Engine.getPlayerOwnedTiles(state, p.id);
    const propVal = Engine.getPlayerPropertyValue(state, p.id);
    const netWorth = p.cash + propVal;

    const deedsHtml = owned.length
      ? `<div class="deed-wallet-grid">${owned.map((idx) => {
          const t = Data.BOARD_TILES[idx];
          const own = state.ownership[idx];
          const col = t.type === 'city' ? Data.COLOR_GROUPS[t.group].color : (t.isFlagship ? '#d97706' : '#0891b2');
          const badge = t.countryCode ? renderFlagSvg(t.countryCode, 15) : `<span>${t.icon}</span>`;
          return `
            <div class="mini-deed-card" data-inspect-tile="${idx}">
              <div class="mini-deed-top" style="--deed-color:${col};">
                <span class="mini-deed-title">${badge} ${escapeHtml(t.name)}</span>
                <span>${renderBuildingBlocks(own.level, false)}</span>
              </div>
              <div class="mini-deed-body">
                <span>통행료</span>
                <strong style="color:#0f766e;">${Engine.getTileToll(state, idx)}만 원</strong>
              </div>
            </div>
          `;
        }).join('')}</div>`
      : '<p style="margin:0; font-size:0.88rem; color:#64748b; text-align:center; padding:10px 0;">아직 보유한 씨앗증서가 없어요!</p>';

    const inspectIdx = await openModal({
      icon: p.emoji,
      kicker: '오리지널 부루마불 지갑 · 씨앗증서함',
      title: `${p.name}님의 재산`,
      accent: `linear-gradient(135deg, ${p.color}, ${p.dark})`,
      closable: true,
      isDeed: true,
      kind: 'info',
      bodyHtml: `
        <div class="deed-summary">
          <span>현금 ${p.cash}만 + 부동산 ${propVal}만</span>
          <strong style="color:#0f766e;">총자산 ${netWorth}만 원</strong>
        </div>
        <div>
          <div style="font-size:0.8rem; font-weight:800; color:#64748b; margin-bottom:6px;">💵 보유 지폐</div>
          <div class="banknote-strip">${renderBanknotesHtml(p.cash)}</div>
        </div>
        <div class="deed-summary">
          <span>🎫 우대권 <strong>${p.passCards}장</strong></span>
          <span>🗝️ 무인도 탈출권 <strong>${p.escapeCards}장</strong></span>
        </div>
        <div>
          <div style="font-size:0.8rem; font-weight:800; color:#64748b; margin-bottom:6px;">📜 보유 씨앗증서 (${owned.length}장 · 탭해서 상세보기)</div>
          ${deedsHtml}
        </div>
      `,
      buttons: [{ label: '닫기', value: null, className: 'btn-sky' }],
      onMount(bodyEl, _footerEl, done) {
        bodyEl.querySelectorAll('[data-inspect-tile]').forEach((card) => {
          card.addEventListener('click', () => {
            Sound.playSfx('click');
            done(Number(card.dataset.inspectTile));
          });
        });
      }
    });

    if (typeof inspectIdx === 'number' && canOpenInfoModal()) {
      openTileDeedInspector(inspectIdx);
    }
  }

  async function onTileClicked(tileIndex) {
    if (!state) return;
    const p = state.players[state.turnIndex];

    // Space Travel destination selection (with double-tap guard!)
    if (state.phase === 'space_select' && !busy && !Engine.isPlayerAI(p)) {
      if (tileIndex === 30) {
        showToast('🚀 현재 우주여행 칸이에요! 다른 칸을 골라주세요.');
        return;
      }
      await launchSpaceRocketTo(p, tileIndex, gameSessionId);
      return;
    }

    // Never open inspector while rolling/moving/busy or while a game modal is active
    if (!canOpenInfoModal()) return;
    Sound.playSfx('click');
    await openTileDeedInspector(tileIndex);
  }

  async function openTileDeedInspector(tileIndex) {
    if (!state || !canOpenInfoModal()) return;
    const tile = Data.BOARD_TILES[tileIndex];
    const own = state.ownership[tileIndex];
    const owner = own.ownerId !== null ? state.players[own.ownerId] : null;
    const toll = Engine.getTileToll(state, tileIndex);

    if (tile.type === 'city') {
      const grp = Data.COLOR_GROUPS[tile.group];
      const rows = [
        ['📜 대지료 (기본)', tile.tolls[0], 0],
        [`${renderBuildingSvg('villa', false)} 별장 (+${tile.build.villa}만)`, tile.tolls[1], 1],
        [`${renderBuildingSvg('building', false)} 빌딩 (+${tile.build.building}만)`, tile.tolls[2], 2],
        [`${renderBuildingSvg('hotel', false)} 호텔 (+${tile.build.hotel}만)`, tile.tolls[3], 3]
      ];
      await openModal({
        iconHtml: renderFlagSvg(tile.countryCode, 30, 'flag-svg-lg'),
        kicker: `${grp.name} · 씨앗증서`,
        title: `${tile.name} (${tile.country})`,
        accent: `linear-gradient(135deg, ${grp.color}, ${grp.border})`,
        closable: true,
        isDeed: true,
        kind: 'info',
        bodyHtml: `
          <div class="deed-summary">
            <span>주인: ${owner ? `${owner.emoji} ${escapeHtml(owner.name)}` : '미소유 (은행)'}</span>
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
          <p style="margin:0; font-size:0.84rem; color:#64748b;">${escapeHtml(tile.desc)}</p>
        `,
        buttons: [{ label: '닫기', value: null, className: 'btn-sky' }]
      });
    } else if (tile.type === 'special_asset') {
      await openModal({
        iconHtml: tile.countryCode ? renderFlagSvg(tile.countryCode, 30, 'flag-svg-lg') : null,
        icon: tile.icon,
        kicker: tile.isFlagship ? '👑 오리지널 부루마불 최강 도시' : '📜 특수 씨앗증서',
        title: `${tile.name} (${tile.country})`,
        accent: tile.isFlagship
          ? 'linear-gradient(135deg, #d97706, #dc2626)'
          : 'linear-gradient(135deg, #0891b2, #0284c7)',
        closable: true,
        isDeed: true,
        kind: 'info',
        bodyHtml: `
          <div class="deed-summary">
            <span>주인: ${owner ? `${owner.emoji} ${escapeHtml(owner.name)}` : '미소유 (은행)'}</span>
            <strong>구입 ${tile.price}만 · 통행료 ${tile.toll}만</strong>
          </div>
          <p style="margin:0; font-size:0.9rem; color:#475569; line-height:1.5;">${escapeHtml(tile.desc)}</p>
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
        kind: 'info',
        bodyHtml: `<p style="margin:0; font-size:0.95rem; color:#334155; line-height:1.55;">${escapeHtml(tile.desc)}</p>`,
        buttons: [{ label: '알겠어요!', value: null, className: 'btn-sky' }]
      });
    }
  }

  async function openRulesModal() {
    if (!canOpenInfoModal()) return;
    await openModal({
      icon: '📖',
      kicker: '씨앗사 정통 오리지널 부루마불',
      title: '정통 부루마불 게임 방법',
      accent: 'linear-gradient(135deg, #0f766e, #0284c7)',
      closable: true,
      isDeed: true,
      kind: 'info',
      bodyHtml: `
        <div class="rules-grid">
          <div class="rule-box"><strong>🎲 1. 주사위 & 더블</strong><br/>주사위를 직접 탭하거나 버튼을 눌러 2개를 굴려요. 같은 숫자가 나오면 <strong>더블(한 번 더!)</strong>, 3번 연속 더블이면 무인도로 갑니다.</div>
          <div class="rule-box"><strong>🏗️ 2. 씨앗증서 & 별장·빌딩·호텔</strong><br/>빈 도시에 도착하면 씨앗증서를 사고 <strong>초록 별장 → 파랑 빌딩 → 빨강 호텔</strong>을 차례로 지어요! (첫 바퀴는 빌딩까지, 한 바퀴 돌면 호텔까지!)</div>
          <div class="rule-box"><strong>🔑 3. 정통 황금열쇠 24장</strong><br/><strong>🎫 우대권</strong>(통행료 1회 면제), <strong>🗝️ 무인도 탈출권</strong>, <strong>🏷️ 반액 대매출</strong>, <strong>🧾 정기종합소득세</strong>, <strong>제주·부산·서울 관광여행</strong> 등 원작의 짜릿한 반전이 가득해요.</div>
          <div class="rule-box"><strong>🎁 4. 사회복지기금 & 🚀 우주여행 & 🏦 반액 매각</strong><br/>기금 접수처(15만)에 쌓인 돈을 수령처에서 한 방에 잭팟! 현금이 부족하면 건물만 반값에 팔거나 증서를 은행에 반액 매각해 버틸 수 있어요. 끝까지 살아남거나(정통전) 25턴 종료 시 총자산 1위가 우승!</div>
        </div>
      `,
      buttons: [{ label: '세계여행 출발!', value: true, className: 'btn-hero' }]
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

    const tryHumanRoll = () => {
      if (!el.btnRoll.disabled) executeDiceRoll(false, gameSessionId);
    };

    el.btnRoll.addEventListener('click', tryHumanRoll);
    el.diceArena.addEventListener('click', tryHumanRoll);
    el.diceArena.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        tryHumanRoll();
      }
    });

    document.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (action === 'open-wallet') {
          if (!canOpenInfoModal()) return;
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
          if (!canOpenInfoModal()) return;
          Sound.playSfx('click');
          openRulesModal();
        } else if (action === 'open-lobby') {
          Sound.playSfx('click');
          // Save ONLY clean turn-boundary / space_select state so we never persist dirty mid-hop states
          if (!busy && state && (state.phase === 'ready' || state.phase === 'space_select')) {
            saveMatch();
          }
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
      scheduleTurnStart(gameSessionId);
    } else {
      renderLobby();
    }
  }

  init();
})();
