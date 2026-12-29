// 動畫導覽：用準備好的資料畫出真正的對戰畫面，再用聚光燈逐一介紹。不連線，也不會送出任何操作。
const NS = 'http://www.w3.org/2000/svg';
const NB = '\u00a0';
const LAND = '. .... ..o.. ......', FOES = ['小雨', '阿哲']; // 3 人的經典競技場
const HAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 3.2a2.2 2.2 0 0 1 4.4 0V9.4L18.6 10.9a3 3 0 0 1 2.2 3.5L19.6 22.6H9.4L4 15.4a1.9 1.9 0 0 1 2.9-2.4L8.5 14.6Z"/></svg>';
const Q = { id: 1, lv: 1, pre: 'Washing your hands often can ', post: ' the spread of germs.', opts: ['promise', 'prevent', 'pretend', 'practice'], limit: 15000, left: 15000, cut: null, fog: false, rush: false };
const RQ = { pre: 'The baby is sleeping, so please be ', post: '.', opts: ['quiet', 'angry', 'heavy', 'famous'] };

// 開頭的局面；每一段再改成自己需要的樣子。格子是 [擁有者, 強化, 防護, 寶箱, 有補給]
const start = (name) => {
  const own = { 16: 0, 13: 0, 17: 0, 11: 1, 15: 1, 0: 2, 3: 2, 4: 2 };
  const man = (n, c, base, score, rank) => ({ n, c, base, score, rank, hp: 3, on: true, out: false, combo: 0, fog: false, rush: false, wall: 0, ward: 0, safe: 0 });
  return {
    t: 'game', code: '', you: 0, r: 2, map: 0, secs: 360, land: LAND, over: false, wait: 0, left: 24e4, ev: [], reap: null,
    tiles: [...LAND].map((_, i) => i in own ? [own[i], 0, 0, 0, 1] : [-1, 0, 0, 0, 0]),
    players: [man(name, 0, 16, 340, 2), man(FOES[0], 1, 11, 420, 1), man(FOES[1], 3, 0, 260, 3)],
    sys: { next: 33000, bounty: -1, bleft: 0, shock: null, sleft: 0 },
    me: { lay: true, layAt: 60, mine: -1, stun: 0, spray: 0, by: -1, jam: 'fog', foe: 1, ap: 3, coin: 30, combo: 0, bag: {}, ph: 'pick', lv: 1, fogNext: false, rushNext: false, alone: false, q: undefined }
  };
};

