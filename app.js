/* 刷题本 — 静态刷题 PWA
 * 题库在 decks/ 目录，由 decks/index.json 列出。格式见 AGENTS.md。
 * 进度保存在浏览器 localStorage。
 */
(() => {
  'use strict';

  // ---------------------------------------------------------------- storage
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const DEFAULT_SETTINGS = { furigana: 'always', autoSpeak: false, roundSize: 20, sfx: true, haptics: true };
  let settings = Object.assign({}, DEFAULT_SETTINGS, LS.get('kb.settings', {}));
  let progress = LS.get('kb.progress', {});   // key -> {b: box, d: dueTs, c: correct, w: wrong, t: lastTs}
  let days = LS.get('kb.days', {});           // 'YYYY-MM-DD' -> answered count
  const saveSettings = () => LS.set('kb.settings', settings);
  const saveProgress = () => { LS.set('kb.progress', progress); LS.set('kb.days', days); };

  const DAY = 86400000;
  const INTERVALS = [0, 1, 2, 4, 8, 16, 32].map(d => d * DAY); // Leitner 盒子间隔
  const MASTERED_BOX = 4;

  // ---------------------------------------------------------------- utils
  const $app = document.getElementById('app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const todayKey = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;
  const HAS_KANA = /[぀-ヿ]/;
  const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const plain = s => String(s ?? '').replace(/\{([^|{}]+)\|([^{}]+)\}/g, '$1');
  const reading = s => String(s ?? '').replace(/\{([^|{}]+)\|([^{}]+)\}/g, '$2');

  // 文本 → HTML：转义、{漢字|かんじ} 注音、___ 填空、换行
  function rich(s, { blank = true } = {}) {
    let h = esc(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');
    if (blank) h = h.replace(/_{2,}|＿{2,}/g, '<span class="blank">　</span>');
    return h.replace(/\n/g, '<br>');
  }

  // 根据 kana 自动给单词注音：諦める + あきらめる → <ruby>諦<rt>あきら</rt></ruby>める
  function autoRuby(jp, kana) {
    if (jp.includes('{')) return rich(jp, { blank: false });
    if (!kana || !KANJI.test(jp) || jp === kana) return esc(jp);
    const runs = [];
    for (const ch of jp) {
      const k = KANJI.test(ch);
      if (runs.length && runs[runs.length - 1].k === k) runs[runs.length - 1].s += ch;
      else runs.push({ k, s: ch });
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
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800);
  }

  // ---------------------------------------------------------------- speech
  // 优先用系统日语语音；设备没有日语语音（很多安卓机、Windows）时改用在线发音
  const canSpeak = true;
  const hasSynth = 'speechSynthesis' in window;
  let jaVoice = null;
  function pickVoice() {
    if (!hasSynth) return;
    const vs = speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang));
    jaVoice = vs.find(v => /google|kyoko|nanami|haruka|otoya/i.test(v.name)) || vs[0] || null;
  }
  if (hasSynth) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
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
  function speak(text, btn) {
    if (!text) return;
    stopSpeech();
    const token = speakToken;
    setBusy(btn, true);
    const voices = hasSynth ? speechSynthesis.getVoices() : [];
    if (!hasSynth || (voices.length && !jaVoice)) return playOnline(text, btn, token);
    // 有日语语音，或语音列表还没加载（iOS）：先试系统语音，1.5 秒没开口就换在线发音
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP'; u.rate = 0.9;
    if (jaVoice) u.voice = jaVoice;
    let started = false;
    u.onstart = () => { started = true; };
    u.onend = () => token === speakToken && setBusy(btn, false);
    u.onerror = () => { if (token === speakToken && !started) playOnline(text, btn, token); };
    speechSynthesis.speak(u);
    setTimeout(() => { if (token === speakToken && !started && !speechSynthesis.speaking) { speechSynthesis.cancel(); playOnline(text, btn, token); } }, 1500);
  }

  // ---------------------------------------------------------------- feedback（音效 + 震动 + 动效）
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null;
  function tone(notes, { type = 'sine', gain = 0.12, gap = 0.09, dur = 0.16 } = {}) {
    if (!settings.sfx || !AC) return;
    try {
      ac = ac || new AC();
      if (ac.state === 'suspended') ac.resume();
      const t0 = ac.currentTime;
      notes.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = f;
        const t = t0 + i * gap;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(ac.destination);
        o.start(t); o.stop(t + dur + 0.02);
      });
    } catch {}
  }
  const buzz = p => { if (settings.haptics && navigator.vibrate) navigator.vibrate(p); };
  const fx = {
    tap() { tone([1400], { type: 'triangle', gain: 0.035, dur: 0.04 }); buzz(8); },
    correct() { tone([880, 1318.5], { gain: 0.11, gap: 0.08, dur: 0.22 }); buzz(18); },
    combo() { tone([880, 1108.7, 1318.5, 1760], { gain: 0.09, gap: 0.06, dur: 0.2 }); buzz([12, 40, 12]); },
    wrong() { tone([220, 185], { type: 'triangle', gain: 0.13, gap: 0.11, dur: 0.2 }); buzz([40, 50, 40]); },
    finish() { tone([523.3, 659.3, 784, 1046.5], { gain: 0.1, gap: 0.1, dur: 0.35 }); buzz([20, 60, 20]); },
  };

  // 按下时的水波纹
  const PRESSABLE = '.opt, .mode-btn, .deck-card, .btn, .next-btn, .icon-btn, .seg button, .set-row';
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest(PRESSABLE);
    if (!el || el.disabled) return;
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const rp = document.createElement('span');
    rp.className = 'ripple';
    rp.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    el.appendChild(rp);
    setTimeout(() => rp.remove(), 650);
    if (!el.classList.contains('opt')) fx.tap();
  }, { passive: true });

  // 答对时从选项里迸出的小彩点
  function burst(el) {
    const r = el.getBoundingClientRect();
    const colors = ['var(--matcha)', 'var(--gold)', 'var(--ai)', 'var(--shu)'];
    for (let i = 0; i < 14; i++) {
      const d = document.createElement('i');
      d.className = 'spark';
      const a = Math.random() * Math.PI * 2, dist = 40 + Math.random() * 60;
      d.style.cssText = `left:${r.left + 26}px;top:${r.top + r.height / 2}px;background:${colors[i % 4]};--dx:${Math.cos(a) * dist}px;--dy:${Math.sin(a) * dist - 20}px`;
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 700);
    }
  }

  // ---------------------------------------------------------------- data
  let catalog = { general: [], special: [] };
  const deckById = {};
  let allVocab = [];

  async function loadData() {
    const res = await fetch('decks/index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('无法读取 decks/index.json');
    const index = await res.json();
    for (const group of ['general', 'special']) {
      const files = index[group] || [];
      const decks = await Promise.all(files.map(async f => {
        try {
          const r = await fetch(f, { cache: 'no-cache' });
          if (!r.ok) throw new Error(r.status);
          const d = await r.json();
          d.group = group; d.file = f;
          d.id = d.id || f.replace(/^.*\/|\.json$/g, '');
          return d;
        } catch (e) { console.warn('题库加载失败', f, e); return null; }
      }));
      catalog[group] = decks.filter(Boolean);
      catalog[group].forEach(d => { deckById[d.id] = d; });
    }
    allVocab = Object.values(deckById).flatMap(d => d.vocab || []);
  }

  const VOCAB_MODES = {
    jp2zh: '看词选义',
    zh2jp: '看义选词',
    reading: '选读音',
  };

  // 一个题库里所有"题目单元"：每个单词按模式拆成多题，加上自由选择题
  function deckUnits(deck) {
    if (deck._units) return deck._units;
    const units = [];
    const modes = deck.vocabModes || ['jp2zh', 'zh2jp', 'reading'];
    for (const item of deck.vocab || []) {
      for (const mode of modes) {
        if (!VOCAB_MODES[mode]) continue;
        if (mode === 'reading' && (!KANJI.test(plain(item.jp)) || !(item.kana || item.jp.includes('{')))) continue;
        units.push({ key: `${deck.id}:v:${plain(item.jp)}:${mode}`, type: 'vocab', mode, item });
      }
    }
    (deck.questions || []).forEach(q => {
      units.push({ key: `${deck.id}:q:${q.id || hash(q.q + '|' + (q.options || []).join('|'))}`, type: 'mcq', q });
    });
    return (deck._units = units);
  }

  function itemKana(item) { return item.kana || reading(item.jp); }

  function buildQuestion(deck, unit) {
    if (unit.type === 'mcq') {
      const q = unit.q;
      const opts = q.options.map((o, i) => ({ html: rich(o, { blank: false }), plain: plain(o), ok: typeof q.answer === 'number' ? i === q.answer : o === q.answer }));
      const ordered = q.shuffle === false ? opts : shuffle(opts);
      const ans = ordered.find(o => o.ok);
      const isJa = HAS_KANA.test(q.q);
      return {
        unit, kind: q.kind || (isJa ? '语法 · 选择' : '选择题'),
        stemHtml: rich(q.q), stemClass: plain(q.q).length <= 8 ? 'mid' : 'text',
        prompt: q.prompt || '',
        options: ordered.map(o => ({ html: o.html, ok: o.ok, jp: HAS_KANA.test(o.plain) })),
        answerHtml: ans ? ans.html : '',
        explainHtml: q.explain ? rich(q.explain, { blank: false }) : '',
        speakText: isJa && ans ? plain(q.q).replace(/_{2,}|＿{2,}/g, ans.plain) : '',
        speakBefore: false,
      };
    }
    const { item, mode } = unit;
    const pool = (deck.vocab && deck.vocab.length >= 4) ? deck.vocab : allVocab;
    const pj = plain(item.jp);
    const cands = shuffle(pool.filter(x => plain(x.jp) !== pj && x.zh !== item.zh && (mode !== 'reading' || itemKana(x) !== itemKana(item))));
    const distract = cands.slice(0, 3);
    const all = shuffle([item, ...distract]);
    const wordHtml = autoRuby(item.jp, item.kana);
    const base = {
      unit, kind: VOCAB_MODES[mode],
      answerHtml: `<span class="jp">${wordHtml}</span>　${esc(item.zh)}`,
      explainHtml: item.note ? rich(item.note, { blank: false }) : '',
      speakText: itemKana(item) || pj,
    };
    if (mode === 'jp2zh') return { ...base, stemHtml: wordHtml, stemClass: 'big jp', prompt: '选择正确的中文意思', speakBefore: true,
      options: all.map(x => ({ html: esc(x.zh), ok: x === item })) };
    if (mode === 'zh2jp') return { ...base, stemHtml: esc(item.zh), stemClass: 'mid', prompt: '选择对应的日语', speakBefore: false,
      options: all.map(x => ({ html: autoRuby(x.jp, x.kana), ok: x === item, jp: true })) };
    return { ...base, stemHtml: wordHtml, stemClass: 'big jp rt-hold', prompt: '这个词怎么读？', speakBefore: false,
      options: all.map(x => ({ html: esc(itemKana(x)), ok: x === item, jp: true })) };
  }

  // ---------------------------------------------------------------- progress
  function deckStats(deck, now = Date.now()) {
    const units = deckUnits(deck);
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

  function record(key, ok) {
    const now = Date.now();
    const p = progress[key] || { b: 0, d: now, c: 0, w: 0 };
    if (ok) { p.c++; p.b = Math.min(p.b + 1, INTERVALS.length - 1); p.d = now + INTERVALS[p.b]; }
    else { p.w++; p.b = 0; p.d = now; }
    p.t = now;
    progress[key] = p;
    const tk = todayKey();
    days[tk] = (days[tk] || 0) + 1;
    saveProgress();
  }

  function streak() {
    let n = 0; const d = new Date();
    if (!days[todayKey(d)]) d.setDate(d.getDate() - 1); // 今天还没练也不断签
    while (days[todayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  // ---------------------------------------------------------------- session
  let session = null;

  // 同一个单词在一轮里尽量只出一种题型，避免前一题泄露后一题的答案
  function spreadItems(units, n) {
    const seen = new Set(), first = [], later = [];
    for (const u of units) {
      const k = u.type === 'vocab' ? plain(u.item.jp) : u.key;
      (seen.has(k) ? later : first).push(u); seen.add(k);
    }
    return first.concat(later).slice(0, n);
  }

  function startSession(deckId, mode) {
    const deck = deckById[deckId];
    const units = deckUnits(deck);
    const now = Date.now();
    const N = settings.roundSize;
    let pick;
    if (mode === 'wrong') {
      pick = shuffle(units.filter(u => { const p = progress[u.key]; return p && p.w > 0 && p.b < 3; })).slice(0, N);
    } else if (mode === 'random') {
      pick = shuffle(spreadItems(shuffle(units), N));
    } else { // smart：先复习到期/做错的，再补新题，最后是还没到期的
      const due = units.filter(u => { const p = progress[u.key]; return p && (p.b === 0 || p.d <= now); })
        .sort((a, b) => progress[a.key].b - progress[b.key].b || progress[a.key].d - progress[b.key].d);
      const fresh = shuffle(units.filter(u => !progress[u.key]));
      const rest = units.filter(u => { const p = progress[u.key]; return p && p.b > 0 && p.d > now; })
        .sort((a, b) => progress[a.key].d - progress[b.key].d);
      pick = shuffle(spreadItems([...due, ...fresh, ...rest], N));
    }
    if (!pick.length) { toast('这里暂时没有题目'); return; }
    session = {
      deckId, mode,
      queue: pick.map(u => ({ unit: u, retry: false })),
      pos: 0, firstTotal: pick.length, correct: 0, wrongs: [], seenWrong: new Set(),
      current: null, answered: false,
    };
    location.hash = '#/quiz';
  }

  // ---------------------------------------------------------------- views
  const ICON = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  };
  const ACCENTS = { ai: ['--ai', '--ai-soft'], shu: ['--shu', '--shu-soft'], matcha: ['--matcha', '--matcha-soft'], gold: ['--gold', '--shu-soft'] };
  const accentStyle = d => { const a = ACCENTS[d.color] || (d.group === 'special' ? ACCENTS.shu : ACCENTS.ai); return `--accent:var(${a[0]});--accent-soft:var(${a[1]})`; };

  function deckCard(d) {
    const s = deckStats(d);
    const pct = s.total ? Math.round(s.mastered / s.total * 100) : 0;
    const dueTxt = s.due ? `${s.due} 待复习` : (s.fresh ? `${s.fresh} 新题` : '已完成');
    return `<button class="deck-card ${d.group === 'special' ? 'exam' : ''}" style="${accentStyle(d)}" data-go="#/deck/${encodeURIComponent(d.id)}">
      <div class="badge">${esc(d.icon || '📘')}</div>
      <div class="meta">
        <div class="name">${esc(d.title)}</div>
        <div class="desc">${s.total} 题 · 掌握 ${pct}%${d.description ? ' · ' + esc(d.description) : ''}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </div>
      <span class="due ${s.due ? '' : 'ok'}">${dueTxt}</span>
    </button>`;
  }

  function viewHome() {
    const now = new Date();
    const wd = '日月火水木金土'[now.getDay()];
    const all = [...catalog.general, ...catalog.special];
    const due = all.reduce((n, d) => n + deckStats(d).due, 0);
    $app.innerHTML = `
      <div class="topbar"><div class="title"></div><button class="icon-btn" data-go="#/settings" aria-label="设置">${ICON.gear}</button></div>
      <div class="hero">
        <div>
          <h1>刷题本<span class="seal">学</span></h1>
          <div class="date">${now.getMonth() + 1}月${now.getDate()}日（${wd}）· 今日も一歩ずつ</div>
        </div>
      </div>
      <div class="stats-strip">
        <div><b>${days[todayKey()] || 0}</b><span>今日答题</span></div>
        <div class="hot"><b>${streak()}</b><span>连续天数</span></div>
        <div><b>${due}</b><span>待复习</span></div>
      </div>
      <div class="section-h"><h2>通用题库</h2><small>长期积累</small></div>
      <div class="deck-list">${catalog.general.map(deckCard).join('') || '<div class="empty">还没有通用题库</div>'}</div>
      <div class="section-h"><h2>专项训练</h2><small>考试 / 主题突击</small></div>
      <div class="deck-list">${catalog.special.map(deckCard).join('') || '<div class="empty">还没有专项题库<br>在 decks/special/ 新建一个吧</div>'}</div>
      <div class="footer-note">题库共 ${all.reduce((n, d) => n + deckStats(d).total, 0)} 题 · 进度保存在本机</div>`;
  }

  function ring(pct) {
    const r = 64, c = 2 * Math.PI * r;
    return `<svg width="150" height="150" viewBox="0 0 150 150">
      <circle cx="75" cy="75" r="${r}" fill="none" stroke="var(--bg-deep)" stroke-width="10"/>
      <circle cx="75" cy="75" r="${r}" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}" style="transition:stroke-dashoffset .8s ease"/>
    </svg>`;
  }

  function viewDeck(id) {
    const d = deckById[id];
    if (!d) { location.hash = '#/'; return; }
    const s = deckStats(d);
    const pct = s.total ? Math.round(s.mastered / s.total * 100) : 0;
    const smartN = Math.min(settings.roundSize, s.total);
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn" data-go="#/" aria-label="返回">${ICON.back}</button><div class="title"></div></div>
      <div style="${accentStyle(d)}">
        <div class="deck-head">
          <div class="badge">${esc(d.icon || '📘')}</div>
          <span class="tag ${d.group === 'special' ? 'exam' : ''}">${d.group === 'special' ? '专项训练' : '通用题库'}</span>
          <h1>${esc(d.title)}</h1>
          ${d.description ? `<p>${esc(d.description)}</p>` : ''}
        </div>
        <div class="ring-wrap"><div class="ring">${ring(pct)}<div class="center"><b>${pct}%</b><span>已掌握</span></div></div></div>
        <div class="mini-stats">
          <div><b>${s.total}</b><span>总题数</span></div>
          <div><b>${s.fresh}</b><span>未学</span></div>
          <div><b>${s.due}</b><span>待复习</span></div>
          <div><b>${s.wrong}</b><span>错题</span></div>
        </div>
        <div class="modes">
          <button class="mode-btn primary" data-start="smart">
            <span class="ic">✦</span><span class="grow"><div class="t">智能练习</div><div class="s">先复习到期和做错的，再学新题</div></span><span class="n">${smartN} 题</span>
          </button>
          <button class="mode-btn" data-start="random">
            <span class="ic">🎲</span><span class="grow"><div class="t">随机抽题</div><div class="s">从全部题目里随机出</div></span><span class="n">${smartN} 题</span>
          </button>
          <button class="mode-btn" data-start="wrong" ${s.wrong ? '' : 'disabled'}>
            <span class="ic">📕</span><span class="grow"><div class="t">错题本</div><div class="s">${s.wrong ? '专攻最近做错的题' : '暂无错题，继续保持'}</div></span><span class="n">${s.wrong} 题</span>
          </button>
        </div>
      </div>`;
    $app.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startSession(id, b.dataset.start));
  }

  function viewQuiz() {
    if (!session) { location.hash = '#/'; return; }
    const deck = deckById[session.deckId];
    if (!session.current) {
      const entry = session.queue[session.pos];
      session.current = { entry, q: buildQuestion(deck, entry.unit) };
      session.answered = false;
    }
    const { q } = session.current;
    const total = session.queue.length;
    const hideRt = settings.furigana === 'after' && !session.answered;
    $app.innerHTML = `
      <div class="topbar">
        <button class="icon-btn" data-quit aria-label="退出">${ICON.close}</button>
        <div class="progress"><i style="width:${(session.pos / total) * 100}%"></i></div>
        <div class="counter">${session.pos + 1}/${total}</div>
      </div>
      <div class="quiz ${hideRt ? 'hide-rt' : ''}">
        <div class="qcard">
          <div class="kind">${esc(q.kind)}${session.current.entry.retry ? ' · 再练一次' : ''}</div>
          ${canSpeak && q.speakText && q.speakBefore ? `<button class="icon-btn speak" data-speak aria-label="朗读">${ICON.sound}</button>` : ''}
          <div class="stem ${q.stemClass}">${q.stemHtml}</div>
          ${q.prompt ? `<div class="prompt">${esc(q.prompt)}</div>` : ''}
        </div>
        <div class="options">
          ${q.options.map((o, i) => `<button class="opt" data-i="${i}"><span class="key">${'ABCD'[i] || i + 1}</span><span class="val ${o.jp ? 'jp' : ''}">${o.html}</span></button>`).join('')}
        </div>
        <div id="fb"></div>
        <div class="spacer"></div>
        <div id="next"></div>
      </div>`;
    $app.querySelectorAll('.opt').forEach(b => b.onclick = () => answer(+b.dataset.i));
    const sp = $app.querySelector('[data-speak]');
    if (sp) sp.onclick = () => speak(q.speakText, sp);
    $app.querySelector('[data-quit]').onclick = () => {
      if (session.pos === 0 && !session.answered || confirm('退出本轮练习？已答的题会保留进度。')) { session = null; history.back(); }
    };
  }

  function answer(i) {
    if (session.answered) return;
    session.answered = true;
    const { q, entry } = session.current;
    const ok = q.options[i].ok;
    const quiz = $app.querySelector('.quiz');
    quiz.classList.add('answered');
    quiz.classList.remove('hide-rt');
    $app.querySelector('.qcard').classList.add('revealed');
    $app.querySelectorAll('.opt').forEach((b, j) => {
      if (q.options[j].ok) b.classList.add('correct');
      else if (j === i) b.classList.add('wrong');
      else b.classList.add('dim');
    });
    // 填空题：把正确答案填进空格
    const blank = $app.querySelector('.qcard .blank');
    const right = q.options.find(o => o.ok);
    if (blank && right) blank.innerHTML = right.html;

    if (!entry.retry) {
      record(entry.unit.key, ok);
      if (ok) session.correct++;
    }
    session.combo = ok ? (session.combo || 0) + 1 : 0;
    session.bestCombo = Math.max(session.bestCombo || 0, session.combo);
    const picked = $app.querySelectorAll('.opt')[i];
    if (ok) { burst(picked); session.combo >= 3 && session.combo % 3 === 0 ? fx.combo() : fx.correct(); $app.querySelector('.qcard').classList.add('glow'); }
    else { fx.wrong(); $app.querySelector('.qcard').classList.add('nope'); }
    if (!ok && !session.seenWrong.has(entry.unit.key)) {
      session.seenWrong.add(entry.unit.key);
      session.wrongs.push(q);
      // 做错的题在本轮稍后再出现一次
      const at = Math.min(session.queue.length, session.pos + 4);
      session.queue.splice(at, 0, { unit: entry.unit, retry: true });
    }

    const showAnswerLine = entry.unit.type === 'vocab' || !ok;
    $app.querySelector('#fb').innerHTML = `
      <div class="feedback">
        <div class="verdict ${ok ? 'ok' : 'ng'}">${ok ? '◎ 正解！' : '✕ 不对哦'}${ok && session.combo >= 3 ? `<span class="combo">连对 ×${session.combo}</span>` : ''}
          ${canSpeak && q.speakText ? `<button class="icon-btn" data-speak2 aria-label="朗读" style="margin-left:auto;width:34px;height:34px">${ICON.sound}</button>` : ''}
        </div>
        ${showAnswerLine ? `<div class="answer-line">${entry.unit.type === 'vocab' ? q.answerHtml : '正确答案：' + q.answerHtml}</div>` : ''}
        ${q.explainHtml ? `<div class="explain">${q.explainHtml}</div>` : ''}
      </div>`;
    const s2 = $app.querySelector('[data-speak2]');
    if (s2) s2.onclick = () => speak(q.speakText, s2);
    if (settings.autoSpeak && q.speakText) speak(q.speakText, s2);
    $app.querySelector('.progress i').style.width = `${((session.pos + 1) / session.queue.length) * 100}%`;
    $app.querySelector('.counter').textContent = `${session.pos + 1}/${session.queue.length}`;
    const last = session.pos + 1 >= session.queue.length;
    $app.querySelector('#next').innerHTML = `<button class="next-btn">${last ? '查看结果' : '下一题'}</button>`;
    $app.querySelector('.next-btn').onclick = next;
  }

  function next() {
    if (!session || !session.answered) return;
    session.pos++;
    session.current = null;
    if (session.pos >= session.queue.length) { location.replace('#/result'); return; }
    viewQuiz();
    window.scrollTo(0, 0);
  }

  function viewResult() {
    if (!session) { location.hash = '#/'; return; }
    const s = session;
    const pct = Math.round(s.correct / s.firstTotal * 100);
    const stamp = pct === 100 ? '満点' : pct >= 80 ? '優' : pct >= 60 ? '良' : '可';
    const label = pct === 100 ? '全部答对，太棒了！' : pct >= 80 ? '很不错，继续保持' : pct >= 60 ? '还可以，错题会自动安排复习' : '别灰心，多练几轮就熟了';
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn" data-home aria-label="返回">${ICON.back}</button><div class="title"></div></div>
      <div class="result">
        <div class="stamp">${stamp}</div>
        <div class="score">${s.correct}<small> / ${s.firstTotal}</small></div>
        <div class="label">${label}</div>
        ${s.wrongs.length ? `<div class="section-h"><h2>本轮错题</h2><small>${s.wrongs.length} 题</small></div>
          <div class="wrong-list">${s.wrongs.map(q => `<div class="item">${q.unit.type === 'vocab' ? q.answerHtml : `${q.stemHtml.replace('<span class="blank">　</span>', '<span class="blank">？</span>')}<br><span class="a">→ ${q.answerHtml}</span>`}</div>`).join('')}</div>` : ''}
        <div class="btn-row">
          <button class="btn" data-home>返回题库</button>
          <button class="btn primary" data-again>再来一轮</button>
        </div>
      </div>`;
    fx.finish();
    const scoreEl = $app.querySelector('.score');
    let n = 0; const tick = () => { scoreEl.firstChild.textContent = n; if (n++ < s.correct) setTimeout(tick, Math.max(20, 500 / (s.correct || 1))); };
    tick();
    if (s.bestCombo >= 3) $app.querySelector('.label').insertAdjacentHTML('beforeend', `<br><small>最高连对 ${s.bestCombo} 题</small>`);
    const back = () => { const id = s.deckId; session = null; location.replace(`#/deck/${encodeURIComponent(id)}`); };
    $app.querySelectorAll('[data-home]').forEach(b => b.onclick = back);
    $app.querySelector('[data-again]').onclick = () => { const { deckId, mode } = s; history.replaceState(null, '', `#/deck/${encodeURIComponent(deckId)}`); startSession(deckId, mode); };
  }

  function seg(name, opts) {
    return `<div class="seg" data-set="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(settings[name]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  }

  function viewSettings() {
    $app.innerHTML = `
      <div class="topbar"><button class="icon-btn" data-go="#/" aria-label="返回">${ICON.back}</button><div class="title">设置</div></div>
      <div class="settings">
        <div class="set-group">
          <div class="set-row"><div class="l">假名注音<small>汉字上方的平假名读音</small></div>${seg('furigana', [['always', '一直显示'], ['after', '答后显示']])}</div>
          <div class="set-row"><div class="l">答题后自动朗读<small>系统没有日语语音时自动用在线发音</small></div>${seg('autoSpeak', [['false', '关'], ['true', '开']])}</div>
          <div class="set-row"><div class="l">音效<small>答对 / 答错的提示音</small></div>${seg('sfx', [['false', '关'], ['true', '开']])}</div>
          <div class="set-row"><div class="l">震动反馈<small>仅部分安卓手机支持</small></div>${seg('haptics', [['false', '关'], ['true', '开']])}</div>
          <div class="set-row"><div class="l">每轮题数</div>${seg('roundSize', [[10, '10'], [20, '20'], [30, '30'], [50, '50']])}</div>
        </div>
        <div class="set-group">
          <button class="set-row" style="width:100%;text-align:left" data-refresh><div class="l">更新题库<small>拉取最新题目（平时打开会自动更新）</small></div></button>
          <button class="set-row" style="width:100%;text-align:left" data-reset><div class="l danger">清空答题进度<small>所有题库的记录都会删除</small></div></button>
        </div>
        <div class="footer-note">刷题本 · 题库位于 GitHub 仓库的 decks/ 目录</div>
      </div>`;
    $app.querySelectorAll('[data-set]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
      const k = g.dataset.set; let v = b.dataset.v;
      if (k === 'roundSize') v = +v; if (['autoSpeak', 'sfx', 'haptics'].includes(k)) v = v === 'true';
      settings[k] = v; saveSettings(); viewSettings();
    }));
    $app.querySelector('[data-refresh]').onclick = () => location.reload();
    $app.querySelector('[data-reset]').onclick = () => {
      if (confirm('确定清空所有答题进度？此操作不可撤销。')) { progress = {}; days = {}; saveProgress(); toast('已清空'); }
    };
  }

  // ---------------------------------------------------------------- router
  function route() {
    const h = location.hash || '#/';
    stopSpeech();
    if (h.startsWith('#/deck/')) viewDeck(decodeURIComponent(h.slice(7)));
    else if (h === '#/quiz') viewQuiz();
    else if (h === '#/result') viewResult();
    else if (h === '#/settings') viewSettings();
    else viewHome();
    if (h !== '#/quiz') window.scrollTo(0, 0);
  }

  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) location.hash = g.dataset.go;
  });
  document.addEventListener('keydown', e => {
    if (location.hash !== '#/quiz' || !session) return;
    const k = e.key.toLowerCase();
    const idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (!session.answered && idx >= 0 && idx < session.current.q.options.length) answer(idx);
    else if (session.answered && (k === 'enter' || k === ' ')) { e.preventDefault(); next(); }
  });
  window.addEventListener('hashchange', route);

  (async () => {
    $app.innerHTML = '<div class="loading">加载题库中…</div>';
    try {
      await loadData();
      route();
    } catch (e) {
      $app.innerHTML = `<div class="loading"><div style="text-align:center">题库加载失败<br><small>${esc(e.message)}</small><br><small>如果是直接双击打开的 index.html，请改用本地服务器或 GitHub Pages 访问</small></div></div>`;
    }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  })();
})();
