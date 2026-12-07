/* 像素小屋：房子外壳 + 可摆放的家具 + 道具 / 礼物小图标
 * 房间坐标：宽 96、高 72 像素；墙 0–43，踢脚线 43–47，地板 48–71。
 */
(function (root) {
  'use strict';
  const W = 96, H = 72, FLOOR_Y = 48;

  function sprite(rows, pal, scale = 1) {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length;
    let r = '';
    rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const c = pal[row[x]];
        if (!c) { x++; continue; }
        let x2 = x; while (x2 + 1 < row.length && row[x2 + 1] === row[x]) x2++;
        r += `<rect x="${x}" y="${y}" width="${x2 - x + 1}" height="1.02" fill="${c}"/>`;
        x = x2 + 1;
      }
    });
    return `<svg viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
  }

  const INK = '#3a2c24';
  const ICONS = {
    stick: [['......oo', '.....owo', '....orro', '...orro.', '..orro..', '.orro...', 'owro....', 'oo......'], { o: INK, r: '#f08aa0', w: '#ffffff' }],
    snack: [['........', '.oooo..o', 'oyyyyoyo', 'oyeyyyyo', 'oyyyyoyo', '.oooo..o', '........'], { o: INK, y: '#e9b86a', e: INK }],
    dry: [['..oooo..', '.oppppo.', 'oppwpppo', 'opppppqo', 'oppppqqo', '.opqqqo.', '..oooo..'], { o: INK, p: '#f2a07b', q: '#d9785a', w: '#ffe1d2' }],
    heart: [['.oo.oo.', 'orrorro', 'orwrrro', 'orrrrro', '.orrro.', '..oro..', '...o...'], { o: INK, r: '#ef5b6e', w: '#ffc2cb' }],
    heartEmpty: [['.oo.oo.', 'o..o..o', 'o.....o', 'o.....o', '.o...o.', '..o.o..', '...o...'], { o: '#b9a690' }],
    gift: [['...o.o...', '..oyoyo..', 'ooooyoooo', 'orrryrrro', 'ooooyoooo', '.orryrro.', '.orryrro.', '.orryrro.', '.ooooooo.'], { o: INK, r: '#e2574c', y: '#f6c945' }],
    star: [['...o...', '..oyo..', 'ooyyyoo', 'oyyyyyo', '.oyyyo.', 'oyo.oyo', 'oo...oo'], { o: INK, y: '#f6c945' }],
    coin: [['..oooo..', '.oyyyyo.', 'oyywyyyo', 'oyyyyyyo', 'oyyyyyyo', '.oyyyyo.', '..oooo..'], { o: INK, y: '#f6c945', w: '#fff3b0' }],
    hammer: [['.oooo...', 'oggggo..', 'oggggo..', '.oowoo..', '...ow...', '...ow...', '...ow...', '...oo...'], { o: INK, g: '#9aa3ad', w: '#c9955a' }],
    house: [['...oo...', '..orro..', '.orrrro.', 'orrrrrro', '.owwwwo.', '.owwbwo.', '.owwbwo.', '.oooooo.'], { o: INK, r: '#e2574c', w: '#f6e7c8', b: '#a8714a' }],
    paw: [['.o.o.', 'o.o.o', '.....', '.ooo.', 'ooooo', '.ooo.'], { o: 'currentColor' }],
    // ---- 满亲密度后猫咪送的特别礼物（每只猫一种）----
    g_fish: [['........', '.oooo..o', 'osssso.o', 'osesssoo', 'osssso.o', '.oooo..o', '........'], { o: INK, s: '#9fb8c4', e: INK }],
    g_feather: [['......oo', '.....owo', '....owwo', '...owwo.', '..owwo..', '.owwo...', '.oo.....', 'o.......'], { o: INK, w: '#fffaf0' }],
    g_bell: [['...oo...', '..oyyo..', '.oyyyyo.', '.oywyyo.', 'oyyyyyyo', 'oooooooo', '...oo...'], { o: INK, y: '#f6c945', w: '#fff3b0' }],
    g_leaf: [['.....oo.', '...oogo.', '..oggwo.', '.oggwgo.', '.ogwggo.', '.owggo..', 'o.oo....'], { o: INK, g: '#5fa84a', w: '#a7d88f' }],
    g_milk: [['..ooo...', '..obo...', '.owwwo..', 'owwwwwo.', 'obbbbbo.', 'owwwwwo.', 'owwwwwo.', '.ooooo..'], { o: INK, w: '#fffaf0', b: '#7fb0ea' }],
    g_button: [['..oooo..', '.obbbbo.', 'obobbobo', 'obbbbbbo', 'obobbobo', '.obbbbo.', '..oooo..'], { o: INK, b: '#7fb0ea' }],
    g_onigiri: [['...oo...', '..owwo..', '.owwwwo.', 'owwwwwwo', 'owgggwwo', 'oogggooo', '.oooooo.'], { o: INK, w: '#fffaf0', g: '#3f5a3a' }],
    g_omamori: [['..oyo...', '..ooo...', '.orrro..', '.orwro..', '.orwro..', '.orrro..', '.orrro..', '..ooo...'], { o: INK, r: '#e2574c', w: '#f6c945', y: '#f6c945' }],
    g_shell: [['...oo...', '..oppo..', '.opqpqo.', 'opqpqpqo', 'opqpqpqo', '.oooooo.', '..oooo..'], { o: INK, p: '#f6c9b8', q: '#e89a86' }],
    g_ribbon: [['oo....oo', 'obo..obo', 'obbooobo', 'obbbbbbo', 'obboobbo', 'oo.obo..', '...obbo.', '....oo..'], { o: INK, b: '#5b8fd9' }],
    g_crown: [['o..o..o.', 'oyoyoyo.', 'oyyyyyo.', 'oyryryo.', 'oyyyyyo.', 'ooooooo.'], { o: INK, y: '#f6c945', r: '#e2574c' }],
    g_koban: [['..oooo..', '.oyyyyo.', 'oyoooyyo', 'oyyyyyyo', 'oyoooyyo', 'oyyyyyyo', '.oyyyyo.', '..oooo..'], { o: INK, y: '#e0a92a' }],
    g_starshard: [['...o....', '..oyo...', '.oywyo..', 'oywyyyo.', '.oyyyo..', '..oyo...', '...o....'], { o: '#3b4170', y: '#ffe38a', w: '#ffffff' }],
    g_petal: [['..o..o..', '.opo.opo', '.oppoppo', '..opwpo.', '.oppppo.', '..opppo.', '...ooo..'], { o: INK, p: '#f4a7bd', w: '#ffe1ea' }],
  };
  const icon = (name, scale = 2) => ICONS[name] ? sprite(ICONS[name][0], ICONS[name][1], scale) : '';

  // ---------------------------------------------------------------- 绘制工具
  function canvas() {
    const R = [];
    const r = (x, y, w, h, c, op) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${op ? ` opacity="${op}"` : ''}/>`);
    return { R, r };
  }
  const svgOf = (w, h, R, cls = '') => `<svg ${cls ? `class="${cls}" ` : ''}viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${R.join('')}</svg>`;

  // ---------------------------------------------------------------- 小屋（外壳）
  function shellBase(r, wall, stripe, base, floor, plank) {
    r(0, 0, W, 44, wall);
    if (stripe) for (let x = 3; x < W; x += 8) r(x, 0, 2, 44, stripe);
    r(0, 43, W, 1, base[0]); r(0, 44, W, 3, base[1]); r(0, 47, W, 1, base[2]);
    r(0, FLOOR_Y, W, H - FLOOR_Y, floor);
    for (let y = FLOOR_Y; y < H; y += 5) { r(0, y + 4, W, 1, plank); for (let x = ((y / 5) % 2) * 12; x < W; x += 24) r(x, y, 1, 4, plank); }
  }
  const WOOD_BASE = ['#c99b6d', '#a8714a', '#8a5a3c'];
  const HOUSES = {
    studio: { name: '小单间', price: 0, desc: '一开始住的小房间', swatch: ['#f3dfc1', '#c98e5a'],
      draw: r => shellBase(r, '#f3dfc1', '#ecd3b0', WOOD_BASE, '#c98e5a', '#b27848') },
    sakura: { name: '樱花小屋', price: 300, desc: '粉色碎花壁纸', swatch: ['#f8dde4', '#d9a77a'],
      draw: r => {
        shellBase(r, '#f8dde4', null, ['#e9b9c6', '#d69aab', '#b87a8c'], '#d9a77a', '#c48f62');
        for (let y = 4; y < 42; y += 9) for (let x = (y % 18 ? 7 : 2); x < W; x += 10) { r(x, y, 1, 1, '#ef9fb5'); r(x - 1, y + 1, 3, 1, '#f4b8c8'); r(x, y + 2, 1, 1, '#ef9fb5'); r(x, y + 1, 1, 1, '#fff3c4'); }
      } },
    washitsu: { name: '和室', price: 400, desc: '纸拉门和榻榻米', swatch: ['#efe6cf', '#cfc58a'],
      draw: r => {
        r(0, 0, W, 44, '#efe6cf');
        for (let x = 0; x < W; x += 6) r(x, 0, 1, 34, '#ddd0b0');
        for (let y = 0; y < 34; y += 8) r(0, y, W, 1, '#ddd0b0');
        r(0, 34, W, 2, '#a8714a'); r(0, 36, W, 8, '#e3d5b4');
        [0, 31, 63, 94].forEach(x => r(x, 0, 2, 44, '#8a5a3c'));
        r(0, 43, W, 1, '#8a5a3c'); r(0, 44, W, 3, '#6e4630'); r(0, 47, W, 1, '#4a3528');
        r(0, FLOOR_Y, W, H - FLOOR_Y, '#cfc58a');
        for (let y = FLOOR_Y + 1; y < H; y += 2) r(0, y, W, 1, '#c4ba7e');
        r(0, FLOOR_Y, W, 1, '#4f6b3a'); r(0, 60, W, 1, '#4f6b3a'); [32, 64].forEach(x => r(x, FLOOR_Y, 1, 12, '#4f6b3a')); r(48, 60, 1, 12, '#4f6b3a');
      } },
    cabin: { name: '森林木屋', price: 500, desc: '原木墙，很暖和', swatch: ['#b67a4c', '#8a5a3c'],
      draw: r => {
        for (let y = 0; y < 44; y += 6) { r(0, y, W, 6, '#b67a4c'); r(0, y + 5, W, 1, '#8a5a3c'); r(0, y, W, 1, '#c98e5a'); for (let x = (y * 7) % 23; x < W; x += 23) r(x, y + 2, 2, 2, '#9a6540'); }
        r(0, 43, W, 1, '#6e4630'); r(0, 44, W, 3, '#5a3a24'); r(0, 47, W, 1, '#3f2a1c');
        r(0, FLOOR_Y, W, H - FLOOR_Y, '#8a5a3c');
        for (let y = FLOOR_Y; y < H; y += 5) { r(0, y + 4, W, 1, '#744a30'); for (let x = ((y / 5) % 2) * 12; x < W; x += 24) r(x, y, 1, 4, '#744a30'); }
      } },
    seaside: { name: '海边小屋', price: 600, desc: '薄荷墙和白木地板', swatch: ['#dcefe2', '#e8d4a8'],
      draw: r => {
        shellBase(r, '#dcefe2', null, ['#9fcfd9', '#7fb6c6', '#5f96a6'], '#e8d4a8', '#d4bc8c');
        r(0, 28, W, 15, '#bfe0e8'); for (let x = 2; x < W; x += 5) r(x, 28, 1, 15, '#a6cfdc');
        for (let x = 0; x < W; x++) r(x, 26 + (x % 6 < 3 ? 0 : 1), 1, 1, '#5f96a6');
      } },
    starry: { name: '星空阁楼', price: 800, desc: '斜屋顶，墙上有星星', swatch: ['#3b4170', '#6e4a3a'],
      draw: r => {
        shellBase(r, '#3b4170', null, ['#4a3528', '#3a2a20', '#2a1e16'], '#6e4a3a', '#5a3a2c');
        [[6, 6], [17, 15], [29, 4], [44, 20], [52, 9], [63, 26], [75, 12], [86, 22], [12, 30], [38, 34], [70, 35], [90, 6], [24, 24], [57, 38]]
          .forEach(([x, y], i) => { r(x, y, 1, 1, '#fff3b0'); if (i % 3 === 0) { r(x - 1, y, 3, 1, '#fff3b0', 0.6); r(x, y - 1, 1, 3, '#fff3b0', 0.6); } });
        for (let i = 0; i < 16; i++) { r(0, i, 16 - i, 1, '#6e4630'); r(W - 16 + i, i, 16 - i, 1, '#6e4630'); }
        for (let i = 0; i < 16; i++) { r(16 - i, i, 1, 1, '#4a3528'); r(W - 17 + i, i, 1, 1, '#4a3528'); }
      } },
  };
  function shell(houseId, night) {
    const { R, r } = canvas();
    (HOUSES[houseId] || HOUSES.studio).draw(r, night);
    return svgOf(W, H, R, 'room-bg');
  }

  // ---------------------------------------------------------------- 家具
  // layer：wall 挂在墙上；floor 放在地上；rug 铺在地上（最底层）
  // spot：猫咪可以趴的位置（相对家具左上角，y 是猫的底边）
  const RUG = c => r => { r(0, 0, 42, 9, c[0]); r(2, 1, 38, 7, c[1]); for (let x = 4; x < 38; x += 4) r(x, 4, 2, 1, c[2]); };
  const FURN = {
    // ---- 墙上 ----
    window: { name: '窗户', price: 60, layer: 'wall', w: 36, h: 29, spot: { x: 18, y: 25 }, desc: '白天看云，晚上看月亮',
      draw: (r, night) => {
        r(0, 0, 36, 2, '#6e4630'); r(4, 2, 28, 24, '#8a5a3c'); r(6, 4, 24, 20, night ? '#2c335e' : '#9fd3f0');
        if (night) { r(22, 7, 4, 4, '#fff3b0'); r(21, 8, 1, 2, '#fff3b0'); [[10, 7], [15, 16], [26, 19], [9, 20], [18, 9]].forEach(([x, y]) => r(x, y, 1, 1, '#fff')); }
        else { r(9, 9, 8, 3, '#fff'); r(11, 8, 4, 1, '#fff'); r(20, 16, 7, 2, '#fff'); r(22, 15, 3, 1, '#fff'); }
        r(17, 4, 2, 20, '#8a5a3c'); r(6, 13, 24, 2, '#8a5a3c');
        r(1, 1, 6, 24, '#e8857a'); r(29, 1, 6, 24, '#e8857a'); r(3, 1, 1, 24, '#d46e64'); r(32, 1, 1, 24, '#d46e64');
        r(2, 25, 32, 3, '#a8714a'); r(2, 28, 32, 1, '#8a5a3c');
      } },
    frame: { name: '小鱼挂画', price: 30, layer: 'wall', w: 15, h: 13, desc: '一条橘色的小鱼',
      draw: r => { r(0, 0, 15, 13, '#8a5a3c'); r(1, 1, 13, 11, '#bfe3f2'); r(1, 8, 13, 4, '#7fb6d9'); r(4, 4, 5, 3, '#f08a5d'); r(9, 5, 2, 1, '#f08a5d'); r(5, 5, 1, 1, INK); } },
    poster: { name: '猫咪海报', price: 30, layer: 'wall', w: 12, h: 15, desc: '黑猫剪影',
      draw: r => { r(0, 0, 12, 15, '#6e4630'); r(1, 1, 10, 13, '#ffe7b8'); r(3, 4, 6, 5, INK); r(3, 3, 1, 1, INK); r(8, 3, 1, 1, INK); r(4, 9, 4, 3, INK); r(4, 6, 1, 1, '#ffd166'); r(7, 6, 1, 1, '#ffd166'); r(2, 12, 8, 1, '#e2574c'); } },
    calendar: { name: '日历', price: 25, layer: 'wall', w: 10, h: 12, desc: '每天都要打卡',
      draw: r => { r(0, 1, 10, 11, '#fffaf0'); r(0, 1, 10, 3, '#e2574c'); r(2, 0, 1, 2, INK); r(7, 0, 1, 2, INK); for (let y = 5; y < 11; y += 2) for (let x = 1; x < 9; x += 2) r(x, y, 1, 1, '#b9a690'); r(5, 7, 1, 1, '#e2574c'); } },
    clock: { name: '挂钟', price: 60, layer: 'wall', w: 9, h: 9, desc: '指针跟着现实时间走',
      draw: r => {
        r(0, 0, 9, 9, '#8a5a3c'); r(1, 1, 7, 7, '#fffaf0');
        const now = new Date(), hA = ((now.getHours() % 12) + now.getMinutes() / 60) / 12 * Math.PI * 2, mA = now.getMinutes() / 60 * Math.PI * 2;
        for (let k = 1; k <= 3; k++) r(4 + Math.round(Math.sin(mA) * k), 4 - Math.round(Math.cos(mA) * k), 1, 1, '#6e5a4b');
        for (let k = 1; k <= 2; k++) r(4 + Math.round(Math.sin(hA) * k), 4 - Math.round(Math.cos(hA) * k), 1, 1, INK);
        r(4, 4, 1, 1, '#e2574c');
      } },
    shelf: { name: '墙上书架', price: 50, layer: 'wall', w: 24, h: 12, spot: { x: 12, y: 9 }, desc: '书和小盆栽，猫也能趴',
      draw: r => {
        r(0, 9, 24, 2, '#a8714a'); r(0, 11, 24, 1, '#8a5a3c');
        r(2, 3, 3, 6, '#5b8fd9'); r(5, 4, 3, 5, '#e2574c'); r(8, 2, 2, 7, '#6aa84f');
        r(17, 5, 5, 4, '#c9673f'); r(18, 1, 1, 4, '#5fa84a'); r(20, 0, 1, 5, '#5fa84a'); r(19, 2, 1, 3, '#7ec267'); r(16, 2, 2, 1, '#5fa84a');
      } },
    hangplant: { name: '吊篮绿植', price: 50, layer: 'wall', w: 10, h: 18, desc: '从天花板垂下来',
      draw: r => { r(5, 0, 1, 6, '#8a5a3c'); r(2, 6, 7, 4, '#c9673f'); r(2, 6, 7, 1, '#a8532f'); r(1, 10, 2, 5, '#5fa84a'); r(4, 10, 1, 8, '#5fa84a'); r(6, 10, 2, 4, '#7ec267'); r(8, 10, 1, 6, '#5fa84a'); r(0, 13, 1, 3, '#7ec267'); } },
    lights: { name: '星星灯串', price: 80, layer: 'wall', w: 48, h: 5, desc: '晚上会亮',
      draw: (r, night) => {
        const cs = ['#ffd166', '#ef7f98', '#7fd1ae', '#7fb0ea'];
        for (let x = 0; x < 48; x++) r(x, x % 12 < 6 ? 0 : 1, 1, 1, '#6e4630');
        for (let x = 3, i = 0; x < 48; x += 6, i++) { const y = 1 + (x % 12 < 6 ? 0 : 1); if (night) r(x - 1, y - 1, 3, 4, cs[i % 4], 0.4); r(x, y, 1, 2, cs[i % 4]); }
      } },
    // ---- 地上 ----
    bed: { name: '猫窝', price: 40, layer: 'floor', w: 30, h: 10, spot: { x: 15, y: 7 }, desc: '软软的，猫最爱睡',
      draw: r => { r(1, 0, 28, 9, '#5b7fa6'); r(0, 2, 30, 6, '#5b7fa6'); r(3, 1, 24, 6, '#f6e7c8'); r(3, 6, 24, 1, '#e8d4ae'); r(1, 8, 28, 2, '#46668a'); } },
    tree: { name: '猫爬架', price: 120, layer: 'floor', w: 22, h: 34, spot: { x: 11, y: 0 }, desc: '猫可以趴在最上面',
      draw: r => {
        r(8, 2, 3, 28, '#c9a27a'); for (let y = 4; y < 30; y += 3) r(8, y, 3, 1, '#b08a62');
        r(0, 0, 22, 3, '#a46e8a'); r(0, 3, 22, 1, '#87566f'); r(14, 14, 6, 2, '#a46e8a'); r(14, 16, 6, 1, '#87566f');
        r(2, 30, 20, 3, '#a46e8a'); r(2, 33, 20, 1, '#87566f');
      } },
    bowl: { name: '食盆', price: 15, layer: 'floor', w: 7, h: 5, desc: '装满了猫粮',
      draw: r => { r(1, 0, 5, 1, '#c9a27a'); r(0, 1, 7, 3, '#e2574c'); r(0, 4, 7, 1, '#b8463d'); } },
    box: { name: '纸箱', price: 30, layer: 'floor', w: 19, h: 11, spot: { x: 9, y: 4 }, desc: '没有猫能拒绝纸箱',
      draw: r => { r(0, 0, 4, 2, '#d9a86a'); r(15, 0, 4, 2, '#d9a86a'); r(2, 2, 15, 8, '#c9955a'); r(2, 2, 15, 1, '#a8713f'); r(8, 3, 3, 7, '#e8d0a0'); r(2, 10, 15, 1, '#8a5a3c'); } },
    yarn: { name: '毛线球', price: 20, layer: 'floor', w: 10, h: 5, desc: '滚来滚去',
      draw: r => { const p = '#ef7f98', q = '#d9607d'; r(1, 0, 3, 1, p); r(0, 1, 5, 3, p); r(1, 4, 3, 1, p); r(1, 2, 3, 1, q); r(2, 1, 1, 3, q); r(5, 3, 5, 1, p); } },
    scratcher: { name: '猫抓板', price: 35, layer: 'floor', w: 18, h: 5, spot: { x: 9, y: 2 }, desc: '瓦楞纸做的',
      draw: r => { r(0, 0, 18, 1, '#d9a86a'); r(0, 1, 18, 3, '#c9955a'); for (let x = 1; x < 18; x += 2) r(x, 1, 1, 3, '#a8713f'); r(0, 4, 18, 1, '#8a5a3c'); } },
    cushion: { name: '坐垫', price: 30, layer: 'floor', w: 14, h: 5, spot: { x: 7, y: 3 }, desc: '黄色的方坐垫',
      draw: r => { r(1, 0, 12, 4, '#f6c945'); r(0, 1, 14, 2, '#f6c945'); r(1, 4, 12, 1, '#d4a62a'); r(6, 1, 2, 1, '#e0a92a'); } },
    rug_pink: { name: '粉色地毯', price: 60, layer: 'rug', w: 42, h: 9, spot: { x: 21, y: 6 }, desc: '暖暖的', draw: RUG(['#d98e88', '#f0b3ac', '#e79c95']) },
    rug_green: { name: '草绿地毯', price: 60, layer: 'rug', w: 42, h: 9, spot: { x: 21, y: 6 }, desc: '像一小块草地', draw: RUG(['#6f9e6a', '#a3cc9a', '#8fbd86']) },
    rug_blue: { name: '海蓝地毯', price: 60, layer: 'rug', w: 42, h: 9, spot: { x: 21, y: 6 }, desc: '清清爽爽', draw: RUG(['#5b7fa6', '#a6c0e2', '#8fabd3']) },
    sofa: { name: '小沙发', price: 150, layer: 'floor', w: 32, h: 17, spot: { x: 16, y: 9 }, desc: '一起窝在沙发上',
      draw: r => {
        r(3, 0, 26, 8, '#d9785a'); r(3, 0, 26, 1, '#e89474'); r(15, 1, 1, 7, '#c2654a');
        r(0, 5, 5, 9, '#c2654a'); r(27, 5, 5, 9, '#c2654a'); r(0, 5, 5, 1, '#d9785a'); r(27, 5, 5, 1, '#d9785a');
        r(5, 8, 22, 5, '#e89474'); r(5, 12, 22, 1, '#c2654a'); r(1, 13, 30, 2, '#a8533a'); r(2, 15, 2, 2, '#6e4630'); r(28, 15, 2, 2, '#6e4630');
      } },
    table: { name: '矮桌', price: 70, layer: 'floor', w: 24, h: 12, spot: { x: 12, y: 2 }, desc: '放杯热茶',
      draw: r => { r(3, 0, 3, 2, '#fffaf0'); r(6, 0, 1, 1, '#fffaf0'); r(0, 2, 24, 3, '#c9955a'); r(0, 5, 24, 1, '#a8713f'); r(2, 6, 2, 6, '#8a5a3c'); r(20, 6, 2, 6, '#8a5a3c'); } },
    kotatsu: { name: '被炉', price: 200, layer: 'floor', w: 30, h: 16, spot: { x: 10, y: 4 }, desc: '冬天猫会钻进去',
      draw: r => {
        r(17, 0, 3, 2, '#f08a3d'); r(18, 0, 1, 1, '#5fa84a');
        r(2, 2, 26, 2, '#a8714a'); r(2, 4, 26, 1, '#8a5a3c'); r(0, 5, 30, 9, '#e2574c');
        for (let x = 3; x < 28; x += 6) { r(x, 8, 2, 2, '#f6c945'); r(x + 3, 11, 2, 1, '#f0b3ac'); }
        r(0, 14, 30, 2, '#b8463d');
      } },
    lamp: { name: '落地灯', price: 90, layer: 'floor', w: 12, h: 31, desc: '晚上会发光',
      draw: (r, night) => {
        if (night) r(0, 6, 12, 12, '#ffe38a', 0.35);
        r(1, 0, 10, 6, night ? '#ffe38a' : '#f6e7c8'); r(0, 5, 12, 1, night ? '#f6c945' : '#e8d4ae');
        r(5, 6, 2, 22, '#6e4630'); r(2, 28, 8, 3, '#6e4630');
      } },
    bigplant: { name: '大盆栽', price: 70, layer: 'floor', w: 14, h: 24, desc: '龟背竹，很精神',
      draw: r => {
        r(6, 6, 2, 10, '#3f7f3a'); r(1, 4, 6, 5, '#5fa84a'); r(8, 2, 5, 6, '#5fa84a'); r(3, 0, 5, 4, '#7ec267'); r(9, 9, 5, 4, '#7ec267'); r(0, 10, 5, 4, '#5fa84a');
        r(3, 5, 1, 2, '#3f7f3a'); r(10, 4, 1, 2, '#3f7f3a');
        r(2, 16, 10, 2, '#a8532f'); r(3, 18, 8, 5, '#c9673f'); r(4, 23, 6, 1, '#a8532f');
      } },
    bookcase: { name: '书柜', price: 130, layer: 'floor', w: 18, h: 28, spot: { x: 9, y: 0 }, desc: '猫喜欢趴在顶上',
      draw: r => {
        r(0, 0, 18, 28, '#8a5a3c'); r(0, 0, 18, 1, '#a8714a'); r(1, 1, 16, 26, '#6e4630'); r(1, 9, 16, 1, '#a8714a'); r(1, 18, 16, 1, '#a8714a');
        r(2, 3, 2, 6, '#5b8fd9'); r(4, 2, 2, 7, '#e2574c'); r(6, 4, 2, 5, '#f6c945'); r(8, 2, 3, 7, '#6aa84f'); r(12, 5, 4, 4, '#c9a27a');
        r(2, 11, 3, 7, '#a46e8a'); r(5, 12, 2, 6, '#7fb0ea'); r(7, 11, 2, 7, '#e8857a'); r(11, 13, 5, 5, '#f6e7c8'); r(13, 14, 1, 3, '#7fb6d9');
        r(2, 22, 6, 5, '#c9955a'); r(2, 22, 6, 1, '#a8713f'); r(10, 20, 2, 7, '#5b8fd9'); r(12, 21, 2, 6, '#6aa84f'); r(14, 20, 2, 7, '#e2574c');
      } },
    fishtank: { name: '鱼缸', price: 160, layer: 'floor', w: 18, h: 20, spot: { x: 9, y: 0 }, desc: '猫可以看一整天',
      draw: r => {
        r(0, 0, 18, 1, '#4a3528'); r(0, 1, 18, 12, '#6e4630'); r(1, 2, 16, 10, '#8fd3e8'); r(1, 2, 16, 2, '#bfe8f4'); r(1, 10, 16, 2, '#e8d4a0');
        r(3, 6, 1, 4, '#5fa84a'); r(4, 8, 1, 2, '#5fa84a'); r(14, 5, 1, 5, '#5fa84a');
        r(7, 5, 3, 2, '#f08a3d'); r(10, 4, 1, 1, '#f08a3d'); r(10, 6, 1, 1, '#f08a3d'); r(11, 8, 2, 1, '#e2574c'); r(13, 8, 1, 1, '#e2574c');
        r(1, 13, 16, 7, '#8a5a3c'); r(1, 13, 16, 1, '#a8714a'); r(3, 15, 12, 1, '#6e4630');
      } },
    tv: { name: '复古电视', price: 140, layer: 'floor', w: 18, h: 16, spot: { x: 9, y: 3 }, desc: '晚上会放节目',
      draw: (r, night) => {
        [[5, 0], [6, 1], [7, 2], [12, 0], [11, 1], [10, 2]].forEach(([x, y]) => r(x, y, 1, 1, '#6e4630'));
        r(0, 3, 18, 11, '#c9955a'); r(0, 3, 18, 1, '#d9a86a'); r(2, 5, 11, 7, '#3a4a5a'); r(3, 6, 9, 5, night ? '#7fd1ae' : '#5b7f8a'); r(3, 6, 2, 1, '#9fb8c4');
        r(14, 6, 2, 2, '#6e4630'); r(14, 9, 2, 1, '#6e4630'); r(2, 14, 2, 2, '#6e4630'); r(14, 14, 2, 2, '#6e4630');
      } },
  };
  // 家具图片；flip 水平翻转
  function furn(id, night) {
    const f = FURN[id]; if (!f) return '';
    const { R, r } = canvas();
    f.draw(r, night);
    return svgOf(f.w, f.h, R);
  }
  // 第一次摆放时的默认位置
  function defaultPos(id) {
    const f = FURN[id];
    if (f.layer === 'wall') return { x: Math.round((W - f.w) / 2), y: id === 'lights' ? 1 : Math.max(2, 22 - f.h) };
    return { x: Math.round((W - f.w) / 2), y: H - f.h - (f.layer === 'rug' ? 4 : 2) };
  }
  // 拖动时限制范围：墙上的东西不能落到地板，地上的东西底边要在地板上
  function clamp(id, x, y) {
    const f = FURN[id];
    x = Math.max(0, Math.min(W - f.w, Math.round(x)));
    if (f.layer === 'wall') y = Math.max(0, Math.min(46 - f.h, Math.round(y)));
    else y = Math.max(FLOOR_Y + 2 - f.h, Math.min(H - f.h, Math.round(y)));
    return { x, y };
  }
  // 没有家具时猫趴在地板上
  const FLOOR_SPOTS = [{ x: 22, y: 66 }, { x: 62, y: 69 }, { x: 44, y: 61 }, { x: 80, y: 64 }, { x: 12, y: 71 }, { x: 34, y: 70 }];

  root.Room = { W, H, FLOOR_Y, HOUSES, FURN, shell, furn, defaultPos, clamp, FLOOR_SPOTS, icon, sprite };
})(window);