const STEPS = [
  {
    title: '答題賺 AP', high: true, main: 5, at: ['.quiz', '.ap', '.coin'],
    text: ['選一個難度，答對就得到 AP 和金幣。', '題目越難，得到越多。答錯不扣分，只會凍結幾秒。'],
    async play(d) {
      await d.wait(900); await d.tap('.lvs .lv:nth-child(2)');
      d.set((s) => { s.me.ph = 'ask'; s.me.q = { ...Q, id: d.id() }; });
      await d.wait(1500); await d.tap('.opts .opt:nth-child(2)'); await d.wait(420);
      d.set((s) => { Object.assign(s.me, { ph: 'hold', ap: 5, coin: 55, combo: 1 }); Object.assign(s.me.q, { ans: 1, pick: 1, ok: true, base: 'prevent', zh: '預防', hold: 900 }); s.players[0].score += 200; s.players[0].combo = 1; });
      await d.wait(1000); d.set((s) => { s.me.ph = 'pick'; });
    }
  },
  {
    title: '用 AP 搶地', at: ['.stage', '.strip'],
    text: ['點一格和你相連的土地，再按右邊的行動按鈕。', `佔領中立區花 1${NB}AP，攻擊對手從 2${NB}AP 起。`],
    init(s) { s.me.ap = 4; },
    async play(d) {
      await d.wait(800); await d.tile(14); await d.wait(350); await d.tap('.act');
      d.set((s) => { s.tiles[14] = [0, 0, 0, 0, 1]; s.me.ap = 3; s.players[0].score += 20; }, { e: 'take', p: 0, o: -1, i: 14 });
      await d.wait(1300); await d.tile(15); await d.wait(350); await d.tap('.act');
      d.set((s) => { s.tiles[15] = [0, 0, 0, 0, 1]; s.me.ap = 1; s.players[0].score += 50; }, { e: 'take', p: 0, o: 1, i: 15 });
    }
  },
  {
    title: '領地會幫你得分', at: ['.roster', '.top'],
    text: [`連著主堡的領地，每 10${NB}秒自動得分，所以地越多越有利。`, '時間到的時候，總分最高的人獲勝。主堡被打破也不會出局。'],
    init(s) { s.tiles[14] = [0, 0, 0, 0, 1]; s.tiles[10] = [0, 0, 0, 0, 1]; s.players[0].score = 380; },
    async play(d) {
      for (let n = 1; n < 5; n++) { await d.wait(1000); d.set((s) => { s.players[0].score += 50; s.players[1].score += 20; s.players[2].score += 30; }); }
    }
  },
  {
    title: '金幣買道具', at: ['.items', '.stage'],
    text: ['「究級防護」升起一圈城牆，幾秒內誰都打不進你的領土。', '「一鍵干擾」自動瞄準領先的對手，妨礙他答題。'],
    init(s) { s.me.coin = 130; },
    async play(d) {
      await d.wait(900); await d.tap('#bguard');
      d.set((s) => { s.me.coin = 40; s.players[0].ward = 8500; }, { e: 'guard', p: 0, o: -1, i: 16 });
      await d.wait(2200); await d.tap('#bjam');
      d.set((s) => { s.me.coin = 0; s.me.jam = 'rush'; s.players[0].ward = 5200; s.players[1].safe = 12000; s.players[1].fog = true; }, { e: 'fog', p: 0, o: 1, i: 11 });
      await d.wait(600);
    }
  },
  {
    title: '地雷和領土互換', at: ['.stage', '#askmine', '#asktrade'],
    text: ['金幣夠了，地圖下方就會出現按鈕。', '「地雷」藏在你的邊境，對手踩到會被擋下，還會凍結。', '「領土互換」和對手交換整片領土，顏色不變。'],
    init(s) { s.me.coin = 190; s.tiles[14] = [0, 0, 0, 0, 1]; },
    async play(d) {
      await d.wait(900); await d.tap('#mineok');
      d.set((s) => { s.me.coin = 130; s.me.mine = 14; });
      await d.wait(1700);
      d.set((s) => { s.me.coin = 140; s.me.mine = -1; }, { e: 'mine', p: 1, o: 0, i: 14 });
    }
  },
  {
    title: '留意戰場事件', at: ['.evt', '.stage'],
    text: ['「黃金空投」落下寶箱，先佔領的人得到金幣和道具。', '「懸賞」開始後，攻打第一名的領地會更便宜。', '「雙倍懸賞」每人一次，連續 2\u00a0題 AP 和金幣加倍。'],
    init(s) { s.sys.next = 2000; s.tiles[14] = [0, 0, 0, 0, 1]; s.me.ap = 4; },
    async play(d) {
      await d.wait(1700);
      d.set((s) => { s.sys.next = 45000; s.tiles[10][3] = 2; s.tiles[7][3] = 2; }, { e: 'gold', p: -1, o: -1, i: 10 }, { e: 'gold', p: -1, o: -1, i: 7 });
      await d.wait(1800); await d.tile(10); await d.tap('.act');
      d.set((s) => { s.tiles[10] = [0, 0, 0, 0, 1]; s.me.ap = 3; s.me.coin += 60; s.me.bag = { cross: 1 }; }, { e: 'take', p: 0, o: -1, i: 10 }, { e: 'goldbox', p: 0, o: -1, i: 10, item: 'cross' });
      await d.wait(1900);
      d.set((s) => { s.sys.bounty = 1; s.sys.bleft = 20000; }, { e: 'bounty', p: -1, o: 1, i: 11 });
      await d.wait(1200);
    }
  },
  {
    title: '最後 1 分鐘，搶奪鐮刀', at: ['.xbox'], keep: ['.xq', '.xbar', '.xopts .opt:first-child'],
    text: [`對戰暫停，所有人搶答同一題，時間 10${NB}秒。`, '答對而且最快的人，從每位對手收割一格領地。', `還會得到 20${NB}金幣和 1${NB}次究級防護。`, '想看完整規則，請按「說明」。'],
    init(s) { s.left = 57000; s.reap = { st: 1, id: 1, done: [false, false, false], pick: -1, ms: 0 }; },
    async play(d) {
      await d.wait(1300); const id = d.id();
      d.set((s) => { s.reap = { ...s.reap, st: 2, id, q: RQ, open: performance.now() + 3000 }; });
      await d.wait(4700); d.set((s) => { s.reap.done = [false, false, true]; });
      await d.wait(500); await d.tap('.xopts .opt:first-child');
      d.set((s) => { s.reap.done = [true, false, true]; s.reap.pick = 0; s.reap.ms = 2640; });
      await d.wait(900); d.set((s) => { s.reap.done = [true, true, true]; });
      await d.wait(1500);
      d.set((s) => { s.reap = { ...s.reap, st: 3, open: 0, pre: 0, left: 0, ans: 0, base: 'quiet', zh: '安靜的', win: 0, picks: [0, 0, 3], times: [2640, 3910, 1720], got: [[0, 0], [1, 15], [1, 4]], hold: 6000 }; });
      await d.wait(3000);
    }
  }
];

