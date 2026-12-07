/* 像素猫：数据 + 三种姿势（front 正面坐 / walk 侧身走 / lie 趴着）的程序化绘制 */
(function (root) {
  'use strict';

  // rarity: common 普通（可重复收集） / rare 稀有 / hidden 隐藏
  const LIST = [
    { id: 'nico',   name: 'Nico',   breed: '橘猫',     rarity: 'common', desc: '贪吃又黏人，闻到猫条就会出现。', look: { base: '#f4a04a', p1: '#cf6a22', belly: '#fde6c8', pat: 'tabby' } },
    { id: 'mochi',  name: 'Mochi',  breed: '白猫',     rarity: 'common', desc: '软乎乎的麻糬，喜欢晒太阳。', look: { base: '#fbfaf5', belly: '#ffffff', eye: '#4f8fd6', pat: 'none' } },
    { id: 'kuro',   name: 'Kuro',   breed: '黑猫',     rarity: 'common', desc: '有点高冷，但会偷偷看你学习。', look: { base: '#3a3940', belly: '#4a4950', eye: '#f0c53a', pat: 'none', dark: true } },
    { id: 'tora',   name: 'Tora',   breed: '狸花猫',   rarity: 'common', desc: '野性十足的街头老大。', look: { base: '#a89c88', p1: '#5f574c', belly: '#efe6d6', eye: '#7fa33a', pat: 'tabby' } },
    { id: 'ushi',   name: 'Ushi',   breed: '奶牛猫',   rarity: 'common', desc: '捣蛋鬼，总把东西推下桌。', look: { base: '#fbfaf5', p1: '#2f2e34', belly: '#ffffff', eye: '#7fa33a', pat: 'cow' } },
    { id: 'haiiro', name: 'Haiiro', breed: '蓝猫',     rarity: 'common', desc: '圆脸灰猫，安静又温柔。', look: { base: '#8f99a6', belly: '#a9b2bd', eye: '#e8a838', pat: 'none' } },
    { id: 'kinako', name: 'Kinako', breed: '橘白猫',   rarity: 'common', desc: '像撒了黄豆粉的年糕。', look: { base: '#fffaf0', p1: '#f2a654', belly: '#ffffff', pat: 'bicolor' } },
    { id: 'mike',   name: 'Mike',   breed: '三花猫',   rarity: 'rare',   desc: '传说能带来好运的三花。', look: { base: '#fffaf0', p1: '#f0a24f', p2: '#3b3633', belly: '#ffffff', pat: 'calico' } },
    { id: 'sabi',   name: 'Sabi',   breed: '玳瑁猫',   rarity: 'rare',   desc: '一身神秘花纹，性格倔强。', look: { base: '#4a3a30', p1: '#d98a3a', belly: '#5a4638', eye: '#e8b040', pat: 'tortie', dark: true } },
    { id: 'sora',   name: 'Sora',   breed: '暹罗猫',   rarity: 'rare',   desc: '话很多，蓝眼睛像天空。', look: { base: '#f2e6d2', p1: '#5c4536', belly: '#fbf3e4', eye: '#4b8fe2', pat: 'point' } },
    { id: 'hime',   name: 'Hime',   breed: '布偶猫',   rarity: 'rare',   desc: '优雅的公主，很难讨好。', look: { base: '#fbf5ea', p1: '#b39a82', belly: '#ffffff', eye: '#5fa6f2', pat: 'ragdoll' } },
    { id: 'maneki', name: '招福',   breed: '招财金猫', rarity: 'hidden', desc: '金光闪闪，据说见到就会考试顺利。', look: { base: '#f2c94c', p1: '#d94a3a', belly: '#fff3c4', pat: 'collar' } },
    { id: 'hoshi',  name: 'Hoshi',  breed: '星空猫',   rarity: 'hidden', desc: '只在深夜学习时偶尔出没。', look: { base: '#2d3470', p1: '#fff3a0', belly: '#3b4386', eye: '#9fe0ff', pat: 'stars', dark: true } },
    { id: 'sakura', name: 'Sakura', breed: '樱花猫',   rarity: 'hidden', desc: '春天的味道，摸起来软软的。', look: { base: '#f7c6d4', p1: '#e98aa8', belly: '#fff2f6', eye: '#8a4a6a', pat: 'petals' } },
  ];
  const RARITY = { common: { name: '普通', mult: 1 }, rare: { name: '稀有', mult: 0.7 }, hidden: { name: '隐藏', mult: 0.5 } };

  // ---------------------------------------------------------------- 姿势模板
  function grid(w, h) { return Array.from({ length: h }, () => Array(w).fill(null)); }
  function painter(g) {
    const h = g.length, w = g[0].length;
    const set = (x, y, p) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = p; };
    return {
      set,
      ell(cx, cy, rx, ry, p) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) g[y][x] = p; } },
      rect(x0, y0, x1, y1, p) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, p); },
      pts(l, p) { l.forEach(([x, y]) => set(x, y, p)); },
    };
  }

  const VIEWS = {
    front: {
      w: 18, h: 19, face: [8, 7], eyes: [[6, 6], [10, 6]], nose: [[8, 7]], blush: [[5, 7], [11, 7]], inner: [[4, 2], [12, 2]],
      build(a) {
        a.ell(8.5, 13, 5.6, 4.6, 'body'); a.ell(8.5, 6.4, 4.4, 3.5, 'head');
        a.pts([[4, 1], [4, 2], [5, 2], [12, 1], [12, 2], [11, 2]], 'ear');
        a.ell(8.5, 13.6, 2.6, 3, 'belly');
        a.pts([[14, 16], [15, 16], [15, 15], [15, 14], [15, 13], [14, 12]], 'tail');
        a.pts([[5, 17], [6, 17], [10, 17], [11, 17]], 'leg');
      },
    },
    walk: {
      w: 22, h: 16, face: [19, 7], eyes: [[18, 6]], nose: [[19, 7]], blush: [[17, 7]], inner: [[15, 2], [18, 2]],
      build(a, frame) {
        a.ell(10, 9.5, 6.5, 3, 'body'); a.ell(17, 6, 3.4, 3, 'head');
        a.pts([[15, 1], [15, 2], [14, 2], [18, 1], [18, 2], [19, 2]], 'ear');
        a.ell(10, 11.2, 4, 1.1, 'belly');
        const legs = frame ? [[4, 12, 14], [8, 12, 13], [11, 12, 13], [15, 12, 14]] : [[5, 12, 14], [7, 12, 14], [12, 12, 14], [14, 12, 14]];
        legs.forEach(([x, y0, y1]) => a.rect(x, y0, x, y1, 'leg'));
        a.pts(frame ? [[3, 9], [2, 8], [2, 7], [2, 6], [1, 5], [1, 4]] : [[3, 9], [2, 8], [2, 7], [1, 6], [1, 5], [2, 4]], 'tail');
      },
    },
    lie: {
      w: 22, h: 15, face: [6.5, 7.5], eyes: [[5, 6], [8, 6]], nose: [[6, 7], [7, 7]], blush: [[4, 7], [9, 7]], inner: [[4, 3], [9, 3]],
      build(a) {
        a.ell(11.5, 8.8, 8.5, 4.2, 'body'); a.ell(7, 6.5, 3.8, 3.3, 'head');
        a.pts([[4, 2], [4, 3], [5, 3], [9, 2], [9, 3], [8, 3]], 'ear');
        a.rect(13, 13, 18, 13, 'tail');
        a.pts([[5, 12], [6, 12], [8, 12], [9, 12]], 'leg');
      },
    },
  };

  const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0);

  function boxes(g) {
    const b = {};
    g.forEach((row, y) => row.forEach((p, x) => {
      if (!p || p === 'o') return;
      const r = b[p] || (b[p] = { x0: x, x1: x, y0: y, y1: y });
      r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.y0 = Math.min(r.y0, y); r.y1 = Math.max(r.y1, y);
    }));
    for (const k in b) { b[k].cx = (b[k].x0 + b[k].x1) / 2; b[k].cy = (b[k].y0 + b[k].y1) / 2; b[k].w = b[k].x1 - b[k].x0 + 1; b[k].h = b[k].y1 - b[k].y0 + 1; }
    return b;
  }

  // 花纹：返回颜色或 null（用底色）
  function pattern(L, p, x, y, B, view, V) {
    const head = B.head, body = B.body;
    const near = (box, fx, fy, r) => box && Math.hypot(x - (box.x0 + fx * (box.w - 1)), y - (box.y0 + fy * (box.h - 1))) <= r;
    switch (L.pat) {
      case 'tabby': {
        // 额头三道竖纹 + 身体横向条纹 + 尾巴环纹
        if (p === 'head') {
          const fx = view === 'front' ? 8 : view === 'walk' ? 17 : 7;
          return (y <= head.y0 + 1 && (x === fx - 2 || x === fx || x === fx + 2)) ? L.p1 : null;
        }
        if (p === 'body') {
          if (view === 'front') return (y - body.y0) % 3 === 1 && Math.abs(x - body.cx) >= 3.5 ? L.p1 : null;
          return (x - body.x0) % 3 === 1 && y <= body.cy ? L.p1 : null;
        }
        if (p === 'tail') return (x + y) % 2 === 0 ? L.p1 : null;
        return null;
      }
      case 'bicolor':
        if (p === 'ear' || p === 'tail') return L.p1;
        if (p === 'head') return (y <= head.y0 + 1 || (x < head.cx - 0.5 && y < head.cy + 1)) ? L.p1 : null;
        if (p === 'body') return view === 'front' ? (Math.abs(x - body.cx) >= 3.5 && y < body.cy + 1 ? L.p1 : null) : (y <= body.y0 + 1 ? L.p1 : null);
        return null;
      case 'cow':
        if (p === 'tail' || (p === 'ear' && x < head.cx)) return L.p1;
        if (p === 'head') return x < head.cx && y < head.cy ? L.p1 : null;
        if (p === 'body') return near(body, 0.72, 0.3, 2.3) || near(body, 0.2, 0.75, 1.6) ? L.p1 : null;
        return null;
      case 'calico':
        if (p === 'tail') return L.p1;
        if (p === 'ear') return x < head.cx ? L.p1 : L.p2;
        if (p === 'head') return (x < head.cx && y < head.cy) ? L.p1 : (x > head.cx + 1 && y < head.cy - 0.5) ? L.p2 : null;
        if (p === 'body') return near(body, 0.75, 0.3, 2.6) ? L.p1 : near(body, 0.22, 0.7, 2) ? L.p2 : null;
        return null;
      case 'tortie':
        if (p === 'leg') return null;
        return hash(x >> 1, (y + (x >> 2)) >> 1) % 3 === 0 ? L.p1 : null;
      case 'point':
      case 'ragdoll':
        if (p === 'ear' || p === 'tail') return L.p1;
        if (p === 'leg') return L.pat === 'ragdoll' ? '#ffffff' : L.p1;
        if (p === 'head' && Math.hypot(x - V.face[0], y - V.face[1]) < (L.pat === 'ragdoll' ? 1.8 : 2.4)) return L.p1;
        return null;
      case 'collar':
        if (view === 'front' && p === 'body' && y === body.y0 + 1) return x === 8 ? '#ffe066' : L.p1;
        if (view !== 'front' && p === 'head' && x === Math.round(view === 'walk' ? head.x0 : head.x1)) return L.p1;
        if (p === 'tail' && (x + y) % 3 === 0) return '#fff3c4';
        return null;
      case 'stars':
        if (p !== 'leg' && hash(x, y) % 11 === 0) return L.p1;
        return null;
      case 'petals':
        if (p !== 'leg' && p !== 'belly' && hash(x * 2, y) % 7 === 0) return L.p1;
        return null;
    }
    return null;
  }

  const cache = new Map();
  // opts: { mood: normal|happy|eat|sleep|sad, frame: 0|1, shadow: bool, silhouette: bool }
  function cells(id, view = 'front', opts = {}) {
    const key = [id, view, opts.mood || '', opts.frame || 0, opts.silhouette ? 1 : 0].join('|');
    if (cache.has(key)) return cache.get(key);
    const cat = byId[id] || LIST[0], L = cat.look, V = VIEWS[view];
    const g = grid(V.w, V.h), a = painter(g);
    V.build(a, opts.frame || 0);
    const B = boxes(g);
    // 描边
    const outline = [];
    for (let y = 0; y < V.h; y++) for (let x = 0; x < V.w; x++) {
      if (g[y][x]) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const v = g[y + dy] && g[y + dy][x + dx]; return v && v !== 'o'; })) outline.push([x, y]);
    }
    const ink = L.dark ? '#121216' : '#3a2c24';
    const out = g.map((row, y) => row.map((p, x) => {
      if (!p) return null;
      if (opts.silhouette) return '#00000022';
      if (p === 'belly') return pattern(L, p, x, y, B, view, V) || L.belly;
      return pattern(L, p, x, y, B, view, V) || L.base;
    }));
    outline.forEach(([x, y]) => { out[y][x] = opts.silhouette ? '#00000033' : ink; });
    if (!opts.silhouette) {
      const put = (x, y, c) => { if (y >= 0 && y < V.h && x >= 0 && x < V.w) out[y][x] = c; };
      const mood = opts.mood || 'normal';
      const eyeC = L.eye || '#241a14', lid = L.dark ? '#f4efe6' : '#3a2c24';
      V.inner.forEach(([x, y]) => put(x, y, L.dark ? '#7a5563' : (L.pat === 'point' || L.pat === 'ragdoll') ? L.p1 : '#f3a0ad'));
      V.blush.forEach(([x, y]) => put(x, y, '#f3a0ad'));
      V.nose.forEach(([x, y]) => put(x, y, '#e8869a'));
      V.eyes.forEach(([x, y]) => {
        if (mood === 'happy') {
          // 两只眼睛离得近（趴着的姿势）时，右边的笑眼往外挪 1 格，免得连在一起（左边再挪会碰到脸的轮廓）
          const close = V.eyes.length === 2 && Math.abs(V.eyes[1][0] - V.eyes[0][0]) < 5;
          const cx = close && x > V.face[0] ? x + 1 : x;
          put(x, y, pattern(L, 'head', x, y, B, view, V) || L.base);
          put(cx - 1, y, lid); put(cx, y - 1, lid); put(cx + 1, y, lid);
        }
        else if (mood === 'sleep' || mood === 'eat') { put(x, y, lid); if (view !== 'walk') { put(x - 1, y, lid); } }
        else if (mood === 'sad') { put(x, y, eyeC); put(x, y + 1, '#8cc4f5'); }
        else put(x, y, eyeC);
      });
      if (mood === 'eat') V.nose.forEach(([x, y]) => put(x, y + 1, '#c75a6c'));
    }
    const res = { w: V.w, h: V.h, px: out };
    cache.set(key, res);
    return res;
  }

  // 输出 SVG（同色横向合并成一个 rect，减少节点）
  function svg(id, view = 'front', opts = {}) {
    const { w, h, px } = cells(id, view, opts);
    let r = '';
    px.forEach((row, y) => {
      let x = 0;
      while (x < w) {
        const c = row[x];
        if (!c) { x++; continue; }
        let x2 = x; while (x2 + 1 < w && row[x2 + 1] === c) x2++;
        r += `<rect x="${x}" y="${y}" width="${x2 - x + 1}" height="1.02" fill="${c}"/>`;
        x = x2 + 1;
      }
    });
    const cls = opts.cls ? ` class="${opts.cls}"` : '';
    return `<svg${cls} viewBox="0 0 ${w} ${h}" width="${w * (opts.scale || 1)}" height="${h * (opts.scale || 1)}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
  }

  const byId = Object.fromEntries(LIST.map(c => [c.id, c]));
  root.PixelCats = { LIST, RARITY, VIEWS, byId, cells, svg };
})(typeof window !== 'undefined' ? window : globalThis);
