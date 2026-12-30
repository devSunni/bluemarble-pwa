(function (global) {
  'use strict';

  let audioCtx = null;
  let cachedKoreanVoice = null;
  let activeUtterance = null;
  let activeSpeakAudio = null;
  let speakWatchdog = null;
  let speakDelayTimer = null;

  const settings = {
    sfxEnabled: true,
    ttsEnabled: true,
    onToast: null
  };

  function getAudioCtx() {
    if (!audioCtx && typeof window !== 'undefined') {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, { type = 'sine', gain = 0.14, delay = 0, freqEnd = null } = {}) {
    if (!settings.sfxEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playSfx(name, opts = {}) {
    if (!settings.sfxEnabled) return;
    try {
      switch (name) {
        case 'click':
          playTone(580, 0.06, { type: 'triangle', gain: 0.12, freqEnd: 740 });
          break;
        case 'dice':
          for (let i = 0; i < 6; i++) {
            const f = 220 + (i % 3) * 90 + Math.random() * 60;
            playTone(f, 0.045, { type: 'square', gain: 0.06, delay: i * 0.065, freqEnd: f * 0.7 });
          }
          break;
        case 'hop': {
          const step = opts.step || 0;
          const base = 360 + Math.min(12, step) * 28;
          playTone(base, 0.085, { type: 'sine', gain: 0.13, freqEnd: base * 1.25 });
          break;
        }
        case 'coin':
          playTone(988, 0.09, { type: 'sine', gain: 0.14 });
          playTone(1319, 0.22, { type: 'sine', gain: 0.15, delay: 0.07 });
          break;
        case 'buy':
          playTone(392, 0.09, { type: 'triangle', gain: 0.15 });
          playTone(523, 0.1, { type: 'triangle', gain: 0.15, delay: 0.07 });
          playTone(659, 0.18, { type: 'triangle', gain: 0.16, delay: 0.14 });
          break;
        case 'hotel':
        case 'landmark':
          [523, 659, 784, 1047].forEach((f, i) => {
            playTone(f, 0.22, { type: 'triangle', gain: 0.16, delay: i * 0.08 });
            playTone(f * 0.5, 0.24, { type: 'sine', gain: 0.1, delay: i * 0.08 });
          });
          break;
        case 'double':
          [587, 740, 880, 1175].forEach((f, i) => {
            playTone(f, 0.14, { type: 'sine', gain: 0.15, delay: i * 0.06 });
          });
          break;
        case 'key':
          [659, 880, 1047, 1319, 1568].forEach((f, i) => {
            playTone(f, 0.16, { type: 'sine', gain: 0.11, delay: i * 0.055 });
          });
          break;
        case 'island':
          playTone(440, 0.2, { type: 'sawtooth', gain: 0.08, freqEnd: 180 });
          playTone(220, 0.25, { type: 'triangle', gain: 0.1, delay: 0.16, freqEnd: 130 });
          break;
        case 'rocket':
          playTone(180, 0.42, { type: 'sawtooth', gain: 0.09, freqEnd: 920 });
          playTone(320, 0.36, { type: 'sine', gain: 0.1, delay: 0.08, freqEnd: 1200 });
          break;
        case 'takeover':
          playTone(330, 0.08, { type: 'square', gain: 0.09 });
          playTone(494, 0.09, { type: 'square', gain: 0.1, delay: 0.07 });
          playTone(740, 0.2, { type: 'triangle', gain: 0.15, delay: 0.14 });
          break;
        case 'pay':
          playTone(523, 0.1, { type: 'triangle', gain: 0.13, freqEnd: 392 });
          playTone(349, 0.18, { type: 'triangle', gain: 0.12, delay: 0.09, freqEnd: 262 });
          break;
        case 'festival':
          [523, 659, 784, 659, 1047].forEach((f, i) => {
            playTone(f, 0.14, { type: 'triangle', gain: 0.14, delay: i * 0.07 });
          });
          break;
        case 'win':
          [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => {
            playTone(f, i === 6 ? 0.45 : 0.14, { type: 'triangle', gain: 0.16, delay: i * 0.1 });
          });
          break;
      }
    } catch (_) {}
  }

  // --- Dual-tier Korean TTS Engine ---
  function resolveKoreanVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return cachedKoreanVoice;
    const koVoices = voices.filter((v) => {
      const lang = (v.lang || '').toLowerCase().replace('_', '-');
      return lang === 'ko-kr' || lang.startsWith('ko');
    });
    if (!koVoices.length) return null;
    cachedKoreanVoice =
      koVoices.find((v) => /google|samsung|yuna|sora|heami|sunhi/i.test(v.name) && v.localService) ||
      koVoices.find((v) => v.localService) ||
      koVoices.find((v) => /google|samsung|yuna|sora|heami|sunhi/i.test(v.name)) ||
      koVoices[0];
    return cachedKoreanVoice;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    resolveKoreanVoice();
    window.speechSynthesis.addEventListener?.('voiceschanged', resolveKoreanVoice);
  }

  function normalizeSpeakText(text) {
    return String(text || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/[·/]/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function playFallbackTTS(cleanText, userTriggered) {
    if (activeSpeakAudio) {
      try { activeSpeakAudio.pause(); } catch (_) {}
      activeSpeakAudio = null;
    }
    if (typeof Audio === 'undefined') return;
    const audio = new Audio();
    audio.referrerPolicy = 'no-referrer';
    audio.src = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ko&client=tw-ob&q=${encodeURIComponent(cleanText)}`;
    activeSpeakAudio = audio;
    audio.play?.().catch(() => {
      if (userTriggered && typeof settings.onToast === 'function') {
        settings.onToast('🔇 기기에서 한국어 음성 재생이 차단되었어요.');
      }
    });
  }

  function stopSpeech() {
    clearTimeout(speakWatchdog);
    clearTimeout(speakDelayTimer);
    if (activeSpeakAudio) {
      try { activeSpeakAudio.pause(); } catch (_) {}
      activeSpeakAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    activeUtterance = null;
  }

  function speakKorean(text, { userTriggered = false } = {}) {
    if (!settings.ttsEnabled) {
      if (userTriggered && typeof settings.onToast === 'function') {
        settings.onToast('🔇 음성 안내가 꺼져 있어요! 상단 음성 버튼을 켜주세요.');
      }
      return;
    }
    const cleanText = normalizeSpeakText(text);
    if (!cleanText || typeof window === 'undefined') return;

    clearTimeout(speakWatchdog);
    clearTimeout(speakDelayTimer);
    if (activeSpeakAudio) {
      try { activeSpeakAudio.pause(); } catch (_) {}
      activeSpeakAudio = null;
    }

    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      playFallbackTTS(cleanText, userTriggered);
      return;
    }
    const voice = resolveKoreanVoice();
    if ((synth.getVoices() || []).length > 0 && !voice) {
      playFallbackTTS(cleanText, userTriggered);
      return;
    }

    const doSpeak = () => {
      if (synth.paused) synth.resume();
      const u = new SpeechSynthesisUtterance(cleanText);
      u.lang = 'ko-KR';
      u.rate = 1.02;
      u.pitch = 1.08;
      if (voice) u.voice = voice;
      let started = false;
      let settled = false;
      activeUtterance = u;
      u.onstart = () => {
        started = true;
        clearTimeout(speakWatchdog);
      };
      u.onend = () => {
        settled = true;
        clearTimeout(speakWatchdog);
        if (activeUtterance === u) activeUtterance = null;
      };
      u.onerror = (ev) => {
        clearTimeout(speakWatchdog);
        if (activeUtterance === u) activeUtterance = null;
        if (ev?.error === 'canceled' || ev?.error === 'interrupted') return;
        if (!settled) {
          settled = true;
          playFallbackTTS(cleanText, userTriggered);
        }
      };
      synth.speak(u);
      if (synth.paused) synth.resume();
      speakWatchdog = setTimeout(() => {
        if (!started && !settled) {
          settled = true;
          try { synth.cancel(); } catch (_) {}
          playFallbackTTS(cleanText, userTriggered);
        }
      }, 950);
    };

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent || '');
    if (synth.speaking || synth.pending) {
      synth.cancel();
      if (isIOS) doSpeak();
      else speakDelayTimer = setTimeout(doSpeak, 65);
    } else {
      doSpeak();
    }
  }

  function configure(opts = {}) {
    if (typeof opts.sfxEnabled === 'boolean') settings.sfxEnabled = opts.sfxEnabled;
    if (typeof opts.ttsEnabled === 'boolean') {
      settings.ttsEnabled = opts.ttsEnabled;
      if (!opts.ttsEnabled) stopSpeech();
    }
    if (typeof opts.onToast === 'function') settings.onToast = opts.onToast;
  }

  const api = {
    playSfx,
    speakKorean,
    stopSpeech,
    configure,
    resolveKoreanVoice,
    normalizeSpeakText,
    getSettings: () => ({ sfxEnabled: settings.sfxEnabled, ttsEnabled: settings.ttsEnabled })
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BlueMarbleSound = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
