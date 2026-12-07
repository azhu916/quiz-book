/* 像素小屋场景 + 道具小图标 */
(function (root) {
  'use strict';
  const W = 96, H = 72;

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
    paw: [['.o.o.', 'o.o.o', '.....', '.ooo.', 'ooooo', '.ooo.'], { o: 'currentColor' }],
  };
  const icon = (name, scale = 2) => sprite(ICONS[name][0], ICONS[name][1], scale);

  // ---------------------------------------------------------------- 房间
  function room(night) {
    const R = [];
    const rect = (x, y, w, h, c) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`);
    // 墙
    rect(0, 0, W, 46, night ? '#d9c3a3' : '#f3dfc1');
    for (let x = 3; x < W; x += 8) rect(x, 0, 2, 44, night ? '#d2bb9a' : '#ecd3b0');
    rect(0, 43, W, 1, '#c99b6d'); rect(0, 44, W, 3, '#a8714a'); rect(0, 47, W, 1, '#8a5a3c');
    // 地板
    rect(0, 48, W, 24, '#c98e5a');
    for (let y = 48; y < H; y += 5) { rect(0, y + 4, W, 1, '#b27848'); for (let x = ((y / 5) % 2) * 12; x < W; x += 24) rect(x, y, 1, 4, '#b27848'); }
    // 画框
    rect(7, 7, 15, 13, '#8a5a3c'); rect(8, 8, 13, 11, '#bfe3f2'); rect(8, 15, 13, 4, '#7fb6d9');
    rect(11, 11, 5, 3, '#f08a5d'); rect(16, 12, 2, 1, '#f08a5d'); rect(12, 12, 1, 1, INK);
    // 窗户
    const sky = night ? '#2c335e' : '#9fd3f0';
    rect(34, 5, 28, 24, '#8a5a3c'); rect(36, 7, 24, 20, sky);
    if (night) { rect(52, 10, 4, 4, '#fff3b0'); rect(51, 11, 1, 2, '#fff3b0'); [[40, 10], [45, 19], [56, 22], [39, 23], [48, 12]].forEach(([x, y]) => rect(x, y, 1, 1, '#fff')); }
    else { rect(39, 12, 8, 3, '#ffffff'); rect(41, 11, 4, 1, '#ffffff'); rect(50, 19, 7, 2, '#ffffff'); rect(52, 18, 3, 1, '#ffffff'); }
    rect(47, 7, 2, 20, '#8a5a3c'); rect(36, 16, 24, 2, '#8a5a3c');
    rect(31, 4, 6, 24, '#e8857a'); rect(59, 4, 6, 24, '#e8857a'); rect(33, 4, 1, 24, '#d46e64'); rect(62, 4, 1, 24, '#d46e64');
    rect(30, 3, 36, 2, '#6e4630');
    rect(32, 28, 32, 3, '#a8714a'); rect(32, 31, 32, 1, '#8a5a3c');
    // 墙上小架子（左墙）
    rect(3, 34, 24, 2, '#a8714a'); rect(3, 36, 24, 1, '#8a5a3c');
    rect(5, 28, 3, 6, '#5b8fd9'); rect(8, 29, 3, 5, '#e2574c'); rect(11, 27, 2, 7, '#6aa84f');
    rect(20, 30, 5, 4, '#c9673f'); rect(21, 26, 1, 4, '#5fa84a'); rect(23, 25, 1, 5, '#5fa84a'); rect(22, 27, 1, 3, '#7ec267'); rect(19, 27, 2, 1, '#5fa84a');
    // 地毯
    rect(28, 58, 42, 9, '#d98e88'); rect(30, 59, 38, 7, '#f0b3ac');
    for (let x = 32; x < 67; x += 4) rect(x, 62, 2, 1, '#e79c95');
    // 猫爬架
    rect(78, 32, 3, 30, '#c9a27a'); for (let y = 34; y < 60; y += 3) rect(78, y, 3, 1, '#b08a62');
    rect(70, 30, 22, 3, '#a46e8a'); rect(70, 33, 22, 1, '#87566f');
    rect(72, 60, 20, 4, '#a46e8a'); rect(72, 64, 20, 1, '#87566f');
    rect(86, 44, 6, 2, '#a46e8a');
    // 猫窝
    rect(4, 54, 28, 9, '#5b7fa6'); rect(3, 56, 30, 6, '#5b7fa6'); rect(6, 55, 24, 6, '#f6e7c8'); rect(6, 60, 24, 1, '#e8d4ae');
    rect(4, 62, 28, 2, '#46668a');
    // 猫碗
    rect(34, 66, 7, 3, '#e2574c'); rect(35, 65, 5, 1, '#c9a27a'); rect(34, 69, 7, 1, '#b8463d');
    // 夜晚台灯光
    if (night) R.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#1b1640" opacity=".18"/>`);
    return `<svg class="room-bg" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${R.join('')}</svg>`;
  }

  // 猫可以趴的位置：x 为中心，y 为底边（单位：房间像素）
  const SPOTS = [
    { x: 18, y: 61, name: '猫窝' },
    { x: 48, y: 31, name: '窗台' },
    { x: 81, y: 30, name: '猫爬架' },
    { x: 49, y: 65, name: '地毯' },
    { x: 15, y: 34, name: '架子' },
  ];

  root.Room = { W, H, room, SPOTS, icon, sprite };
})(window);
