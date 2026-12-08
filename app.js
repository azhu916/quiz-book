/* 刷题本 — 像素风刷题 + 养猫
 * 题库在 decks/ 目录，由 decks/index.json 列出，格式见 AGENTS.md。
 * 进度、道具、猫咪都保存在浏览器 localStorage，可在设置里导出备份。
 */
(() => {
  'use strict';
  const PC = window.PixelCats, Room = window.Room;

  // ================================================================ 存储
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const DEFAULT_SETTINGS = { furigana: 'always', autoSpeak: false, roundSize: 20, sfx: true, haptics: true, sound: 'soft', backgroundMusic: false, backgroundMusicVolume: 16 };
  let settings = Object.assign({}, DEFAULT_SETTINGS, LS.get('kb.settings', {}));
  let progress = LS.get('kb.progress', {});   // 题目 key -> {b 盒子, d 到期, c 对, w 错, t}
  let days = LS.get('kb.days', {});           // 日期 -> 答题数
  let stats = Object.assign({ correct: 0, answered: 0, seconds: 0, rounds: 0, perfect: 0 }, LS.get('kb.stats', {}));
  let pet = migratePet(LS.get('kb.pet', null) || newPet());
  function newPet() {
    return { v: 3, items: { stick: 0, snack: 3, dry: 0 }, coins: 50, furn: {}, home: { cur: 'studio', houses: { studio: { items: [] } } },
      gifts: {}, giftSeen: {}, cats: { nico: { n: 1, aff: 1, at: Date.now() } }, seen: { nico: true }, giftDay: '', fav: 'nico', pets: {} };
  }
  // 旧存档升级：旧家具搬进新小屋，旧壁纸/地板退回金币，亲密度改成 5 格制
  function migratePet(p) {
    if (p.coins == null) p.coins = 50;
    p.items = p.items || { stick: 0, snack: 0, dry: 0 };
    p.gifts = p.gifts || {}; p.giftSeen = p.giftSeen || {}; p.furn = p.furn || {}; p.pets = p.pets || {};
    if (!p.home) {
      p.home = { cur: 'studio', houses: { studio: { items: [] } } };
      const old = (p.deco && p.deco.owned) || {};
      const add = id => { p.furn[id] = (p.furn[id] || 0) + 1; p.home.houses.studio.items.push({ f: id, ...Room.defaultPos(id) }); };
      [['box', 'box'], ['yarn', 'yarn'], ['plant', 'hangplant'], ['clock', 'clock'], ['lights', 'lights'], ['rug:green', 'rug_green'], ['rug:blue', 'rug_blue']].forEach(([o, n]) => old[o] && add(n));
      Object.keys(old).forEach(k => { if (k.startsWith('wall:')) p.coins += 120; if (k.startsWith('floor:')) p.coins += 150; });
      delete p.deco;
    }
    if ((p.v || 0) < 3) { for (const id in p.cats) p.cats[id].aff = Math.min(5, Math.max(1, p.cats[id].n || 1)); p.v = 3; }
    return p;
  }
  const saveSettings = () => LS.set('kb.settings', settings);
  const saveProgress = () => { LS.set('kb.progress', progress); LS.set('kb.days', days); LS.set('kb.stats', stats); };
  const savePet = () => LS.set('kb.pet', pet);

  // 发布时在数组开头添加本次更新，设置页会显示最新一条的版本号。
  const RELEASE_NOTES = [
    { version: '2026.12.4', changes: ['修复手机端背景音乐音量滑块不生效的问题。'] },
    { version: '2026.12.3', changes: ['首页新增 GitHub 点星入口，更新仓库介绍。'] },
    { version: '2026.12.2', changes: ['新增背景音乐音量滑块。'] },
    {
      version: '2026.12.1',
      changes: ['新增更新日志'],
    },
  ];
  const APP_VERSION = RELEASE_NOTES[0].version;
  const DAY = 86400000;
  const INTERVALS = [0, 1, 2, 4, 8, 16, 32].map(d => d * DAY);
  const MASTERED_BOX = 4;

  // ================================================================ 工具
  const $app = document.getElementById('app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.random() * a.length | 0];
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const todayKey = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;
  const HAS_KANA = /[぀-ヿ]/;
  const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const toKata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const plain = s => String(s ?? '').replace(/\{([^|{}]+)\|([^{}]+)\}/g, '$1');
  const reading = s => String(s ?? '').replace(/\{([^|{}]+)\|([^{}]+)\}/g, '$2');
  const isNight = () => { const h = new Date().getHours(); return h >= 19 || h < 6; };

  function rich(s, { blank = true } = {}) {
    let h = esc(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');
    if (blank) h = h.replace(/_{2,}|＿{2,}/g, '<span class="blank">　</span>');
    return h.replace(/\n/g, '<br>');
  }
  // 諦める + あきらめる → <ruby>諦<rt>あきら</rt></ruby>める
  function autoRuby(jp, kana) {
    if (jp.includes('{')) return rich(jp, { blank: false });
    if (!kana || !KANJI.test(jp) || jp === kana) return esc(jp);
    const runs = [];
    for (const ch of jp) {
      const k = KANJI.test(ch);
      if (runs.length && runs[runs.length - 1].k === k) runs[runs.length - 1].s += ch; else runs.push({ k, s: ch });
    }
    const re = new RegExp('^' + runs.map(r => r.k ? '(.+?)' : toHira(r.s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('') + '$');
    const m = toHira(kana).match(re);
    if (!m) return `<ruby>${esc(jp)}<rt>${esc(kana)}</rt></ruby>`;
    let gi = 1;
    return runs.map(r => r.k ? `<ruby>${esc(r.s)}<rt>${esc(m[gi++])}</rt></ruby>` : esc(r.s)).join('');
  }
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2000);
  }

  // ================================================================ 朗读
  const hasSynth = 'speechSynthesis' in window;
  const SPEECH_LANGUAGES = {
    auto: '自动',
    'ja-JP': '日语',
    'en-US': '英语',
    'es-ES': '西班牙语',
    off: '关闭',
  };

  function pickVoice(voices, language) {
    const prefix = language.split('-')[0].toLowerCase();
    const matching = voices.filter(v => v.lang.toLowerCase().split(/[-_]/)[0] === prefix);
    if (language === 'ja-JP') {
      return matching.find(v => /google|kyoko|nanami|haruka|otoya/i.test(v.name)) || matching[0];
    }
    return matching.find(v => v.lang.toLowerCase() === language.toLowerCase()) || matching[0];
  }
  const ONLINE_TTS = [
    t => `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(t)}&le=jap`,
    t => `https://translate.google.com/translate_tts?ie=UTF-8&tl=ja&client=tw-ob&q=${encodeURIComponent(t)}`,
  ];
  let audio = null, speakToken = 0, busyBtn = null;
  function setBusy(btn, on) {
    if (busyBtn && busyBtn !== btn) busyBtn.classList.remove('speaking');
    busyBtn = on ? btn : null;
    if (btn) btn.classList.toggle('speaking', on);
  }
  function stopSpeech() {
    speakToken++;
    if (hasSynth) speechSynthesis.cancel();
    if (audio) { audio.pause(); audio.onended = audio.onerror = null; }
    setBusy(busyBtn, false);
  }
  function playOnline(text, btn, token, i = 0) {
    if (token !== speakToken) return;
    if (i >= ONLINE_TTS.length) { setBusy(btn, false); toast('朗读失败：请检查网络'); return; }
    audio = audio || new Audio();
    audio.onended = () => token === speakToken && setBusy(btn, false);
    audio.onerror = () => playOnline(text, btn, token, i + 1);
    audio.src = ONLINE_TTS[i](text);
    const p = audio.play();
    if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') { setBusy(btn, false); toast('请再点一次朗读'); } else playOnline(text, btn, token, i + 1); });
  }
  function speak(text, btn, language = 'ja-JP') {
    if (!text) return;
    stopSpeech();
    const token = speakToken;
    setBusy(btn, true);
    let fallbackStarted = false;
    const fallback = () => {
      if (token !== speakToken || fallbackStarted) return;
      fallbackStarted = true;
      if (language === 'ja-JP') { playOnline(text, btn, token); return; }
      setBusy(btn, false);
      toast(`当前设备无法朗读${SPEECH_LANGUAGES[language]}，请检查系统语音设置`);
    };
    const voices = hasSynth ? speechSynthesis.getVoices() : [];
    const voice = pickVoice(voices, language);
    if (!hasSynth || (voices.length && !voice)) { fallback(); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang || language;
    u.rate = 0.9;
    if (voice) u.voice = voice;
    let started = false;
    u.onstart = () => { started = true; };
    u.onend = () => token === speakToken && !fallbackStarted && setBusy(btn, false);
    u.onerror = () => {
      if (token !== speakToken) return;
      if (!started) fallback();
      else setBusy(btn, false);
    };
    speechSynthesis.speak(u);
    setTimeout(() => {
      if (token === speakToken && !started && !speechSynthesis.speaking && !fallbackStarted) {
        fallback();
        speechSynthesis.cancel();
      }
    }, 1500);
  }

  const BACKGROUND_TRACK = {
    url: 'https://upload.wikimedia.org/wikipedia/commons/9/99/Smooth_Lovin_%28ISRC_USUAN1700077%29.mp3',
    source: 'https://commons.wikimedia.org/wiki/File:Smooth_Lovin_(ISRC_USUAN1700077).mp3',
    license: 'https://creativecommons.org/licenses/by/3.0/',
  };
  let backgroundAudio = null;
  let backgroundContext = null;
  let backgroundGain = null;
  let backgroundSource = null;
  let backgroundLoading = false;

  function backgroundVolume() {
    const value = settings.backgroundMusicVolume;
    return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : DEFAULT_SETTINGS.backgroundMusicVolume;
  }

  function applyBackgroundVolume() {
    const volume = backgroundVolume() / 100;
    if (backgroundGain) backgroundGain.gain.value = volume;
    if (backgroundAudio) backgroundAudio.volume = volume;
  }

  async function playMobileBackgroundMusic() {
    try {
      if (!backgroundContext) {
        // 移动浏览器可能忽略媒体元素的音量。让音乐从解码到输出都经过 Web Audio。
        backgroundContext = new AC();
        backgroundGain = backgroundContext.createGain();
        backgroundGain.connect(backgroundContext.destination);
        applyBackgroundVolume();
      }
      // 在点击的调用栈内申请恢复音频，再开始异步加载。
      const context = backgroundContext;
      if (context.state !== 'running') await context.resume();
      if (settings.backgroundMusic !== true || backgroundSource || backgroundLoading) return;
      backgroundLoading = true;
      try {
        const response = await fetch(BACKGROUND_TRACK.url);
        if (!response.ok) throw new Error('无法下载背景音乐');
        const track = await context.decodeAudioData(await response.arrayBuffer());
        backgroundSource = context.createBufferSource();
        backgroundSource.buffer = track;
        backgroundSource.loop = true;
        backgroundSource.connect(backgroundGain);
        backgroundSource.start();
      } finally {
        backgroundLoading = false;
      }
    } catch {
      if (settings.backgroundMusic === true) toast('背景音乐无法播放，请检查网络后重新开启');
    }
  }

  function playBackgroundMusic() {
    if (settings.backgroundMusic !== true) return;
    const mobile = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (AC && mobile) {
      void playMobileBackgroundMusic();
      return;
    }
    if (backgroundAudio && !backgroundAudio.paused) return;
    if (!backgroundAudio) {
      backgroundAudio = new Audio(BACKGROUND_TRACK.url);
      backgroundAudio.loop = true;
      applyBackgroundVolume();
      backgroundAudio.addEventListener('error', () => {
        if (settings.backgroundMusic === true) toast('背景音乐加载失败，请检查网络');
      });
    }
    if (backgroundAudio.error) backgroundAudio.load();
    backgroundAudio.play().catch(error => {
      if (settings.backgroundMusic === true && error.name === 'NotAllowedError') toast('请再点一下页面以播放背景音乐');
    });
  }

  function pauseBackgroundMusic() {
    backgroundAudio?.pause();
    if (backgroundContext) backgroundContext.suspend().catch(() => {});
  }

  // 记住开关，重新打开网站后等用户操作再播放。
  document.addEventListener('click', () => {
    if (!backgroundAudio && (!backgroundContext || backgroundContext.state !== 'running')) playBackgroundMusic();
  });

  // ================================================================ 音效 / 震动 / 动效
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null;
  // sweep：音高从 f*sweep 滑到 f（水泡音效用）
  function tone(notes, { type = 'sine', gain = 0.05, gap = 0.08, dur = 0.12, sweep = 0 } = {}) {
    if (!settings.sfx || !AC) return;
    try {
      ac = ac || new AC();
      if (ac.state === 'suspended') ac.resume();
      const t0 = ac.currentTime;
      notes.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type;
        const t = t0 + i * gap;
        if (sweep) { o.frequency.setValueAtTime(f * sweep, t); o.frequency.exponentialRampToValueAtTime(f, t + dur * 0.7); }
        else o.frequency.value = f;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
      });
    } catch {}
  }
  // 四种音效风格，设置里可切换
  const SOUND_PACKS = {
    soft: { name: '木琴', s: {
      tap: [[523], { gain: 0.035, dur: 0.07 }],
      correct: [[659, 880], { gain: 0.08, gap: 0.09, dur: 0.28 }],
      combo: [[523, 659, 784, 1047], { gain: 0.07, gap: 0.07, dur: 0.28 }],
      wrong: [[311, 262], { gain: 0.08, gap: 0.12, dur: 0.28 }],
      finish: [[523, 659, 784, 1047], { gain: 0.07, gap: 0.11, dur: 0.45 }],
      meow: [[740, 880, 659], { gain: 0.06, gap: 0.08, dur: 0.16 }],
      purr: [[130, 123, 130, 123], { type: 'triangle', gain: 0.04, gap: 0.1, dur: 0.12 }],
      win: [[523, 659, 784, 1047, 1319], { gain: 0.07, gap: 0.09, dur: 0.35 }],
      fail: [[392, 330, 262], { gain: 0.07, gap: 0.13, dur: 0.28 }] } },
    bubble: { name: '水泡', s: {
      tap: [[420], { gain: 0.06, dur: 0.06, sweep: 0.55 }],
      correct: [[520, 780], { gain: 0.09, gap: 0.08, dur: 0.12, sweep: 0.5 }],
      combo: [[520, 650, 780, 1040], { gain: 0.08, gap: 0.06, dur: 0.12, sweep: 0.5 }],
      wrong: [[200, 160], { gain: 0.1, gap: 0.12, dur: 0.16, sweep: 1.8 }],
      finish: [[520, 650, 780, 1040], { gain: 0.08, gap: 0.09, dur: 0.14, sweep: 0.5 }],
      meow: [[700, 900], { gain: 0.07, gap: 0.1, dur: 0.14, sweep: 0.6 }],
      purr: [[140, 140, 140], { gain: 0.05, gap: 0.1, dur: 0.09, sweep: 0.7 }],
      win: [[520, 650, 780, 1040, 1300], { gain: 0.08, gap: 0.08, dur: 0.14, sweep: 0.5 }],
      fail: [[300, 220], { gain: 0.09, gap: 0.14, dur: 0.18, sweep: 1.6 }] } },
    musicbox: { name: '八音盒', s: {
      tap: [[1047], { type: 'triangle', gain: 0.02, dur: 0.12 }],
      correct: [[1047, 1568], { type: 'triangle', gain: 0.05, gap: 0.1, dur: 0.6 }],
      combo: [[1047, 1319, 1568, 2093], { type: 'triangle', gain: 0.045, gap: 0.09, dur: 0.6 }],
      wrong: [[523, 494], { type: 'triangle', gain: 0.05, gap: 0.15, dur: 0.5 }],
      finish: [[784, 1047, 1319, 1568], { type: 'triangle', gain: 0.045, gap: 0.14, dur: 0.8 }],
      meow: [[1319, 1175], { type: 'triangle', gain: 0.045, gap: 0.12, dur: 0.4 }],
      purr: [[262, 247, 262], { type: 'triangle', gain: 0.03, gap: 0.12, dur: 0.2 }],
      win: [[1047, 1319, 1568, 2093, 1568, 2093], { type: 'triangle', gain: 0.045, gap: 0.11, dur: 0.7 }],
      fail: [[784, 659, 523], { type: 'triangle', gain: 0.045, gap: 0.15, dur: 0.5 }] } },
    retro: { name: '复古', s: {
      tap: [[1200], { type: 'square', gain: 0.02, dur: 0.03 }],
      correct: [[988, 1319], { type: 'square', gain: 0.04, gap: 0.07, dur: 0.14 }],
      combo: [[784, 988, 1175, 1568], { type: 'square', gain: 0.035, gap: 0.06, dur: 0.12 }],
      wrong: [[196, 147], { type: 'triangle', gain: 0.12, gap: 0.1, dur: 0.18 }],
      finish: [[523, 659, 784, 1047], { type: 'square', gain: 0.035, gap: 0.09, dur: 0.22 }],
      meow: [[880, 1175, 988], { type: 'triangle', gain: 0.09, gap: 0.07, dur: 0.12 }],
      purr: [[110, 98, 110, 98], { type: 'sawtooth', gain: 0.025, gap: 0.09, dur: 0.1 }],
      win: [[659, 784, 1047, 1319, 1568], { type: 'square', gain: 0.04, gap: 0.08, dur: 0.18 }],
      fail: [[392, 330, 262], { type: 'triangle', gain: 0.1, gap: 0.12, dur: 0.16 }] } },
  };
  const buzz = p => { if (settings.haptics && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); };
  const BUZZ = { tap: 8, correct: 18, combo: [12, 40, 12], wrong: [40, 50, 40], finish: [20, 60, 20], purr: [10, 30, 10, 30, 10], win: [20, 40, 20, 40, 60] };
  const fx = {};
  Object.keys(SOUND_PACKS.soft.s).forEach(k => {
    fx[k] = () => { const pack = (SOUND_PACKS[settings.sound] || SOUND_PACKS.soft).s; tone(...pack[k]); if (BUZZ[k]) buzz(BUZZ[k]); };
  });
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('.pbtn, .icon-btn, .seg button');
    if (el && !el.disabled && !el.classList.contains('opt')) fx.tap();
  }, { passive: true });

  function burst(el, colors = ['#4f9a3e', '#e0a92a', '#4f86c6', '#e8853d']) {
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 12; i++) {
      const d = document.createElement('i');
      d.className = 'spark';
      const a = Math.random() * Math.PI * 2, dist = 30 + Math.random() * 50;
      d.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${colors[i % colors.length]};--dx:${Math.round(Math.cos(a) * dist / 3) * 3}px;--dy:${Math.round((Math.sin(a) * dist - 20) / 3) * 3}px`;
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 650);
    }
  }
  function floatUp(x, y, html) {
    const d = document.createElement('div');
    d.className = 'float-up';
    d.innerHTML = html;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 950);
  }

  // ================================================================ 道具 & 猫
  // 驯服成功率（再乘稀有度系数：普通 ×1、稀有 ×0.7、隐藏 ×0.5）
  const ITEMS = {
    snack: { name: '小鱼干', chance: 0.25 },
    dry:   { name: '冻干', chance: 0.4 },
    stick: { name: '猫条', chance: 0.6 },
  };
  const MAX_FEED_ATTEMPTS = 2;
  const GIFT_CHANCE = 0.9;
  const MAX_HEARTS = 5;
  // 亲密度满了以后再驯服，猫会送的礼物
  const GIFTS = {
    nico: ['g_fish', '猫咪赠礼 · 小鱼干'], mochi: ['g_feather', '白羽毛'], kuro: ['g_bell', '金铃铛'], tora: ['g_leaf', '幸运叶子'],
    ushi: ['g_milk', '牛奶瓶'], haiiro: ['g_button', '蓝纽扣'], kinako: ['g_onigiri', '饭团'], mike: ['g_omamori', '御守'],
    sabi: ['g_shell', '贝壳'], sora: ['g_ribbon', '蓝缎带'], hime: ['g_crown', '小皇冠'], maneki: ['g_koban', '小判金币'],
    hoshi: ['g_starshard', '星星碎片'], sakura: ['g_petal', '樱花瓣'],
  };
  const giftName = g => (Object.values(GIFTS).find(x => x[0] === g) || [, '礼物'])[1];
  const heartsHTML = n => `<div class="hearts">${Array.from({ length: MAX_HEARTS }, (_, i) => Room.icon(i < n ? 'heart' : 'heartEmpty', 1)).join('')}</div>`;
  const LINES = ['にゃ〜（喵～）', 'ゴロゴロ…（呼噜呼噜）', 'すりすり（蹭蹭你）', 'もっと！（还要！）', 'ありがとにゃ（谢谢喵）', 'がんばって！（加油！）', 'ふわぁ…（打哈欠）'];
  const owned = id => !!pet.cats[id];
  const ownedIds = () => PC.LIST.filter(c => owned(c.id)).map(c => c.id);
  function catDisplayName(c) { return pet.seen[c.id] ? c.name : '？？？'; }
  function gainItems(obj) {
    for (const k in obj) { if (k === 'coin') pet.coins += obj[k]; else pet.items[k] = (pet.items[k] || 0) + obj[k]; }
    savePet();
  }
  function itemsHTML() {
    return `<div class="items"><span class="item-chip pbox" title="金币">${Room.icon('coin', 2)}<span data-item="coin">${pet.coins}</span></span>${Object.keys(ITEMS).map(k => `<span class="item-chip pbox" title="${ITEMS[k].name}">${Room.icon(k, 2)}<span data-item="${k}">${pet.items[k] || 0}</span></span>`).join('')}</div>`;
  }
  function refreshItems() { document.querySelectorAll('[data-item]').forEach(el => { el.textContent = el.dataset.item === 'coin' ? pet.coins : (pet.items[el.dataset.item] || 0); }); }

  // key：零食名，或 'g:礼物id'
  function tameChance(catId, key) {
    const base = key.startsWith('g:') ? GIFT_CHANCE : ITEMS[key].chance;
    return Math.min(0.95, base * PC.RARITY[PC.byId[catId].rarity].mult);
  }
  // 抽一只来访的猫：普通 78%、稀有 19%、隐藏 3%（星空猫只在夜里出现）
  function rollVisitor() {
    const r = Math.random();
    const tier = r < 0.03 ? 'hidden' : r < 0.22 ? 'rare' : 'common';
    let pool = PC.LIST.filter(c => c.rarity === tier && (c.id !== 'hoshi' || isNight()));
    if (!pool.length) pool = PC.LIST.filter(c => c.rarity === 'rare');
    return pick(pool).id;
  }
  // 驯服成功：第一次带回家（1 格亲密度），之后每次 +1 格，满 5 格后送礼物
  function tameCat(id) {
    const c = pet.cats[id];
    pet.seen[id] = true;
    let res;
    if (!c) { pet.cats[id] = { n: 1, aff: 1, at: Date.now() }; res = 'new'; }
    else {
      c.n++;
      if (c.aff < MAX_HEARTS) { c.aff++; res = 'heart'; }
      else { const g = GIFTS[id][0]; pet.gifts[g] = (pet.gifts[g] || 0) + 1; pet.giftSeen[g] = true; res = 'gift'; }
    }
    savePet();
    return res;
  }
  // 弹窗确认（替代浏览器自带的 confirm，部分手机浏览器里 confirm 会失效）
  function askConfirm(title, sub = '', ok = '确定', cancel = '取消') {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'modal-wrap';
      wrap.innerHTML = `<div class="modal pbox"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}
        <div class="btn-row"><button class="btn pbox pbtn" data-no>${esc(cancel)}</button><button class="btn pbox pbtn primary" data-yes>${esc(ok)}</button></div></div>`;
      document.body.appendChild(wrap);
      wrap.addEventListener('click', e => {
        const yes = !!e.target.closest('[data-yes]');
        if (yes || e.target === wrap || e.target.closest('[data-no]')) { wrap.remove(); resolve(yes); }
      });
    });
  }

  // ================================================================ 题库数据
  const catalog = { general: [], local: [] };
  const deckById = Object.create(null);
  const LOCAL_DECKS_KEY = 'kb.localDecks';
  let localDecks = LS.get(LOCAL_DECKS_KEY, []);
  let allVocab = [];
  async function loadData() {
    const res = await fetch('decks/index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('无法读取 decks/index.json');
    const index = await res.json();
    const files = index.general || [];
    const decks = await Promise.all(files.map(async f => {
      try {
        const r = await fetch(f, { cache: 'no-cache' });
        if (!r.ok) throw new Error(r.status);
        const d = await r.json();
        d.group = 'general'; d.file = f; d.id = d.id || f.replace(/^.*\/|\.json$/g, '');
        return d;
      } catch (e) { console.warn('题库加载失败', f, e); return null; }
    }));
    catalog.general = decks.filter(Boolean);
    catalog.general.forEach(d => { deckById[d.id] = d; });
    registerLocalDecks();
  }

  function registerLocalDecks() {
    catalog.local.forEach(d => delete deckById[d.id]);
    catalog.local = localDecks.map(d => ({ ...d, id: 'local:' + d.id, group: 'local' }));
    catalog.local.forEach(d => { deckById[d.id] = d; });
    allVocab = allDecks().flatMap(d => d.vocab || []);
  }

  function saveLocalDecks(decks) {
    try { localStorage.setItem(LOCAL_DECKS_KEY, JSON.stringify(decks)); }
    catch { throw new Error('浏览器无法保存题库，可能是存储空间不足'); }
    localDecks = decks;
    registerLocalDecks();
  }

  const allDecks = () => [...catalog.general, ...catalog.local];

  const VOCAB_MODES = {
    jp2zh: { kind: '看词选义', prompt: '选择正确的中文意思' },
    zh2jp: { kind: '看义选词', prompt: '选择对应的日语' },
    reading: { kind: '选读音', prompt: '这个词怎么读？' },
  };
  function deckUnits(deck) {
    if (deck._units) return deck._units;
    const units = [];
    const modes = deck.vocabModes || ['jp2zh', 'zh2jp', 'reading'];
    for (const item of deck.vocab || []) {
      for (const mode of modes) {
        if (!VOCAB_MODES[mode]) continue;
        if (mode === 'reading' && (!KANJI.test(plain(item.jp)) || !(item.kana || item.jp.includes('{')))) continue;
        units.push({ key: `${deck.id}:v:${plain(item.jp)}:${mode}`, type: 'vocab', mode, item, deck });
      }
    }
    (deck.questions || []).forEach(q => units.push({ key: `${deck.id}:q:${q.id || hash(q.q + '|' + (q.options || []).join('|'))}`, type: 'mcq', q, deck }));
    return (deck._units = units);
  }
  const itemKana = item => item.kana || reading(item.jp);

  function questionSpeechLanguage(deck, isJapanese) {
    const language = deck.speechLanguage || 'auto';
    if (language === 'off') return null;
    return language === 'auto' ? (isJapanese ? 'ja-JP' : null) : language;
  }

  function buildQuestion(unit) {
    const deck = unit.deck;
    if (unit.type === 'mcq') {
      const q = unit.q;
      const opts = q.options.map((o, i) => ({ html: rich(o, { blank: false }), plain: plain(o), ok: typeof q.answer === 'number' ? i === q.answer : o === q.answer }));
      const ordered = q.shuffle === false ? opts : shuffle(opts);
      const ans = ordered.find(o => o.ok);
      const isJa = HAS_KANA.test(q.q);
      const speechLanguage = questionSpeechLanguage(deck, isJa);
      return {
        unit, kind: q.kind || (isJa ? '语法 · 选择' : '选择题'),
        stemHtml: rich(q.q), stemClass: plain(q.q).length <= 8 ? 'mid' : 'text', prompt: q.prompt || '',
        options: ordered.map(o => ({ html: o.html, ok: o.ok, jp: HAS_KANA.test(o.plain) })),
        answerHtml: ans ? ans.html : '', explainHtml: q.explain ? rich(q.explain, { blank: false }) : '',
        speechLanguage,
        speakText: speechLanguage && ans ? plain(q.speechText || q.q).replace(/_{2,}|＿{2,}/g, ans.plain) : '',
        speakBefore: false,
      };
    }
    const { item, mode } = unit;
    const names = Object.assign({}, VOCAB_MODES[mode], deck.modeNames && deck.modeNames[mode]);
    const pool = (deck.vocab && deck.vocab.length >= 4) ? deck.vocab : allVocab;
    const pj = plain(item.jp);
    const distract = shuffle(pool.filter(x => plain(x.jp) !== pj && x.zh !== item.zh && (mode !== 'reading' || itemKana(x) !== itemKana(item)))).slice(0, 3);
    const all = shuffle([item, ...distract]);
    const wordHtml = autoRuby(item.jp, item.kana);
    const speechLanguage = questionSpeechLanguage(deck, true);
    const base = {
      unit, kind: names.kind, prompt: names.prompt,
      answerHtml: `<span class="jp">${wordHtml}</span>　${esc(item.zh)}`,
      explainHtml: item.note ? rich(item.note, { blank: false }) : '',
      speechLanguage,
      speakText: !speechLanguage ? '' : speechLanguage === 'ja-JP' ? itemKana(item) || pj : pj,
    };
    if (mode === 'jp2zh') return { ...base, stemHtml: wordHtml, stemClass: 'big jp', speakBefore: true, options: all.map(x => ({ html: esc(x.zh), ok: x === item })) };
    if (mode === 'zh2jp') return { ...base, stemHtml: esc(item.zh), stemClass: 'mid', speakBefore: false, options: all.map(x => ({ html: autoRuby(x.jp, x.kana), ok: x === item, jp: true })) };
    return { ...base, stemHtml: wordHtml, stemClass: 'big jp rt-hold', speakBefore: false, options: all.map(x => ({ html: esc(itemKana(x)), ok: x === item, jp: true })) };
  }

  // ================================================================ 进度
  function unitsStats(units, now = Date.now()) {
    let mastered = 0, due = 0, wrong = 0, fresh = 0;
    for (const u of units) {
      const p = progress[u.key];
      if (!p) { fresh++; continue; }
      if (p.b >= MASTERED_BOX) mastered++;
      if (p.b === 0 || p.d <= now) due++;
      if (p.w > 0 && p.b < 3) wrong++;
    }
    return { total: units.length, mastered, due, wrong, fresh };
  }
  const deckStats = d => unitsStats(deckUnits(d));
  const allUnits = () => allDecks().flatMap(deckUnits);

  function record(key, ok) {
    const now = Date.now();
    const p = progress[key] || { b: 0, d: now, c: 0, w: 0 };
    if (ok) { p.c++; p.b = Math.min(p.b + 1, INTERVALS.length - 1); p.d = now + INTERVALS[p.b]; stats.correct++; }
    else { p.w++; p.b = 0; p.d = now; }
    p.t = now; progress[key] = p;
    stats.answered++;
    const tk = todayKey(); days[tk] = (days[tk] || 0) + 1;
    saveProgress();
  }
  function streak() {
    let n = 0; const d = new Date();
    if (!days[todayKey(d)]) d.setDate(d.getDate() - 1);
    while (days[todayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  // ================================================================ 练习回合
  let session = null;
  function spreadItems(units, n) {
    const seen = new Set(), first = [], later = [];
    for (const u of units) { const k = u.type === 'vocab' ? u.deck.id + plain(u.item.jp) : u.key; (seen.has(k) ? later : first).push(u); seen.add(k); }
    return first.concat(later).slice(0, n);
  }
  function startSession(scope, mode) {
    const units = scope === '__mix' ? allUnits() : deckUnits(deckById[scope]);
    const now = Date.now(), N = settings.roundSize;
    let chosen;
    if (mode === 'wrong') chosen = shuffle(units.filter(u => { const p = progress[u.key]; return p && p.w > 0 && p.b < 3; })).slice(0, N);
    else if (mode === 'random') chosen = shuffle(spreadItems(shuffle(units), N));
    else {
      const due = units.filter(u => { const p = progress[u.key]; return p && (p.b === 0 || p.d <= now); })
        .sort((a, b) => progress[a.key].b - progress[b.key].b || progress[a.key].d - progress[b.key].d);
      const fresh = shuffle(units.filter(u => !progress[u.key]));
      const rest = units.filter(u => { const p = progress[u.key]; return p && p.b > 0 && p.d > now; }).sort((a, b) => progress[a.key].d - progress[b.key].d);
      chosen = shuffle(spreadItems([...due, ...fresh, ...rest], N));
    }
    if (!chosen.length) { toast('这里暂时没有题目'); return; }
    session = {
      scope, mode, queue: chosen.map(u => ({ unit: u, retry: false })), results: [],
      pos: 0, firstTotal: chosen.length, correct: 0, wrongs: [], seenWrong: new Set(),
      combo: 0, bestCombo: 0, current: null, answered: false,
      loot: { coin: 0, stick: 0, snack: 0, dry: 0 }, visitor: null, sinceVisitor: 0, met: [], tamed: [],
    };
    location.hash = '#/quiz';
  }

  // ================================================================ 图标
  const ICON = {
    back: '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path d="M5 1h1v1H5zM4 2h1v1H4zM3 3h1v2H3zM4 5h1v1H4zM5 6h1v1H5z" fill="currentColor"/></svg>',
    close: '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path d="M1 1h1v1H1zM2 2h1v1H2zM3 3h2v2H3zM5 2h1v1H5zM6 1h1v1H6zM2 5h1v1H2zM1 6h1v1H1zM5 5h1v1H5zM6 6h1v1H6z" fill="currentColor"/></svg>',
    gear: '<svg viewBox="0 0 9 9" shape-rendering="crispEdges"><path d="M4 0h1v1h1v1h1V1h1v1H7v1h1v1h1v1H8v1H7v1h1v1H7V7H6v1H5v1H4V8H3v1H2V8H1V7h1V6H1V5H0V4h1V3h1V2H1V1h1v1h1V1h1zM4 3v1H3v1h1v1h1V5h1V4H5V3z" fill="currentColor"/></svg>',
    sound: '<svg viewBox="0 0 9 8" shape-rendering="crispEdges"><path d="M4 0h1v8H4V7H3V6H1V2h2V1h1zM6 2h1v1H6zM6 5h1v1H6zM7 3h1v2H7z" fill="currentColor"/></svg>',
  };
  const ACCENTS = { ai: ['--blue', '--blue-soft'], shu: ['--red', '--red-soft'], matcha: ['--green', '--green-soft'], gold: ['--gold', '--gold-soft'] };
  const accentStyle = d => { const a = ACCENTS[d.color] || ACCENTS.ai; return `--accent:var(${a[0]});--accent-soft:var(${a[1]})`; };
  const catSVG = (id, view, opts = {}) => PC.svg(id, view, opts).replace(/ width="\d+" height="\d+"/, '');

  // ================================================================ 首页（小屋）
  const pct = (v, total) => (v / total * 100).toFixed(2) + '%';
  const house = () => pet.home.houses[pet.home.cur] || (pet.home.houses[pet.home.cur] = { items: [] });
  const placedCount = id => Object.values(pet.home.houses).reduce((n, h) => n + h.items.filter(it => it.f === id).length, 0);
  const freeCount = id => (pet.furn[id] || 0) - placedCount(id);
  const zOf = it => { const f = Room.FURN[it.f]; return f.layer === 'rug' ? 2 : f.layer === 'wall' ? 4 : 10 + it.y + f.h; };
  let editMode = false, selIdx = -1;

  // 家具上猫能趴的位置（房间坐标，y 是猫的底边）
  const furnSpots = () => house().items.filter(it => Room.FURN[it.f] && Room.FURN[it.f].spot).map(it => {
    const f = Room.FURN[it.f];
    return { x: it.x + (it.flip ? f.w - f.spot.x : f.spot.x), y: it.y + f.spot.y, z: zOf(it) + 1 };
  });

  // ---------------------------------------------------------------- 猫的日常
  // 每只猫在 趴着 lie / 睡觉 sleep / 走路 walk 之间随机切换；
  // 走累了会自己找个空位置（家具或地板）趴下。拎起来放下后过一会儿也会再起来走。
  let sim = null, simTimer = 0, simLast = 0;
  const rand = (a, b) => a + Math.random() * (b - a);
  const MAX_WALKERS = 2, WALK_SPEED = 7; // 房间像素/秒
  const simKey = () => ownedIds().join(',') + '|' + pet.home.cur + '|' + house().items.map(it => `${it.f}${it.x},${it.y}${it.flip ? 'f' : ''}`).join(';');
  const spotKey = s => s.x + ',' + s.y;
  const allSpots = () => furnSpots().concat(Room.FLOOR_SPOTS.map(s => ({ ...s, z: 10 + s.y })));
  const sleepy = () => isNight() ? 0.6 : 0.35;
  function freeSpots(exceptId) {
    const used = new Set();
    Object.values(sim.cats).forEach(c => { if (c.id === exceptId) return; if (c.spot && c.mode !== 'walk') used.add(spotKey(c.spot)); if (c.goal && c.goal.spot) used.add(spotKey(c.goal.spot)); });
    return allSpots().filter(s => !used.has(spotKey(s)));
  }
  const walkersNow = () => Object.values(sim.cats).filter(c => c.mode === 'walk').length;
  const floorPoint = () => ({ x: rand(12, Room.W - 12), y: rand(Room.FLOOR_Y + 12, Room.H - 2) });
  function initSim() {
    sim = { key: simKey(), cats: {} };
    const ids = shuffle(ownedIds());
    const spots = shuffle(furnSpots()).concat(shuffle(Room.FLOOR_SPOTS).map(s => ({ ...s, z: 10 + s.y })));
    const nWalk = ids.length >= 2 ? 1 : 0;
    ids.forEach((id, i) => {
      const spot = spots[i - nWalk];
      if (i < nWalk || !spot) startWalk(sim.cats[id] = { id, ...floorPoint() });
      else sim.cats[id] = { id, mode: Math.random() < sleepy() ? 'sleep' : 'lie', spot, x: spot.x, y: spot.y, t: rand(4, 18) };
    });
  }
  function startWalk(c) {
    c.mode = 'walk'; c.spot = null; c.budget = rand(5, 16);
    if (c.x == null || c.y < Room.FLOOR_Y + 8) { const p = floorPoint(); c.x = c.x ?? p.x; c.y = Math.max(c.y ?? p.y, Room.FLOOR_Y + 12); }
    c.goal = floorPoint();
  }
  function settle(c, spot, asleep = false) {
    c.mode = asleep ? 'sleep' : 'lie'; c.spot = spot; c.goal = null; c.x = spot.x; c.y = spot.y;
    c.t = asleep ? rand(15, 40) : rand(8, 22); c.pop = true;
  }
  function stepCat(c, dt) {
    if (c.mode === 'held') return;
    if (c.pauseUntil && Date.now() < c.pauseUntil) return;
    if (c.mode === 'lie' || c.mode === 'sleep') {
      if ((c.t -= dt) > 0) return;
      const r = Math.random();
      if (c.mode === 'sleep') { if (r < 0.35 && walkersNow() < MAX_WALKERS) startWalk(c); else { c.mode = 'lie'; c.t = rand(6, 16); } }
      else if (r < 0.45 && walkersNow() < MAX_WALKERS) startWalk(c);
      else if (r < 0.45 + sleepy() * 0.6) { c.mode = 'sleep'; c.t = rand(15, 40); }
      else c.t = rand(6, 16);
      return;
    }
    // 走路：朝目标走，到了就换下一个目标，走够了就找位置趴下
    c.budget -= dt;
    const dx = c.goal.x - c.x, dy = c.goal.y - c.y, d = Math.hypot(dx, dy), step = WALK_SPEED * dt;
    if (Math.abs(dx) > 0.5) c.dir = dx > 0 ? 1 : -1;
    if (d > step) { c.x += dx / d * step; c.y += dy / d * step; return; }
    c.x = c.goal.x; c.y = c.goal.y;
    if (c.goal.spot) { settle(c, c.goal.spot, Math.random() < sleepy() * 0.5); return; }
    if (c.budget > 0) { c.goal = floorPoint(); return; }
    const free = freeSpots(c.id);
    const furn = free.filter(s => !Room.FLOOR_SPOTS.some(f => f.x === s.x && f.y === s.y));
    const spot = (furn.length && Math.random() < 0.65) ? pick(furn) : pick(free);
    if (!spot) { c.budget = rand(3, 8); c.goal = floorPoint(); return; }
    // 先走到家具前面的地板上，再跳上去
    c.goal = { x: spot.x, y: Math.max(Room.FLOOR_Y + 10, Math.min(Room.H - 2, spot.y + 6)), spot };
    if (spot.y >= Room.FLOOR_Y + 10) c.goal.y = spot.y;
  }
  function renderCat(c, el) {
    const V = PC.VIEWS, happy = c.happyUntil && Date.now() < c.happyUntil;
    const look = c.mode + (happy ? 'h' : '');
    if (el.dataset.look !== look && c.mode !== 'held') {
      el.dataset.look = look;
      if (c.mode === 'walk') {
        el.className = 'cat stroll';
        el.style.width = pct(V.walk.w, Room.W);
        el.innerHTML = `<div class="legs"><div class="f0">${catSVG(c.id, 'walk', { mood: happy ? 'happy' : 'normal' })}</div><div class="f1">${catSVG(c.id, 'walk', { frame: 1, mood: happy ? 'happy' : 'normal' })}</div></div>`;
      } else {
        el.className = 'cat lie';
        el.style.width = pct(V.lie.w, Room.W);
        el.innerHTML = catSVG(c.id, 'lie', { mood: happy ? 'happy' : c.mode === 'sleep' ? 'sleep' : 'normal' }) + (c.mode === 'sleep' && !happy ? '<span class="zzz" style="left:15%;top:-10%">z</span>' : '');
      }
    }
    if (c.mode === 'held') return;
    el.classList.toggle('paused', !!(c.pauseUntil && Date.now() < c.pauseUntil));
    if (c.pop) { c.pop = false; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    if (c.mode === 'walk') {
      const legs = el.firstElementChild; if (legs) legs.classList.toggle('flipx', c.dir < 0);
      el.style.left = pct(Math.round(c.x) - V.walk.w / 2, Room.W); el.style.top = pct(Math.round(c.y) - V.walk.h, Room.H); el.style.zIndex = 10 + Math.round(c.y);
    } else {
      el.style.left = pct(c.x - V.lie.w / 2, Room.W); el.style.top = pct(c.y - V.lie.h, Room.H); el.style.zIndex = c.spot.z;
    }
  }
  function mountCats() {
    const roomEl = document.getElementById('room');
    if (!roomEl) return;
    if (!sim || sim.key !== simKey()) initSim();
    Object.values(sim.cats).forEach(c => {
      const el = document.createElement('div');
      el.dataset.cat = c.id;
      roomEl.insertBefore(el, roomEl.querySelector('.night-tint, .room-edit'));
      if (c.mode === 'held') settle(c, { x: c.x, y: Math.max(c.y, Room.FLOOR_Y + 9), z: 10 + c.y });
      renderCat(c, el);
      bindCat(el, c);
    });
    clearInterval(simTimer); simLast = performance.now();
    simTimer = setInterval(() => {
      const room = document.getElementById('room');
      if (!room || editMode || room.classList.contains('editing')) { clearInterval(simTimer); return; }
      const now = performance.now(), dt = Math.min(0.3, (now - simLast) / 1000); simLast = now;
      if (document.hidden) return;
      room.querySelectorAll('.cat').forEach(el => { const c = sim.cats[el.dataset.cat]; if (c) { stepCat(c, dt); renderCat(c, el); } });
    }, 100);
  }
  function furnHTML(it, i, night) {
    const f = Room.FURN[it.f];
    if (!f) return '';
    return `<div class="furn ${it.flip ? 'flip' : ''} ${editMode && i === selIdx ? 'sel' : ''}" data-fi="${i}" style="left:${pct(it.x, Room.W)};top:${pct(it.y, Room.H)};width:${pct(f.w, Room.W)};z-index:${zOf(it)}">${Room.furn(it.f, night)}</div>`;
  }
  // withCats=false：商店预览 / 布置模式
  function roomHTML({ id = 'room' } = {}) {
    const night = isNight();
    const furn = house().items.map((it, i) => furnHTML(it, i, night)).join('');
    const cats = '', hint = ''; // 猫由 mountCats() 放进去
    const edit = id === 'room' ? `<button class="room-edit pbtn" data-edit>${editMode ? '完成' : Room.icon('hammer', 2) + '布置'}</button>` : '';
    return `<div class="room pbox ${editMode && id === 'room' ? 'editing' : ''}" id="${id}">${Room.shell(pet.home.cur, night)}${furn}${cats}${night ? '<div class="night-tint"></div>' : ''}${hint}${edit}</div>`;
  }

  function viewHome() {
    const all = allDecks();
    const due = all.reduce((n, d) => n + deckStats(d).due, 0);
    const giftReady = pet.giftDay !== todayKey();
    const owners = ownedIds().length;
    const needBackup = Object.keys(progress).length > 30 && Date.now() - (LS.get('kb.backupAt', 0)) > 7 * DAY;
    const top = `<div class="topbar">
        <div class="logo"><span class="name">${editMode ? '布置小屋' : '刷题本'}</span></div>
        ${itemsHTML()}
        <button class="icon-btn pbox pbtn" data-go="#/settings" aria-label="设置">${ICON.gear}</button>
      </div>`;
    if (editMode) {
      $app.innerHTML = top + roomHTML() + editPanelHTML();
      bindEdit();
      return;
    }
    $app.innerHTML = `${top}
      ${roomHTML()}
      ${giftReady ? `<button class="gift-btn pbox pbtn" data-gift>${Room.icon('gift', 3)}<span><b>每日礼物</b><small>今天的金币到了，点我领取</small></span></button>` : ''}
      <div class="stats-strip pbox">
        <div><b>${days[todayKey()] || 0}</b><span>今日答题</span></div>
        <div class="hot"><b>${streak()}</b><span>连续天数</span></div>
        <div><b>${due}</b><span>待复习</span></div>
      </div>
      <button class="big-btn pbox pbtn" data-open-sheet>开始学习 <span class="arrow">▶</span></button>
      <div class="home-actions">
        <button class="pbox pbtn" data-mix><b>${due}</b>今日复习</button>
        <button class="pbox pbtn" data-go="#/cats"><b>${owners}/${PC.LIST.length}</b>猫咪图鉴</button>
        <button class="pbox pbtn" data-go="#/shop">${Room.icon('coin', 3)}商店</button>
        <button class="pbox pbtn" data-go="#/kana"><b class="jp">あ</b>五十音图</button>
      </div>
      ${needBackup ? `<div class="notice">很久没备份进度了，<a data-go="#/settings">去设置里导出一份</a></div>` : ''}
      <div class="footer-note">点一下小猫可以摸摸它 · 点「布置」可以拖动家具 · 题库共 ${all.reduce((n, d) => n + deckStats(d).total, 0)} 题<br>
        <a href="https://github.com/azhu916/quiz-book" target="_blank" rel="noopener noreferrer" style="color:var(--ink-2); display:inline-block; padding:10px 4px">⭐ 去 GitHub 点星</a>
      </div>`;
    bindRoom();
    $app.querySelector('[data-open-sheet]').onclick = openSheet;
    $app.querySelector('[data-mix]').onclick = () => startSession('__mix', 'smart');
    const g = $app.querySelector('[data-gift]');
    if (g) g.onclick = () => claimGift(g);
  }

  // ---------------------------------------------------------------- 布置模式
  const furnThumb = id => `<span class="thumb">${Room.furn(id, false)}</span>`;
  function editPanelHTML() {
    const items = house().items, sel = items[selIdx];
    const free = Object.keys(Room.FURN).filter(id => freeCount(id) > 0);
    return `<div class="edit-panel pbox">
      <div class="edit-tools">${sel ? `<b>${esc(Room.FURN[sel.f].name)}</b><button class="btn pbox pbtn" data-flip>翻转</button><button class="btn pbox pbtn" data-store>收起</button>`
        : '<span>按住家具拖动摆放，点一下选中</span>'}</div>
      <div class="section-h" style="margin-top:12px"><h2>背包</h2><small>点一下摆进房间</small></div>
      ${free.length ? `<div class="inv">${free.map(id => `<button class="inv-item pbox pbtn" data-place="${id}">${furnThumb(id)}<small>${esc(Room.FURN[id].name)}${freeCount(id) > 1 ? ' ×' + freeCount(id) : ''}</small></button>`).join('')}</div>`
        : `<div class="empty">背包里没有家具了${Object.keys(pet.furn).length ? '' : '，先去商店买一些吧'}</div>`}
      <div class="btn-row"><button class="btn pbox pbtn" data-go="#/shop">去商店</button><button class="btn pbox pbtn primary" data-done>完成</button></div>
    </div>`;
  }
  function bindEdit() {
    const roomEl = document.getElementById('room');
    const items = house().items;
    const finish = () => { editMode = false; selIdx = -1; viewHome(); };
    roomEl.querySelector('[data-edit]').onclick = finish;
    $app.querySelector('[data-done]').onclick = finish;
    roomEl.addEventListener('pointerdown', e => { if (!e.target.closest('.furn') && !e.target.closest('[data-edit]') && selIdx >= 0) { selIdx = -1; viewHome(); } });
    roomEl.querySelectorAll('.furn').forEach(el => {
      el.onpointerdown = e => {
        e.preventDefault(); e.stopPropagation();
        const i = +el.dataset.fi, it = items[i];
        const k = Room.W / roomEl.getBoundingClientRect().width;
        const sx = e.clientX, sy = e.clientY, ox = it.x, oy = it.y;
        try { el.setPointerCapture(e.pointerId); } catch {}
        el.classList.add('sel', 'dragging');
        el.onpointermove = ev => {
          const p = Room.clamp(it.f, ox + (ev.clientX - sx) * k, oy + (ev.clientY - sy) * k);
          it.x = p.x; it.y = p.y;
          el.style.left = pct(p.x, Room.W); el.style.top = pct(p.y, Room.H); el.style.zIndex = 400;
        };
        el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; selIdx = i; savePet(); viewHome(); };
      };
    });
    const flip = $app.querySelector('[data-flip]');
    if (flip) flip.onclick = () => { items[selIdx].flip = !items[selIdx].flip; savePet(); viewHome(); };
    const store = $app.querySelector('[data-store]');
    if (store) store.onclick = () => { items.splice(selIdx, 1); selIdx = -1; savePet(); viewHome(); };
    $app.querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
      const id = b.dataset.place;
      items.push({ f: id, ...Room.defaultPos(id) }); selIdx = items.length - 1; savePet(); fx.correct(); viewHome();
    });
  }

  function claimGift(btn) {
    const today = todayKey();
    if (pet.giftDay === today) return;
    pet.giftDay = today;
    gainItems({ coin: 20 });
    fx.win();
    burst(btn, ['#e2574c', '#f6c945', '#ef7f98', '#4f86c6']);
    toast('领取了 金币×20');
    setTimeout(viewHome, 500);
  }

  function bindRoom() {
    const roomEl = document.getElementById('room');
    if (!roomEl) return;
    mountCats();
    roomEl.querySelector('[data-edit]').onclick = () => { editMode = true; selIdx = -1; viewHome(); };
  }
  // 轻点 = 摸摸；按住拖动 = 把猫拎起来
  function bindCat(el, c) {
    el.onpointerdown = e => {
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY;
      let drag = false;
      try { el.setPointerCapture(e.pointerId); } catch {}
      el.onpointermove = ev => {
        if (!drag && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
        if (!drag) { drag = true; pickUpCat(el, c); }
        moveHeldCat(el, ev);
      };
      el.onpointerup = el.onpointercancel = ev => {
        el.onpointermove = el.onpointerup = el.onpointercancel = null;
        if (drag) dropCat(el, c, ev); else if (ev.type === 'pointerup') petCat(el, c, ev);
      };
    };
  }
  function catBubble(el, text) {
    const roomEl = document.getElementById('room');
    if (!roomEl || !el.isConnected) return;
    const rr = roomEl.getBoundingClientRect(), cr = el.getBoundingClientRect();
    const b = document.createElement('div');
    b.className = 'bubble pbox';
    b.textContent = text;
    b.style.left = Math.max(40, Math.min(rr.width - 40, cr.left - rr.left + cr.width / 2)) + 'px';
    b.style.top = Math.max(22, cr.top - rr.top) + 'px';
    roomEl.appendChild(b);
    setTimeout(() => b.remove(), 1700);
  }
  const WAKE_LINES = ['にゃっ！？（吓一跳）', 'ねむい…（还想睡…）', 'なに〜？（干嘛呀）'];
  const HELD_LINES = ['はなして〜（放我下来）', 'にゃ〜ん（被拎起来了）', 'たかい！（好高！）', 'どこいくの？（去哪呀）'];
  const DROP_LINES = ['ふぅ…（呼）', 'ここいいね（这里不错）', 'にゃ（嗯）', 'すたっ（稳稳落地）'];
  function pickUpCat(el, c) {
    const wasAsleep = c.mode === 'sleep';
    c.mode = 'held'; c.goal = null; c.spot = null;
    el.className = 'cat held'; el.dataset.look = 'held';
    el.style.width = pct(PC.VIEWS.front.w, Room.W);
    el.style.zIndex = 700;
    el.innerHTML = catSVG(c.id, 'front', { mood: wasAsleep ? 'sad' : 'normal' });
    fx.meow();
    catBubble(el, `${PC.byId[c.id].name}：${pick(wasAsleep ? WAKE_LINES : HELD_LINES)}`);
  }
  function roomPoint(ev) {
    const rr = document.getElementById('room').getBoundingClientRect(), k = Room.W / rr.width;
    return { x: (ev.clientX - rr.left) * k, y: (ev.clientY - rr.top) * k };
  }
  function moveHeldCat(el, ev) {
    const p = roomPoint(ev), w = PC.VIEWS.front.w;
    // 手捏着后颈：猫的头顶在手指下方一点
    el.style.left = pct(Math.max(-4, Math.min(Room.W - w + 4, p.x - w / 2)), Room.W);
    el.style.top = pct(Math.max(-4, Math.min(Room.H - 12, p.y - 3)), Room.H);
  }
  function dropCat(el, c, ev) {
    const p = roomPoint(ev);
    const feetX = p.x, feetY = p.y - 3 + PC.VIEWS.front.h;
    // 放在空着的家具位置附近就趴上去，否则落到地板上
    let best = null, bestD = 14;
    for (const s of freeSpots(c.id)) { const d = Math.hypot(s.x - feetX, (s.y - feetY) * 1.3); if (d < bestD) { best = s; bestD = d; } }
    const hw = PC.VIEWS.lie.w / 2;
    const y = Math.max(Room.FLOOR_Y + 9, Math.min(Room.H - 1, Math.round(feetY)));
    settle(c, best || { x: Math.max(hw, Math.min(Room.W - hw, Math.round(feetX))), y, z: 10 + y });
    c.t = rand(6, 14); // 过一会儿会自己起来
    renderCat(c, el);
    catBubble(el, `${PC.byId[c.id].name}：${pick(DROP_LINES)}`);
    fx.tap();
  }
  function petCat(el, c, e) {
    const name = PC.byId[c.id].name;
    fx.purr();
    if (c.mode === 'sleep') { c.mode = 'lie'; c.t = rand(8, 16); catBubble(el, `${name}：${pick(WAKE_LINES)}`); }
    else catBubble(el, `${name}：${pick(LINES)}`);
    c.happyUntil = Date.now() + 1600;
    if (c.mode === 'walk') c.pauseUntil = Date.now() + 1600;
    c.pop = true;
    renderCat(c, el);
    setTimeout(() => el.isConnected && renderCat(c, el), 1650);
    floatUp(e.clientX - 8, e.clientY - 20, Room.icon('heart', 2));
  }

  // ================================================================ 题库抽屉
  function deckCard(d) {
    const s = deckStats(d);
    const pct = s.total ? Math.round(s.mastered / s.total * 100) : 0;
    const dueTxt = s.due ? `${s.due} 待复习` : (s.fresh ? `${s.fresh} 新题` : '完成');
    return `<button class="deck-card pbox pbtn" style="${accentStyle(d)}" data-deck="${esc(d.id)}">
      <div class="badge">${esc(d.icon || '本')}</div>
      <div class="meta"><div class="name">${esc(d.title)}</div>
        <div class="desc">${s.total} 题 · 掌握 ${pct}%</div>
        <div class="pbar"><i style="width:${pct}%"></i></div></div>
      <span class="due ${s.due ? '' : 'ok'}">${dueTxt}</span></button>`;
  }
  function openSheet() {
    closeSheet();
    const fav = owned(pet.fav) ? pet.fav : (ownedIds()[0] || 'nico');
    const all = allDecks();
    const due = all.reduce((n, d) => n + deckStats(d).due, 0);
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet-inner">
      <div class="peek">${catSVG(fav, 'front')}<div class="blink">${catSVG(fav, 'front', { mood: 'sleep' })}</div></div>
      <div class="sheet pbox">
        <h3>今天学点什么？</h3>
        <div class="deck-list">
          <button class="deck-card pbox pbtn mix-card" data-mix><div class="badge">混</div>
            <div class="meta"><div class="name">今日复习 · 混合练习</div><div class="desc">从所有题库抽题，先复习到期的</div></div>
            <span class="due ${due ? '' : 'ok'}">${due ? due + ' 待复习' : '随机'}</span></button>
        </div>
        <h3>通用题库</h3>
        <div class="deck-list">${catalog.general.map(deckCard).join('') || '<div class="empty">还没有通用题库</div>'}</div>
        <h3>我的题库</h3>
        <div class="deck-list">
          ${catalog.local.map(deckCard).join('')}
          <button class="deck-card pbox pbtn" data-import-deck><div class="badge">＋</div>
            <div class="meta"><div class="name">导入题库</div><div class="desc">选择本地 JSON 文件</div></div></button>
          ${deckLanguageField()}
          <input type="file" accept=".json,application/json" data-deck-file hidden>
        </div>
      </div></div>`;
    document.body.appendChild(wrap);
    bindDeckImport(wrap);
    wrap.addEventListener('click', e => {
      if (e.target === wrap) return closeSheet();
      const dk = e.target.closest('[data-deck]');
      if (dk) { closeSheet(); location.hash = '#/deck/' + encodeURIComponent(dk.dataset.deck); }
      if (e.target.closest('[data-mix]')) { closeSheet(); startSession('__mix', 'smart'); }
    });
  }
  function closeSheet() { document.querySelectorAll('.sheet-wrap').forEach(el => el.remove()); }

  // ================================================================ 题库页
  function segBar(pct, n = 20) { const on = Math.round(pct / 100 * n); return `<div class="seg-bar">${Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('')}</div>`; }
  function viewDeck(id) {
    const d = deckById[id];
    if (!d) { location.hash = '#/'; return; }
    const s = deckStats(d);
    const pct = s.total ? Math.round(s.mastered / s.total * 100) : 0;
    const n = Math.min(settings.roundSize, s.total);
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn pbox pbtn" data-go="#/" aria-label="返回">${ICON.back}</button><div class="title"></div>${itemsHTML()}</div>
      <div style="${accentStyle(d)}">
        <div class="deck-head">
          <div class="badge pbox">${esc(d.icon || '本')}</div>
          <span "class="tag">${d.group === 'local' ? '我的题库' : '通用题库'}</span>
          <h1>${esc(d.title)}</h1>${d.description ? `<p>${esc(d.description)}</p>` : ''}
        </div>
        <div class="master pbox"><div class="row"><span>掌握程度</span><b>${pct}%</b></div>${segBar(pct)}</div>
        <div class="mini-stats">
          <div class="pbox"><b>${s.total}</b><span>总题数</span></div><div class="pbox"><b>${s.fresh}</b><span>未学</span></div>
          <div class="pbox"><b>${s.due}</b><span>待复习</span></div><div class="pbox"><b>${s.wrong}</b><span>错题</span></div>
        </div>
        <div class="modes">
          <button class="mode-btn pbox pbtn primary" data-start="smart"><span class="ic">★</span><span class="grow"><div class="t">智能练习</div><div class="s">先复习到期和做错的，再学新题</div></span><span class="n">${n} 题</span></button>
          <button class="mode-btn pbox pbtn" data-start="random"><span class="ic">?</span><span class="grow"><div class="t">随机抽题</div><div class="s">从全部题目里随机出</div></span><span class="n">${n} 题</span></button>
          <button class="mode-btn pbox pbtn" data-start="wrong" ${s.wrong ? '' : 'disabled'}><span class="ic">✕</span><span class="grow"><div class="t">错题本</div><div class="s">${s.wrong ? '专攻最近做错的题' : '暂无错题，继续保持'}</div></span><span class="n">${s.wrong} 题</span></button>
          ${d.kanaChart ? `<button class="mode-btn pbox pbtn" data-go="#/kana/${d.kanaChart}"><span class="ic jp">あ</span><span class="grow"><div class="t">五十音图</div><div class="s">查表、点一下听发音</div></span></button>` : ''}
        </div>
      </div>`;
    $app.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startSession(id, b.dataset.start));
  }

  // ================================================================ 答题
  function qbarHTML() {
    return session.queue.map((e, i) => `<i class="${i < session.pos ? (session.results[i] ? 'ok' : 'ng') : i === session.pos ? 'cur' : ''}"></i>`).join('');
  }
  function visitorHTML() {
    const v = session.visitor;
    if (!v) return '';
    return `<div class="visitor" data-visitor>${catSVG(v.id, 'front', { mood: v.mood || 'normal' })}<span class="mark">!</span></div>`;
  }
  function viewQuiz() {
    if (!session) { location.hash = '#/'; return; }
    if (!session.current) {
      const entry = session.queue[session.pos];
      session.current = { entry, q: buildQuestion(entry.unit) };
      session.answered = false; session.shownAt = Date.now();
    }
    const { q } = session.current;
    const hideRt = settings.furigana === 'after' && !session.answered;
    $app.innerHTML = `
      <div class="topbar">
        <button class="icon-btn pbox pbtn" data-quit aria-label="退出">${ICON.close}</button>
        <div class="qbar">${qbarHTML()}</div>
        <div class="counter">${session.pos + 1}/${session.queue.length}</div>
        <div class="visitor-slot" id="vslot">${visitorHTML()}</div>
      </div>
      <div class="quiz ${hideRt ? 'hide-rt' : ''}">
        <div class="qcard pbox">
          <div class="kind">${esc(q.kind)}${session.current.entry.retry ? ' · 再练一次' : ''}</div>
          ${q.speakText && q.speakBefore ? `<button class="icon-btn speak" data-speak aria-label="朗读">${ICON.sound}</button>` : ''}
          <div class="stem ${q.stemClass}">${q.stemHtml}</div>
          ${q.prompt ? `<div class="prompt">${esc(q.prompt)}</div>` : ''}
        </div>
        <div class="options">${q.options.map((o, i) => `<button class="opt pbox pbtn" data-i="${i}"><span class="key">${'ABCD'[i] || i + 1}</span><span class="val ${o.jp ? 'jp' : ''}">${o.html}</span></button>`).join('')}</div>
        <div id="fb"></div><div class="spacer"></div><div id="next"></div>
      </div>`;
    $app.querySelectorAll('.opt').forEach(b => b.onclick = () => answer(+b.dataset.i));
    const sp = $app.querySelector('[data-speak]');
    if (sp) sp.onclick = () => speak(q.speakText, sp, q.speechLanguage);
    bindVisitor();
    $app.querySelector('[data-quit]').onclick = async () => {
      if (!(session.pos === 0 && !session.answered) && !(await askConfirm('退出本轮练习？', '已答的题和获得的金币会保留，完成本轮后才能领取小鱼干等奖励。', '退出', '继续答题'))) return;
      const sc = session.scope; session = null;
      location.replace(sc === '__mix' ? '#/' : `#/deck/${encodeURIComponent(sc)}`);
    };
  }
  function bindVisitor() {
    const v = $app.querySelector('[data-visitor]');
    if (v) v.onclick = openFeed;
  }
  function renderVisitor() {
    const slot = document.getElementById('vslot');
    if (slot) { slot.innerHTML = visitorHTML(); bindVisitor(); }
  }

  function answer(i) {
    if (session.answered) return;
    session.answered = true;
    const { q, entry } = session.current;
    const ok = q.options[i].ok;
    const quiz = $app.querySelector('.quiz');
    quiz.classList.add('answered'); quiz.classList.remove('hide-rt');
    const card = $app.querySelector('.qcard');
    card.classList.add('revealed');
    const optEls = $app.querySelectorAll('.opt');
    optEls.forEach((b, j) => b.classList.add(q.options[j].ok ? 'correct' : j === i ? 'wrong' : 'dim'));
    const blank = card.querySelector('.blank'), right = q.options.find(o => o.ok);
    if (blank && right) blank.innerHTML = right.html;

    const dt = Math.min(Date.now() - session.shownAt, 60000);
    stats.seconds += dt / 1000;
    session.results[session.pos] = ok;
    if (!entry.retry) {
      record(entry.unit.key, ok);
      session.combo = ok ? session.combo + 1 : 0;
      session.bestCombo = Math.max(session.bestCombo, session.combo);
      if (ok) {
        session.correct++;
        const bonus = session.combo % 5 === 0 ? 5 : 0;
        const coins = 2 + bonus;
        gainItems({ coin: coins });
        session.loot.coin += coins;
        const r = optEls[i].getBoundingClientRect();
        floatUp(r.right - 100, r.top, Room.icon('coin', 2) + '+' + coins);
        if (bonus) toast(`连对 ${session.combo} 题！额外获得 金币×${bonus}`);
      }
    } else saveProgress();
    if (ok) { burst(optEls[i]); session.combo >= 3 && session.combo % 3 === 0 ? fx.combo() : fx.correct(); card.classList.add('glow'); }
    else { fx.wrong(); card.classList.add('nope'); }
    if (!ok && !session.seenWrong.has(entry.unit.key)) {
      session.seenWrong.add(entry.unit.key);
      session.wrongs.push(q);
      session.queue.splice(Math.min(session.queue.length, session.pos + 4), 0, { unit: entry.unit, retry: true });
    }

    // 来访的猫：做对时开心，做错时难过
    if (session.visitor) {
      session.visitor.mood = ok ? 'happy' : 'sad';
      renderVisitor();
    }

    const showAnswerLine = entry.unit.type === 'vocab' || !ok;
    $app.querySelector('#fb').innerHTML = `
      <div class="feedback pbox">
        <div class="verdict ${ok ? 'ok' : 'ng'}">${ok ? '◎ 正解！' : '✕ 不对哦'}${ok && session.combo >= 3 ? `<span class="combo">连对 ×${session.combo}</span>` : ''}
          ${q.speakText ? `<button class="icon-btn" data-speak2 aria-label="朗读" style="margin-left:auto;width:34px;height:34px">${ICON.sound}</button>` : ''}</div>
        ${showAnswerLine ? `<div class="answer-line">${entry.unit.type === 'vocab' ? q.answerHtml : '正确答案：' + q.answerHtml}</div>` : ''}
        ${q.explainHtml ? `<div class="explain">${q.explainHtml}</div>` : ''}
      </div>`;
    const s2 = $app.querySelector('[data-speak2]');
    if (s2) s2.onclick = () => speak(q.speakText, s2, q.speechLanguage);
    if (settings.autoSpeak && q.speakText) speak(q.speakText, s2, q.speechLanguage);
    $app.querySelector('.qbar').innerHTML = qbarHTML().replace('class="cur"', `class="${ok ? 'ok' : 'ng'}"`);
    $app.querySelector('.counter').textContent = `${session.pos + 1}/${session.queue.length}`;
    const last = session.pos + 1 >= session.queue.length;
    $app.querySelector('#next').innerHTML = `<button class="next-btn pbox pbtn">${last ? '查看结果' : '下一题 ▶'}</button>`;
    $app.querySelector('.next-btn').onclick = next;
  }

  // 每答完一题后：处理来访猫的停留 / 出现
  function tickVisitor() {
    const s = session;
    if (s.visitor) {
      s.visitor.mood = 'normal';
      if (--s.visitor.ttl <= 0) { toast(`${catDisplayName(PC.byId[s.visitor.id])} 等不及走掉了…`); s.visitor = null; s.sinceVisitor = 0; }
      return;
    }
    s.sinceVisitor++;
    const remaining = s.queue.length - s.pos;
    const force = s.firstTotal >= 8 && !s.met.length && remaining <= 3 && remaining > 0;
    if (force || (s.sinceVisitor >= 3 && Math.random() < 0.16)) {
      const id = rollVisitor();
      s.visitor = { id, ttl: 4, mood: 'normal', attempts: 0, feeding: false };
      s.met.push(id);
      setTimeout(() => { fx.meow(); toast(`有只${PC.byId[id].breed}在看你！点右上角喂它`); }, 200);
    }
  }

  function next() {
    if (!session || !session.answered) return;
    session.pos++;
    session.current = null;
    if (session.pos >= session.queue.length) { finishRound(); location.replace('#/result'); return; }
    tickVisitor();
    viewQuiz();
    window.scrollTo(0, 0);
  }

  // ================================================================ 投喂 / 驯服
  function openFeed() {
    const s = session;
    const v = s && s.visitor;
    if (!v || v.feeding || v.attempts >= MAX_FEED_ATTEMPTS) return;
    const c = PC.byId[v.id];
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    const render = (state = {}) => {
      const known = pet.seen[c.id], o = pet.cats[c.id];
      const intro = !o ? '选一样零食喂它，喂成功就能带回家'
        : o.aff < MAX_HEARTS ? `已经是你的猫啦，再驯服一次亲密度 +1 格` : `亲密度满了！驯服成功它会送你「${GIFTS[c.id][1]}」`;
      const gifts = Object.keys(pet.gifts).filter(g => pet.gifts[g] > 0);
      wrap.innerHTML = `<div class="modal pbox">
        <span class="rarity ${c.rarity}">${PC.RARITY[c.rarity].name}</span>
        <div class="stage">${catSVG(c.id, 'front', { mood: state.mood || 'normal' })}${state.thrown ? `<div class="thrown">${Room.icon(state.thrown, 3)}</div>` : ''}</div>
        <h2>${known ? esc(c.name) : '？？？'} · ${esc(c.breed)}</h2>
        ${o ? heartsHTML(o.aff) : ''}
        ${state.msg ? `<div class="result-line ${state.ok ? 'ok' : 'ng'}">${state.msg}</div><p>${state.sub || ''}</p>` : `<p>${intro}</p>`}
        ${!state.done && !state.busy ? `<p>本次来访还可喂 ${MAX_FEED_ATTEMPTS - v.attempts} 次</p>` : ''}
        ${state.done ? `<div class="btn-row" style="grid-template-columns:1fr"><button class="btn pbox pbtn primary" data-close>${state.ok ? '好耶！' : '知道了'}</button></div>` :
          state.busy ? '' : `<div class="feed-row">${Object.keys(ITEMS).map(k => `<button class="pbox pbtn" data-feed="${k}" ${pet.items[k] ? '' : 'disabled'}>${Room.icon(k, 3)}${ITEMS[k].name} ×${pet.items[k] || 0}<small>成功率 ${Math.round(tameChance(c.id, k) * 100)}%</small></button>`).join('')}</div>
          ${gifts.length ? `<div class="gift-feed"><small>特别礼物 · 成功率 ${Math.round(tameChance(c.id, 'g:') * 100)}%</small><div>${gifts.map(g => `<button class="pbox pbtn" data-feed="g:${g}" title="${esc(giftName(g))}">${Room.icon(g, 2)}×${pet.gifts[g]}</button>`).join('')}</div></div>` : ''}
          <div class="btn-row" style="grid-template-columns:1fr"><button class="btn pbox pbtn" data-close>先不喂</button></div>`}
      </div>`;
    };
    render();
    document.body.appendChild(wrap);
    wrap.addEventListener('click', e => {
      if (v.feeding) return;
      if (e.target === wrap || e.target.closest('[data-close]')) { wrap.remove(); renderVisitor(); return; }
      const f = e.target.closest('[data-feed]');
      if (!f || session !== s || s.visitor !== v || v.attempts >= MAX_FEED_ATTEMPTS) return;
      const k = f.dataset.feed, isGift = k.startsWith('g:'), gid = k.slice(2);
      if (isGift ? !pet.gifts[gid] : !pet.items[k]) return;
      v.attempts++;
      v.feeding = true;
      if (isGift) pet.gifts[gid]--; else pet.items[k]--;
      savePet(); refreshItems();
      render({ thrown: isGift ? gid : k, busy: true });
      setTimeout(() => render({ mood: 'eat', busy: true }), 500);
      setTimeout(() => {
        v.feeding = false;
        if (session !== s || s.visitor !== v) return;
        const ok = Math.random() < tameChance(c.id, k);
        if (ok) {
          const res = tameCat(c.id);
          s.tamed.push(c.id); s.visitor = null; s.sinceVisitor = 0;
          fx.win();
          const g = GIFTS[c.id];
          const info = {
            new: ['驯服成功！', `${c.name} 跟你回家了，去小屋看看它吧`],
            heart: ['亲密度 +1', `${c.name} 更喜欢你了（${pet.cats[c.id].aff}/${MAX_HEARTS}）${pet.cats[c.id].aff === MAX_HEARTS ? '，满啦！' : ''}`],
            gift: [`${c.name} 送了你礼物！`, `${Room.icon(g[0], 3)}<br>获得「${g[1]}」，可以用来驯服其他猫`],
          }[res];
          if (res === 'gift') s.gifts = (s.gifts || []).concat(g[0]);
          render({ mood: 'happy', done: true, ok: true, msg: info[0], sub: info[1] });
          setTimeout(() => { const st = wrap.querySelector('.stage'); if (st) burst(st, ['#ef5b6e', '#f6c945', '#ef7f98']); }, 50);
        } else if (v.attempts < MAX_FEED_ATTEMPTS) {
          fx.fail();
          render({ mood: 'normal', msg: '它还在犹豫…', sub: '可以再喂一次。' });
        } else {
          s.visitor = null; s.sinceVisitor = 0;
          fx.fail();
          render({ mood: 'sad', done: true, msg: '它吃完就跑了…', sub: '等下次来访再试吧。' });
        }
        renderVisitor();
      }, 1300);
    });
  }

  // ================================================================ 结果
  function roundFood(questionCount) {
    if (questionCount < 10) return null;
    if (questionCount < 20) return 'snack';
    const roll = Math.random();
    if (questionCount >= 50) return roll < 0.05 ? 'stick' : roll < 0.85 ? 'dry' : 'snack';
    return roll < (questionCount >= 30 ? 0.30 : 0.15) ? 'dry' : 'snack';
  }

  function finishRound() {
    const s = session;
    if (s.finished) return;
    s.finished = true;
    stats.rounds++;
    const extra = { coin: 5 };
    if (s.correct === s.firstTotal && s.firstTotal >= 5) { extra.coin += 10; stats.perfect++; }
    const food = roundFood(s.firstTotal);
    if (food) { extra[food] = 1; s.loot[food]++; }
    gainItems(extra);
    s.loot.coin += extra.coin;
    saveProgress();
  }
  function viewResult() {
    if (!session) { location.hash = '#/'; return; }
    const s = session;
    const pct = Math.round(s.correct / s.firstTotal * 100);
    const stamp = pct === 100 ? '満点' : pct >= 80 ? '優' : pct >= 60 ? '良' : '可';
    const label = pct === 100 ? '全部答对，太棒了！' : pct >= 80 ? '很不错，继续保持' : pct >= 60 ? '还可以，错题会自动安排复习' : '别灰心，多练几轮就熟了';
    const loot = (s.loot.coin ? `<span>${Room.icon('coin', 2)}金币 ×${s.loot.coin}</span>` : '') + Object.keys(ITEMS).filter(k => s.loot[k]).map(k => `<span>${Room.icon(k, 2)}${ITEMS[k].name} ×${s.loot[k]}</span>`).join('');
    const tamed = [...new Set(s.tamed)];
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn pbox pbtn" data-home aria-label="返回">${ICON.back}</button><div class="title"></div>${itemsHTML()}</div>
      <div class="result">
        <div class="stamp">${stamp}</div>
        <div class="score">${s.correct}<small> / ${s.firstTotal}</small></div>
        <div class="label">${label}${s.bestCombo >= 3 ? `<br><small>最高连对 ${s.bestCombo} 题</small>` : ''}</div>
        ${loot ? `<div class="section-h"><h2>本轮收获</h2></div><div class="loot pbox">${loot}</div>` : ''}
        ${s.gifts && s.gifts.length ? `<div class="loot pbox">${s.gifts.map(g => `<span>${Room.icon(g, 2)}${esc(giftName(g))}</span>`).join('')}</div>` : ''}
        ${tamed.length ? `<div class="loot pbox" style="background:var(--gold-soft)">${tamed.map(id => `<span style="flex-direction:column">${catSVG(id, 'front', { mood: 'happy' }).replace('<svg', '<svg style="width:64px;height:auto"')}${esc(PC.byId[id].name)}</span>`).join('')}</div>` : ''}
        ${s.wrongs.length ? `<div class="section-h"><h2>本轮错题</h2><small>${s.wrongs.length} 题</small></div>
          <div class="wrong-list">${s.wrongs.map(q => `<div class="item pbox">${q.unit.type === 'vocab' ? q.answerHtml : `${q.stemHtml.replace('<span class="blank">　</span>', '<span class="blank">？</span>')}<br><span class="a">→ ${q.answerHtml}</span>`}</div>`).join('')}</div>` : ''}
        <div class="btn-row"><button class="btn pbox pbtn" data-home>回小屋</button><button class="btn pbox pbtn primary" data-again>再来一轮</button></div>
      </div>`;
    fx.finish();
    const scoreEl = $app.querySelector('.score');
    let n = 0; const tick = () => { scoreEl.firstChild.textContent = n; if (n++ < s.correct) setTimeout(tick, Math.max(20, 500 / (s.correct || 1))); };
    tick();
    const back = () => { const sc = s.scope; session = null; location.replace(sc === '__mix' ? '#/' : `#/deck/${encodeURIComponent(sc)}`); };
    $app.querySelectorAll('[data-home]').forEach(b => b.onclick = () => { session = null; location.replace('#/'); });
    $app.querySelector('[data-again]').onclick = () => { const { scope, mode } = s; history.replaceState(null, '', scope === '__mix' ? '#/' : `#/deck/${encodeURIComponent(scope)}`); startSession(scope, mode); };
    void back;
  }

  // ================================================================ 猫咪图鉴
  function viewCats() {
    const have = ownedIds().length;
    const giftHave = Object.keys(pet.giftSeen).length;
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn pbox pbtn" data-go="#/" aria-label="返回">${ICON.back}</button><div class="title">猫咪图鉴</div>${itemsHTML()}</div>
      <div class="dex-head"><b>已收集 ${have} / ${PC.LIST.length}</b><small style="color:var(--ink-3)">答题时猫咪会随机来访</small></div>
      <div class="dex">${PC.LIST.map(c => {
        const o = pet.cats[c.id];
        if (o) return `<button class="cell pbox pbtn ${c.rarity}" data-go="#/cat/${c.id}">${catSVG(c.id, 'lie')}<span class="nm">${esc(c.name)}</span><span class="br">${esc(c.breed)}</span>${heartsHTML(o.aff)}<span class="cnt">×${o.n}</span></button>`;
        const hiddenUnknown = c.rarity === 'hidden' && !pet.seen[c.id];
        return `<div class="cell pbox ${c.rarity}">${catSVG(c.id, 'lie', { silhouette: true })}<span class="nm">？？？</span><span class="br">${hiddenUnknown ? '隐藏猫咪' : esc(c.breed)}</span><span class="cnt">${PC.RARITY[c.rarity].name}</span></div>`;
      }).join('')}</div>
      <div class="section-h"><h2>礼物收藏 ${giftHave}/${PC.LIST.length}</h2><small>亲密度满的猫再驯服会送礼物</small></div>
      <div class="gift-grid">${PC.LIST.map(c => {
        const [g, name] = GIFTS[c.id], has = pet.giftSeen[g];
        return `<div class="gift-cell pbox ${has ? '' : 'locked'}">${has ? Room.icon(g, 3) : '<span class="q">?</span>'}<b>${has ? name : '？？？'}</b><small>${has ? '还有 ×' + (pet.gifts[g] || 0) : pet.seen[c.id] ? esc(c.name) + ' 的礼物' : ''}</small></div>`;
      }).join('')}</div>
      <div class="footer-note">同一只猫每多驯服一次，亲密度 +1 格，满 5 格 · 礼物驯服成功率很高</div>`;
  }
  function viewCat(id) {
    const c = PC.byId[id], o = pet.cats[id];
    if (!c || !o) { location.hash = '#/cats'; return; }
    const [g, gname] = GIFTS[id];
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn pbox pbtn" data-go="#/cats" aria-label="返回">${ICON.back}</button><div class="title"></div>${itemsHTML()}</div>
      <div class="cat-detail">
        <div class="poses pbox" id="poses">
          ${PC.svg(id, 'front', { scale: 4 })}${PC.svg(id, 'walk', { scale: 3 })}${PC.svg(id, 'lie', { scale: 3 })}
        </div>
        <h1>${esc(c.name)}</h1>
        <div class="sub">${esc(c.breed)} · <span class="rarity ${c.rarity}">${PC.RARITY[c.rarity].name}</span> · 驯服过 ${o.n} 次</div>
        <p class="sub" style="margin-top:8px">${esc(c.desc)}</p>
        <div class="aff pbox">
          <div class="row"><span>亲密度 ${o.aff} / ${MAX_HEARTS}</span>${heartsHTML(o.aff)}</div>
          <p class="sub" style="margin:8px 0 0">${o.aff < MAX_HEARTS ? `答题时再遇到它，驯服成功亲密度 +1 格（还差 ${MAX_HEARTS - o.aff} 格）` : `亲密度满了！再遇到它时驯服，它会送你「${gname}」`}</p>
          ${pet.giftSeen[g] ? `<div class="gift-own">${Room.icon(g, 2)}<span>${gname} ×${pet.gifts[g] || 0}</span></div>` : ''}
        </div>
        <div class="btn-row" style="grid-template-columns:1fr;margin-top:14px">
          <button class="btn pbox pbtn ${pet.fav === id ? '' : 'primary'}" data-fav ${pet.fav === id ? 'disabled' : ''}>${pet.fav === id ? '已是看板猫' : '设为看板猫（选题时陪你）'}</button>
        </div>
      </div>`;
    $app.querySelector('[data-fav]').onclick = () => { pet.fav = id; savePet(); toast(`${c.name} 会在你选题时陪着你`); viewCat(id); };
  }

  // ================================================================ 商店
  const FOOD_PRICE = { snack: 15, dry: 40, stick: 80 };
  let shopTab = 'floor';
  function spend(price) {
    if (pet.coins < price) { toast(`金币不够，还差 ${price - pet.coins}，多答几题吧`); fx.fail(); return false; }
    pet.coins -= price; savePet(); return true;
  }
  function viewShop() {
    const tabs = [['floor', '地上家具'], ['wall', '墙上装饰'], ['house', '小屋'], ['food', '零食']];
    const furnList = layer => Object.entries(Room.FURN).filter(([, f]) => layer === 'floor' ? f.layer !== 'wall' : f.layer === 'wall')
      .map(([id, f]) => `<div class="shop-item pbox"><span class="thumb big">${Room.furn(id, false)}</span><div class="meta"><b>${esc(f.name)}</b><small>${esc(f.desc)}${f.spot ? ' · 猫能趴' : ''}</small>${pet.furn[id] ? `<small class="owned">已有 ×${pet.furn[id]}</small>` : ''}</div>
        <button class="buy pbtn" data-buy="${id}">${Room.icon('coin', 2)}${f.price}</button></div>`).join('');
    const houses = Object.entries(Room.HOUSES).map(([id, h]) => {
      const has = id === 'studio' || pet.home.houses[id], on = pet.home.cur === id;
      return `<div class="shop-item house pbox"><span class="thumb house">${Room.shell(id, false)}</span><div class="meta"><b>${esc(h.name)}</b><small>${esc(h.desc)}</small>${has ? `<small class="owned">${on ? '正住在这里' : '已拥有 · 家具分开摆'}</small>` : ''}</div>
        ${on ? '' : has ? `<button class="buy pbtn" data-move="${id}">入住</button>` : `<button class="buy pbtn" data-house="${id}">${Room.icon('coin', 2)}${h.price}</button>`}</div>`;
    }).join('');
    const food = Object.keys(ITEMS).map(k => `<div class="shop-item pbox">${Room.icon(k, 3)}<div class="meta"><b>${ITEMS[k].name}</b><small>驯服成功率：普通 ${Math.round(ITEMS[k].chance * 100)}% · 稀有 ${Math.round(ITEMS[k].chance * PC.RARITY.rare.mult * 100)}% · 隐藏 ${Math.round(ITEMS[k].chance * PC.RARITY.hidden.mult * 100)}%</small></div>
        <button class="buy pbtn" data-food="${k}">${Room.icon('coin', 2)}${FOOD_PRICE[k]}</button></div>`).join('');
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn pbox pbtn" data-go="#/" aria-label="返回">${ICON.back}</button><div class="title">商店</div>${itemsHTML()}</div>
      ${roomHTML({ id: 'shop-room' })}
      <div class="seg shop-tabs">${tabs.map(([k, l]) => `<button class="${shopTab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
      <div class="shop-list">${shopTab === 'house' ? houses : shopTab === 'food' ? food : furnList(shopTab)}</div>
      <div class="footer-note">${shopTab === 'house' ? '每间小屋的家具分开摆，搬家后在首页点「布置」' : shopTab === 'food' ? '零食用来驯服来访的猫 · 满亲密度的猫会送特别礼物' : '买到的家具会直接摆进当前小屋，在首页点「布置」拖动位置'}<br>首次答对 +2 金币 · 每连对 5 题额外 +5 · 每轮 +5 · 满分再 +10 · 每日礼物 +20</div>`;
    $app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { shopTab = b.dataset.tab; viewShop(); });
    $app.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const id = b.dataset.buy, f = Room.FURN[id];
      if (!spend(f.price)) return;
      pet.furn[id] = (pet.furn[id] || 0) + 1;
      house().items.push({ f: id, ...Room.defaultPos(id) });
      savePet(); fx.win(); burst(b); toast(`买到了${f.name}！已经摆进小屋`);
      setTimeout(viewShop, 350);
    });
    $app.querySelectorAll('[data-house]').forEach(b => b.onclick = () => {
      const id = b.dataset.house, h = Room.HOUSES[id];
      if (!spend(h.price)) return;
      pet.home.houses[id] = { items: [] }; pet.home.cur = id;
      savePet(); fx.win(); burst(b); toast(`搬进了${h.name}！`);
      setTimeout(viewShop, 350);
    });
    $app.querySelectorAll('[data-move]').forEach(b => b.onclick = () => { pet.home.cur = b.dataset.move; savePet(); fx.correct(); toast(`搬到了${Room.HOUSES[pet.home.cur].name}`); viewShop(); });
    $app.querySelectorAll('[data-food]').forEach(b => b.onclick = e => {
      const k = b.dataset.food;
      if (!spend(FOOD_PRICE[k])) return;
      gainItems({ [k]: 1 }); refreshItems(); fx.correct();
      floatUp(e.clientX - 10, e.clientY - 24, Room.icon(k, 2) + '+1');
    });
  }

  // ================================================================ 五十音图
  const SEION = ['あa いi うu えe おo', 'かka きki くku けke こko', 'さsa しshi すsu せse そso', 'たta ちchi つtsu てte とto', 'なna にni ぬnu ねne のno', 'はha ひhi ふfu へhe ほho', 'まma みmi むmu めme もmo', 'やya _ ゆyu _ よyo', 'らra りri るru れre ろro', 'わwa _ _ _ をwo', 'んn _ _ _ _'];
  const DAKU = ['がga ぎgi ぐgu げge ごgo', 'ざza じji ずzu ぜze ぞzo', 'だda ぢji づzu でde どdo', 'ばba びbi ぶbu べbe ぼbo', 'ぱpa ぴpi ぷpu ぺpe ぽpo'];
  const YOON = ['きゃkya きゅkyu きょkyo', 'しゃsha しゅshu しょsho', 'ちゃcha ちゅchu ちょcho', 'にゃnya にゅnyu にょnyo', 'ひゃhya ひゅhyu ひょhyo', 'みゃmya みゅmyu みょmyo', 'りゃrya りゅryu りょryo', 'ぎゃgya ぎゅgyu ぎょgyo', 'じゃja じゅju じょjo', 'びゃbya びゅbyu びょbyo', 'ぴゃpya ぴゅpyu ぴょpyo'];
  function kanaCells(rows, kata) {
    return rows.join(' ').split(' ').map(t => {
      if (t === '_') return '<div class="kana-cell blank"></div>';
      const m = t.match(/^([぀-ゟ]+)(.+)$/);
      const k = kata ? toKata(m[1]) : m[1];
      return `<button class="kana-cell pbox pbtn" data-kana="${k}"><b>${k}</b><small>${m[2]}</small></button>`;
    }).join('');
  }
  function viewKana(script) {
    const kata = script === 'katakana';
    const deck = allDecks().find(d => d.kanaChart === (kata ? 'katakana' : 'hiragana'));
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn pbox pbtn" data-back aria-label="返回">${ICON.back}</button><div class="title">五十音图</div>
        <div class="seg"><button class="${kata ? '' : 'on'}" data-go="#/kana">平假名</button><button class="${kata ? 'on' : ''}" data-go="#/kana/katakana">片假名</button></div></div>
      <div class="section-h"><h2>清音</h2><small>点一下听发音</small></div>
      <div class="kana-grid c5">${kanaCells(SEION, kata)}</div>
      <div class="section-h"><h2>浊音 · 半浊音</h2></div>
      <div class="kana-grid c5">${kanaCells(DAKU, kata)}</div>
      <div class="section-h"><h2>拗音</h2></div>
      <div class="kana-grid c3">${kanaCells(YOON, kata)}</div>
      ${deck ? `<button class="big-btn pbox pbtn" style="margin-top:16px" data-go="#/deck/${deck.id}">去练习${kata ? '片' : '平'}假名 <span class="arrow">▶</span></button>` : ''}`;
    $app.querySelector('[data-back]').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/');
    $app.querySelectorAll('[data-kana]').forEach(b => b.onclick = () => {
      $app.querySelectorAll('.kana-cell.on').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      speak(toHira(b.dataset.kana), b);
    });
  }

  // ================================================================ 新手教程
  function tutorialSlides() {
    const p = (v, t) => (v / t * 100).toFixed(2) + '%';
    const V = PC.VIEWS;
    const miniRoom = `<div class="tut-room">${Room.shell('studio', false)}
      <div style="position:absolute;left:${p(36, 96)};top:${p(4, 72)};width:${p(36, 96)}">${Room.furn('window', false)}</div>
      <div style="position:absolute;left:${p(6, 96)};top:${p(58, 72)};width:${p(30, 96)}">${Room.furn('bed', false)}</div>
      <div style="position:absolute;left:${p(70, 96)};top:${p(36, 72)};width:${p(22, 96)}">${Room.furn('tree', false)}</div>
      <div style="position:absolute;left:${p(21 - V.lie.w / 2, 96)};top:${p(65 - V.lie.h, 72)};width:${p(V.lie.w, 96)}">${catSVG('nico', 'lie', { mood: 'sleep' })}</div>
      <div style="position:absolute;left:${p(81 - V.lie.w / 2, 96)};top:${p(36 - V.lie.h, 72)};width:${p(V.lie.w, 96)}">${catSVG('mochi', 'lie')}</div>
      <div style="position:absolute;left:${p(44, 96)};top:${p(68 - V.walk.h, 72)};width:${p(V.walk.w, 96)}">${catSVG('kuro', 'walk')}</div>
      <span class="tut-tag" style="right:4%;top:5%">${Room.icon('hammer', 1)}布置</span></div>`;
    return [
      { art: `<div class="tut-hero">${catSVG('nico', 'front', { mood: 'happy' })}<span class="f1">${Room.icon('stick', 3)}</span><span class="f2">${Room.icon('coin', 3)}</span><span class="f3">${Room.icon('heart', 3)}</span></div>`,
        title: '欢迎来到刷题本', text: '一边刷题，一边养一屋子的猫。<br>花 30 秒看看怎么玩吧！' },
      { art: `<div class="tut-q pbox"><div class="stem"><ruby>諦<rt>あきら</rt></ruby>める</div>
          <div class="opts"><i>A 坚持</i><i class="ok">B 放弃</i><i>C 期待</i><i>D 着急</i></div></div>`,
        title: '① 开始学习', text: '点首页的「开始学习」选一个题库。<br>每题四选一，日语题可显示假名注音。<br>答对和连对都能赚 <b>金币</b>。<br>完成至少 10 题的一轮练习，可获得一份猫零食。' },
      { art: `<div class="tut-q pbox"><div class="stem">JSON</div></div>`,
        title: '② 导入自己的题库', text: '在「设置 → 下载题库模板」保存 JSON 模板，按示例填写题目。<br>回到「开始学习 → 我的题库」，先选朗读语言，再点「导入题库」选择文件。<br>导入成功后会直接打开题库。' },
      { art: `<div class="tut-q pbox"><div class="stem">Hello <span class="icon-btn">${ICON.sound}</span></div></div>`,
        title: '③ 听题目朗读', text: '导入其他语言的题库时，从列表中选择对应语言。<br>四选一题答完后，点喇叭就能听题干。系统朗读需要设备有对应语音。<br>已有题库可以选好语言后重新导入原文件，确认替换。' },
      { art: `<div class="tut-visit"><div class="cat">${catSVG('mike', 'front')}<span class="mark">!</span></div>
          <div class="side">${Room.icon('stick', 3)}${Room.icon('snack', 3)}${Room.icon('dry', 3)}</div>${heartsHTML(3)}</div>`,
        title: '④ 猫咪来访', text: '答题时，右上角偶尔会有猫来看你。<br>点它、喂零食，就有机会带回家。<br>每次来访最多喂两次，成功后它就会离开答题区。<br>同一只猫再驯服会加亲密度，满 5 格还会送你礼物。' },
      { art: miniRoom,
        title: '⑤ 布置小屋', text: '用金币在「商店」买家具和新小屋，点「布置」拖动摆放。<br>小屋里的猫会自己走动、睡觉，可以摸摸，也可以拎起来。' },
      { art: `<div class="tut-hero">${Room.icon('gift', 6)}</div>`,
        title: '每天都来看看', text: '首页每天有一份 <b>每日礼物</b>。<br>答题进度和自建题库保存在当前浏览器。<br>换设备时，在「设置」导出进度备份，再到新设备导入。' },
    ];
  }
  function showTutorial() {
    document.querySelectorAll('.modal-wrap.tut-wrap').forEach(m => m.remove());
    const slides = tutorialSlides();
    let i = 0;
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap tut-wrap';
    const close = () => { LS.set('kb.tutorial', 1); wrap.remove(); };
    const render = () => {
      const s = slides[i], last = i === slides.length - 1;
      wrap.firstChild.innerHTML = `
        <div class="tut-art">${s.art}</div>
        <h2>${s.title}</h2><p>${s.text}</p>
        <div class="tut-dots">${slides.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
        <div class="btn-row">${i ? '<button class="btn pbox pbtn" data-prev>上一步</button>' : '<button class="btn pbox pbtn" data-skip>跳过</button>'}
          <button class="btn pbox pbtn primary" data-next>${last ? '开始吧！' : '下一步'}</button></div>`;
    };
    wrap.innerHTML = '<div class="modal pbox tut"></div>';
    render();
    document.body.appendChild(wrap);
    wrap.addEventListener('click', e => {
      if (e.target.closest('[data-skip]')) return close();
      if (e.target.closest('[data-prev]')) { i--; render(); return; }
      if (e.target.closest('[data-next]')) { if (i === slides.length - 1) { fx.win(); return close(); } i++; render(); }
    });
  }

  // ================================================================ 设置 & 备份
  function seg(name, opts) {
    return `<div class="seg" data-set="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(settings[name]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  }
  // 导入文件沿用仓库题库格式，只保存答题功能使用的字段。
  function deckLanguageField() {
    return `<label class="set-row"><span>导入时的朗读语言</span>
      <select data-deck-language>${Object.entries(SPEECH_LANGUAGES).map(([key, name]) =>
        `<option value="${key}">${esc(name)}</option>`).join('')}</select></label>`;
  }

  function validateLocalDeck(d, selectedLanguage = 'auto') {
    const isText = v => typeof v === 'string' && v.trim().length > 0;
    const isObject = v => v && typeof v === 'object' && !Array.isArray(v);
    if (!isObject(d) || !isText(d.id) || !/^[a-z0-9][a-z0-9-]*$/.test(d.id) || !isText(d.title)) {
      throw new Error('请提供题库名称 title 和题库 ID（只用小写字母、数字和连字符）');
    }
    const speechLanguage = selectedLanguage === 'auto' ? (d.speechLanguage ?? 'auto') : selectedLanguage;
    if (typeof speechLanguage !== 'string' || !Object.hasOwn(SPEECH_LANGUAGES, speechLanguage)) {
      throw new Error('不支持题库里的朗读语言，请在导入时选择日语、英语、西班牙语或关闭');
    }
    const { vocab = [], questions = [] } = d;
    if (!Array.isArray(vocab) || !Array.isArray(questions) || (!vocab.length && !questions.length)) {
      throw new Error('请在 vocab 或 questions 数组里至少填写一项');
    }
    if (vocab.length && vocab.length < 4) throw new Error('词汇题至少需要 4 个词，才能生成四选一');
    const words = new Set(), meanings = new Set();
    const cleanVocab = vocab.map((v, i) => {
      if (!isObject(v) || !isText(v.jp) || !isText(v.zh)) throw new Error(`第 ${i + 1} 个单词需要 jp 和 zh`);
      const jp = v.jp.trim(), zh = v.zh.trim();
      const kana = isText(v.kana) ? v.kana.trim() : '';
      if ((KANJI.test(plain(jp)) && !kana && !/\{[^|{}]+\|[^{}]+\}/.test(jp)) || KANJI.test(kana)) {
        throw new Error(`第 ${i + 1} 个单词的 kana 需要填写假名读音`);
      }
      if (words.has(plain(jp)) || meanings.has(zh)) throw new Error(`第 ${i + 1} 个单词的日语或中文释义重复`);
      words.add(plain(jp)); meanings.add(zh);
      return { jp, kana, zh, note: isText(v.note) ? v.note : '' };
    });
    const modes = d.vocabModes ?? Object.keys(VOCAB_MODES);
    if (!Array.isArray(modes) || !modes.length || modes.some(m => typeof m !== 'string' || !Object.hasOwn(VOCAB_MODES, m))) {
      throw new Error('vocabModes 只支持 jp2zh、zh2jp 和 reading');
    }
    if (vocab.length && !questions.length && modes.every(m => m === 'reading') &&
        !cleanVocab.some(v => KANJI.test(plain(v.jp)) && (v.kana || v.jp.includes('{')))) {
      throw new Error('选读音模式至少需要一个带读音的汉字词');
    }
    const ids = new Set();
    const cleanQuestions = questions.map((q, i) => {
      const fail = message => { throw new Error(`第 ${i + 1} 道选择题${message}`); };
      if (!isObject(q) || !isText(q.q) || !Array.isArray(q.options) || q.options.length !== 4 || !q.options.every(isText) ||
          new Set(q.options.map(o => plain(o).trim())).size !== 4) fail('需要题干和 4 个不同选项');
      const answer = Number.isInteger(q.answer) ? q.answer : q.options.indexOf(q.answer);
      if (answer < 0 || answer >= 4) fail('的 answer 应填写正确选项下标（0–3）或选项原文');
      const id = isText(q.id) ? q.id.trim() : hash(q.q + '|' + q.options.join('|'));
      if (ids.has(id)) fail('的 ID 或题目内容重复');
      ids.add(id);
      return { id, q: q.q, options: q.options, answer, explain: isText(q.explain) ? q.explain : '',
        kind: isText(q.kind) ? q.kind : '', prompt: isText(q.prompt) ? q.prompt : '',
        speechText: isText(q.speechText) ? q.speechText : '', shuffle: q.shuffle !== false };
    });
    return { id: d.id, title: d.title.trim(), description: isText(d.description) ? d.description : '',
      icon: isText(d.icon) ? d.icon : '本', color: Object.hasOwn(ACCENTS, d.color) ? d.color : 'ai',
      speechLanguage, vocabModes: [...new Set(modes)], vocab: cleanVocab, questions: cleanQuestions };
  }

  function bindDeckImport(root) {
    const button = root.querySelector('[data-import-deck]');
    const input = root.querySelector('[data-deck-file]');
    const language = root.querySelector('[data-deck-language]');
    button.onclick = () => input.click();
    input.onchange = async () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      const selectedLanguage = language.value;
      button.disabled = true;
      try {
        let data;
        const content = (await file.text()).replace(/^\uFEFF/, '');
        try { data = JSON.parse(content); }
        catch { throw new Error('文件不是有效的 JSON，请参考题库模板'); }
        if (data?.app === 'quiz-book') throw new Error('这是进度备份，请用「设置 → 导入备份」');
        const deck = validateLocalDeck(data, selectedLanguage);
        if (localDecks.some(d => d.id === deck.id) &&
            !(await askConfirm(`替换「${deck.title}」？`, '同 ID 的本地题库会被替换，题目 ID 相同的练习记录会保留。', '替换'))) return;
        saveLocalDecks([...localDecks.filter(d => d.id !== deck.id), deck]);
        closeSheet();
        const target = '#/deck/' + encodeURIComponent('local:' + deck.id);
        if (location.hash === target) route(); else location.hash = target;
        toast(`已导入「${deck.title}」`);
      } catch (e) { toast('导入失败：' + e.message); }
      finally { button.disabled = false; }
    };
  }

  function exportDeckTemplate() {
    downloadJSON({
      id: 'my-practice', title: '我的练习', speechLanguage: 'auto',
      questions: [{
        q: '日本的首都是哪里？', options: ['东京', '大阪', '名古屋', '京都'], answer: 0,
        explain: '东京是日本的首都。',
      }],
    }, '刷题本题库模板.json');
  }

  function downloadJSON(data, filename) {
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function exportBackup() {
    const data = { app: 'quiz-book', v: 3, at: new Date().toISOString(), settings, progress, days, stats, pet, localDecks };
    downloadJSON(data, `刷题本备份-${todayKey()}.json`);
    LS.set('kb.backupAt', Date.now());
    toast('备份文件已导出，请保存好');
  }
  function importBackup(file) {
    const r = new FileReader();
    r.onload = async () => {
      try {
        const d = JSON.parse(r.result);
        if (d.app !== 'quiz-book' || !d.progress) throw new Error('不是刷题本的备份文件');
        let decks;
        if (d.localDecks !== undefined) {
          if (!Array.isArray(d.localDecks)) throw new Error('备份中的本地题库格式不正确');
          decks = d.localDecks.map(deck => validateLocalDeck(deck));
          if (new Set(decks.map(deck => deck.id)).size !== decks.length) throw new Error('备份中的题库 ID 重复');
        }
        if (!(await askConfirm(`导入 ${String(d.at || '').slice(0, 10)} 的备份？`,
          decks ? '当前设备上的进度和本地题库会被覆盖。' : '当前设备上的进度会被覆盖。', '导入'))) return;
        if (decks) saveLocalDecks(decks);
        settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
        progress = d.progress || {}; days = d.days || {};
        stats = Object.assign({ correct: 0, answered: 0, seconds: 0, rounds: 0, perfect: 0 }, d.stats || {});
        pet = migratePet(d.pet || newPet());
        saveSettings(); saveProgress(); savePet();
        if (settings.backgroundMusic !== true) pauseBackgroundMusic();
        applyBackgroundVolume();
        sim = null;
        toast('导入成功'); viewSettings();
      } catch (e) { toast('导入失败：' + e.message); }
    };
    r.readAsText(file);
  }
  function viewSettings() {
    const last = LS.get('kb.backupAt', 0);
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn pbox pbtn" data-go="#/" aria-label="返回">${ICON.back}</button><div class="title">设置</div></div>
      <div class="settings">
        <div class="set-group pbox">
          <div class="set-row"><div class="l">假名注音<small>汉字上方的平假名读音</small></div>${seg('furigana', [['always', '一直'], ['after', '答后']])}</div>
          <div class="set-row"><div class="l">答题后自动朗读<small>日语可用在线备用语音，英语和西班牙语使用系统语音</small></div>${seg('autoSpeak', [['false', '关'], ['true', '开']])}</div>
          <div class="set-row"><div class="l">背景音乐<small><a href="${BACKGROUND_TRACK.source}" target="_blank" rel="noopener">Smooth Lovin</a> · Kevin MacLeod · <a href="${BACKGROUND_TRACK.license}" target="_blank" rel="noopener">CC BY 3.0</a></small></div>${seg('backgroundMusic', [['false', '关'], ['true', '开']])}</div>
          <label class="set-row">
            <span class="l">背景音乐音量</span>
            <input type="range" min="0" max="100" step="1" value="${backgroundVolume()}" data-background-volume style="width:min(36vw, 180px); min-width:0; accent-color:var(--blue)">
            <output data-background-volume-value style="min-width:4ch; text-align:right">${backgroundVolume()}%</output>
          </label>
          <div class="set-row"><div class="l">音效</div>${seg('sfx', [['false', '关'], ['true', '开']])}</div>
          <div class="set-row"><div class="l">音效风格<small>点一下试听</small></div>${seg('sound', Object.entries(SOUND_PACKS).map(([k, v]) => [k, v.name]))}</div>
          <div class="set-row"><div class="l">震动反馈<small>仅部分安卓手机支持</small></div>${seg('haptics', [['false', '关'], ['true', '开']])}</div>
          <div class="set-row"><div class="l">每轮题数</div>${seg('roundSize', [[10, '10'], [20, '20'], [30, '30'], [50, '50']])}</div>
        </div>
        <div class="set-group pbox">
          <button class="set-row pbtn" data-tutorial><div class="l">新手教程<small>再看一遍怎么玩</small></div>▶</button>
          <button class="set-row pbtn" data-go="#/changelog"><div class="l">更新日志<small>当前版本 ${esc(APP_VERSION)}</small></div>▶</button>
        </div>
        <div class="set-group pbox">
          <button class="set-row pbtn" data-import-deck><div class="l">导入题库<small>选取 JSON 文件，题库只保存在当前浏览器</small></div>▶</button>
          ${deckLanguageField()}
          <input type="file" accept=".json,application/json" data-deck-file hidden>
          <button class="set-row pbtn" data-deck-template><div class="l">下载题库模板<small>按模板填写题目和正确答案</small></div>▶</button>
        </div>
        <div class="set-group pbox">
          <button class="set-row pbtn" data-export><div class="l">导出进度备份<small>${last ? '上次备份：' + todayKey(new Date(last)) : '还没有备份过'} · 包括答题记录、本地题库、道具和猫咪</small></div>▶</button>
          <label class="set-row pbtn" style="cursor:pointer"><div class="l">导入备份<small>换手机或清了浏览器数据后用</small></div>▶<input type="file" accept=".json,application/json" data-import hidden></label>
        </div>
        <div class="set-group pbox">
          <button class="set-row pbtn" data-refresh><div class="l">强制更新<small>手机上没更新到最新版时点这里（不会清除进度）</small></div>▶</button>
          <button class="set-row pbtn" data-reset><div class="l danger">清空所有数据<small>答题进度、道具、猫咪都会删除</small></div>▶</button>
        </div>
        <div class="footer-note">iPhone 上长时间不打开网页，浏览器可能会清掉数据，建议每周导出一次备份<br>当前版本 ${APP_VERSION}</div>
      </div>`;
    $app.querySelectorAll('[data-set]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
      const k = g.dataset.set; let v = b.dataset.v;
      if (k === 'roundSize') v = +v; if (['autoSpeak', 'sfx', 'haptics', 'backgroundMusic'].includes(k)) v = v === 'true';
      settings[k] = v;
      saveSettings();
      if (k === 'backgroundMusic') {
        if (v) playBackgroundMusic(); else pauseBackgroundMusic();
      }
      viewSettings();
      if (k === 'sound') setTimeout(fx.correct, 30);
    }));
    const volumeInput = $app.querySelector('[data-background-volume]');
    const volumeValue = $app.querySelector('[data-background-volume-value]');
    volumeInput.oninput = () => {
      settings.backgroundMusicVolume = volumeInput.valueAsNumber;
      volumeValue.textContent = backgroundVolume() + '%';
      applyBackgroundVolume();
      saveSettings();
    };
    bindDeckImport($app);
    $app.querySelector('[data-deck-template]').onclick = exportDeckTemplate;
    $app.querySelector('[data-export]').onclick = exportBackup;
    $app.querySelector('[data-import]').onchange = e => e.target.files[0] && importBackup(e.target.files[0]);
    // 清掉离线缓存再重新加载；进度存在 localStorage，不受影响
    $app.querySelector('[data-refresh]').onclick = async () => {
      toast('正在更新…');
      try {
        if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
        if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
      } catch {}
      location.replace(location.pathname + '?u=' + Date.now() + '#/');
    };
    $app.querySelector('[data-tutorial]').onclick = showTutorial;
    $app.querySelector('[data-reset]').onclick = async () => {
      if (await askConfirm('确定清空所有数据？', '答题进度、道具、家具和猫咪都会删除，且不可撤销。', '清空')) {
        progress = {}; days = {}; stats = { correct: 0, answered: 0, seconds: 0, rounds: 0, perfect: 0 }; pet = newPet();
        saveProgress(); savePet(); sim = null; toast('已清空');
      }
    };
  }

  function viewChangelog() {
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn pbox pbtn" data-go="#/settings" aria-label="返回设置">${ICON.back}</button><div class="title">更新日志</div></div>
      <div class="settings">
        ${RELEASE_NOTES.map(release => `
          <section class="set-group pbox" aria-label="${esc(release.version)}">
            <h2 class="set-row">${esc(release.version)}</h2>
            <ul style="margin:0;padding:0 20px 14px 34px">
              ${release.changes.map(change => `<li>${esc(change)}</li>`).join('')}
            </ul>
          </section>`).join('')}
      </div>`;
  }

  // ================================================================ 路由
  function route() {
    const h = location.hash || '#/';
    stopSpeech(); closeSheet();
    if (h !== '#/') { editMode = false; selIdx = -1; }
    document.querySelectorAll('.modal-wrap').forEach(m => m.remove());
    if (h.startsWith('#/deck/')) viewDeck(decodeURIComponent(h.slice(7)));
    else if (h === '#/quiz') viewQuiz();
    else if (h === '#/result') viewResult();
    else if (h === '#/settings') viewSettings();
    else if (h === '#/changelog') viewChangelog();
    else if (h === '#/cats') viewCats();
    else if (h === '#/shop') viewShop();
    else if (h.startsWith('#/cat/')) viewCat(h.slice(6));
    else if (h.startsWith('#/kana')) viewKana(h.slice(7));
    else viewHome();
    if (h !== '#/quiz') window.scrollTo(0, 0);
  }
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) location.hash = g.dataset.go;
  });
  document.addEventListener('keydown', e => {
    if (location.hash !== '#/quiz' || !session || document.querySelector('.modal-wrap')) return;
    const k = e.key.toLowerCase();
    const idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (!session.answered && idx >= 0 && idx < session.current.q.options.length) answer(idx);
    else if (session.answered && (k === 'enter' || k === ' ')) { e.preventDefault(); next(); }
  });
  window.addEventListener('hashchange', route);

  (async () => {
    $app.innerHTML = '<div class="loading">加载中…</div>';
    try {
      try { await loadData(); }
      catch (e) { console.warn('内置题库加载失败', e); registerLocalDecks(); toast('暂时无法加载内置题库，仍可使用本地题库'); }
      route();
      // 新用户第一次打开：弹出新手教程（老用户已有进度就不打扰）
      if (!LS.get('kb.tutorial', 0)) { if (Object.keys(progress).length || stats.answered) LS.set('kb.tutorial', 1); else setTimeout(showTutorial, 400); }
    }
    catch (e) { $app.innerHTML = `<div class="loading"><div style="text-align:center">题库加载失败<br><small>${esc(e.message)}</small><br><small>请用 GitHub Pages 或本地服务器打开</small></div></div>`; }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      // 有新版本接管页面时自动刷新一次，免得新旧文件混用
      const hadController = !!navigator.serviceWorker.controller;
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
        reg.update();
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update(); });
      }).catch(() => {});
    }
  })();
})();