/* app 提供的工具：game(m) 更新畫面、tile(i) 取得格子、pick(i) 選格子、hush(v) 靜音、done() 回大廳 */
export function createTour({ name, calm, game, tile, pick, hush, done }) {
  const $ = (s, r = document) => r.querySelector(s);
  const mk = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.append(e); return e; };
  const box = mk('div', '', document.body); box.id = 'tour'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'tourh');
  const svg = document.createElementNS(NS, 'svg'), dim = document.createElementNS(NS, 'path'), ring = document.createElementNS(NS, 'path');
  dim.setAttribute('class', 'td'); dim.setAttribute('fill-rule', 'evenodd'); ring.setAttribute('class', 'tr'); svg.setAttribute('aria-hidden', 'true'); svg.append(dim, ring); box.append(svg);
  const hand = mk('div', 'thand', box); hand.innerHTML = '<i></i>' + HAND; hand.hidden = true;
  const card = mk('div', 'tcard', box), head = mk('header', '', card), no = mk('span', 'num', head), h = mk('h2', '', head); h.id = 'tourh';
  const txt = mk('div', 'ttxt', card); txt.setAttribute('aria-live', 'polite');
  const foot = mk('footer', '', card), skip = mk('button', 'tskip', foot, '跳過'), next = mk('button', 'btn red', foot); skip.type = next.type = 'button';

  let step = -1, turn = 0, S = null, at = 0, holes = [], from = [], goal = [], t0 = 0, raf = 0, ids = 100, over = false, pos = null;

  /* 聚光燈：量出要照亮的區塊，位置有變時平順移過去 */
  const rects = () => {
    const l = [];
    for (const s of STEPS[step].at) { const e = $('#game ' + s); if (!e || !e.offsetWidth) continue; const b = e.getBoundingClientRect(), g = 5; l.push([Math.max(3, b.left - g), Math.max(3, b.top - g), Math.min(innerWidth - 3, b.right + g), Math.min(innerHeight - 3, b.bottom + g)]); }
    return l.filter((a, i) => !l.some((b, j) => i !== j && a[0] >= b[0] - 4 && a[1] >= b[1] - 4 && a[2] <= b[2] + 4 && a[3] <= b[3] + 4)); // 已經在別的光圈裡就不用重複照
  };
  const draw = () => {
    raf = 0;
    const u = calm ? 1 : Math.min(1, (performance.now() - t0) / 340), k = 1 - (1 - u) ** 3;
    holes = goal.map((g, i) => g.map((v, n) => from[i][n] + (v - from[i][n]) * k));
    const d = holes.map(([a, b, c, e]) => `M${a.toFixed(1)} ${b.toFixed(1)}H${c.toFixed(1)}V${e.toFixed(1)}H${a.toFixed(1)}Z`).join('');
    dim.setAttribute('d', `M0 0H${innerWidth}V${innerHeight}H0Z` + d); ring.setAttribute('d', d);
    if (u < 1) raf = requestAnimationFrame(draw);
  };
  const aim = (now) => {
    const l = rects(); if (!l.length || !now && l.join() === goal.join()) return;
    from = l.map((g, i) => holes[i] || holes[0] || [g[0] - 40, g[1] - 40, g[2] + 40, g[3] + 40]); goal = l; t0 = performance.now();
    if (!raf) draw();
    place(now);
  };
  // 說明卡放在光圈旁邊；放不下時，選蓋住最少的位置
  const lap = (x, y, w, c) => [...goal, ...(STEPS[step].keep || []).map((s) => $('#game ' + s)).filter((e) => e && e.offsetWidth).map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })].reduce((s, [a, b, r, e], i) => s + Math.max(0, Math.min(x + w, r) - Math.max(x, a)) * Math.max(0, Math.min(y + c, e) - Math.max(y, b)) / ((r - a) * (e - b)) * (i ? 1 : STEPS[step].main || 1.3), 0); // 每個光圈被蓋住的比例
  const place = (fresh) => {
    const W = innerWidth, H = innerHeight, m = 12, w = card.offsetWidth, c = card.offsetHeight, X = [m, (W - w) / 2, W - w - m], Y = [m, (H - c) / 2, H - c - m];
    if (!fresh && pos && !lap(pos[0], pos[1], w, c)) return; // 沒擋到就不要移動，按鈕才不會跑掉
    for (const [a, b, r, e] of goal) { X.push(a - w - 14, r + 14, (a + r - w) / 2, a, r - w); Y.push(b - c - 14, e + 14, (b + e - c) / 2, b, e - c); }
    const mid = [(goal[0][0] + goal[0][2]) / 2, (goal[0][1] + goal[0][3]) / 2]; let best = null;
    for (const x0 of X) for (const y0 of Y) {
      const x = Math.min(Math.max(x0, m), W - w - m), y = Math.min(Math.max(y0, m), H - c - m);
      const v = lap(x, y, w, c) * 9000 + Math.hypot(x + w / 2 - mid[0], y + c / 2 - mid[1]) + (STEPS[step].high && W < H ? y * 3 : 0);
      if (!best || v < best[0]) best = [v, x, y];
    }
    pos = [Math.round(best[1]), Math.round(best[2])];
    card.style.transform = `translate(${pos[0]}px,${pos[1]}px)`;
  };

  /* 演示：每一段播完後停一下再重播；換下一段時，舊的演示不會再往下走 */
  const push = (ev = []) => {
    for (const p of S.players) p.rank = 1 + S.players.filter((x) => x.score > p.score).length;
    const past = performance.now() - at, m = structuredClone(S); m.left = Math.max(1000, m.left - (m.reap ? 0 : past)); m.ev = ev;
    if (S.reap && S.reap.open) { const t = S.reap.open - performance.now(); m.reap.pre = Math.max(0, t); m.reap.left = t + 1e4; }
    game(m); aim();
  };
  const demo = (my) => {
    const wait = (ms) => new Promise((ok) => setTimeout(() => { if (my === turn && !over) ok(); }, ms));
    const move = async (e) => {
      const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height * .56;
      if (hand.hidden) { hand.hidden = false; hand.style.transition = 'none'; hand.style.transform = `translate(${x + 60}px,${y + 70}px)`; hand.offsetWidth; hand.style.transition = ''; }
      hand.style.transform = `translate(${x}px,${y}px)`;
      await wait(calm ? 200 : 520);
      hand.classList.remove('hit'); hand.offsetWidth; hand.classList.add('hit');
      await wait(130);
    };
    return {
      wait, id: () => ++ids,
      async tap(s) { const e = $('#game ' + s); if (!e || !e.offsetWidth) return; await move(e); e.click(); await wait(110); },
      async tile(i) { await move(tile(i)); pick(i); },
      set(f, ...ev) { f(S); push(ev); }
    };
  };
  const loop = async (my) => {
    for (let n = 0; ; n++) {
      hush(n > 0); // 重播時不再出聲，只留背景音樂
      S = start(name); if (STEPS[step].init) STEPS[step].init(S);
      at = performance.now(); hand.hidden = true; game(null); push(); pick(13);
      const d = demo(my); await STEPS[step].play(d); await d.wait(700); hand.hidden = true; await d.wait(2300);
    }
  };
  const go = (n) => {
    if (n >= STEPS.length) { stop(); return; }
    step = n; const s = STEPS[n], last = n === STEPS.length - 1;
    no.textContent = `${n + 1}/${STEPS.length}`; h.textContent = s.title; txt.textContent = ''; for (const t of s.text) mk('p', '', txt, t);
    skip.hidden = last; next.textContent = last ? '知道了' : '下一個';
    loop(++turn); aim(true); next.focus({ preventScroll: true });
  };
  const stop = () => { if (over) return; over = true; turn++; clearInterval(watch); cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('keydown', esc, true); hush(false); box.remove(); done(); };
  const fit = () => aim(true), esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); stop(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === next && !skip.hidden ? skip : next).focus(); } };
  const watch = setInterval(() => aim(), 150);
  skip.onclick = stop; next.onclick = () => go(step + 1);
  addEventListener('resize', fit); addEventListener('keydown', esc, true);
  go(0);
}
