// 沙盤地圖：把每一格畫成連成一片的版圖，並負責地圖上的特效。只負責畫面，不含規則。
const NS = 'http://www.w3.org/2000/svg';
const V = [[50, 0], [100, 28.87], [100, 86.6], [50, 115.47], [0, 86.6], [0, 28.87]]; // 六個頂點，從正上方順時針
const RING = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; // 右、右下、左下、左、左上、右上；第 k 邊是頂點 k+1 到 k+2
const UP = 11, DEEP = 15, BANK = 8; // 領地高出地面、沙盤側面、岸邊的高度

const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
const dark = (hex, f) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
const inner = (s) => V.map(([x, y]) => (50 + (x - 50) * s).toFixed(1) + ',' + (57.74 + (y - 57.74) * s).toFixed(1)).join(' ');
const pips = (n, all, w, y) => { // 橫條格：填滿的格數就是還能擋幾下
  let s = '';
  const x0 = 50 - (all * w + (all - 1) * 3) / 2;
  s += `<rect x="${x0 - 5}" y="${y - 5}" width="${all * w + (all - 1) * 3 + 10}" height="20" fill="#111"/>`;
  for (let i = 0; i < all; i++) s += `<rect x="${x0 + i * (w + 3)}" y="${y}" width="${w}" height="10" fill="${i < n ? '#fff' : '#5b6068'}"/>`;
  return s;
};
const GOLD = '<g class="gray"><path d="M50 10V-6M22 20 11 8M78 20 89 8M12 48H-4M88 48H104" stroke="#111" stroke-width="11"/><path d="M50 10V-6M22 20 11 8M78 20 89 8M12 48H-4M88 48H104" stroke="#FFE100" stroke-width="5"/></g>'
  + '<path d="M20 52Q20 28 38 28H62Q80 28 80 52V88H20Z" fill="#FFB800" stroke="#111" stroke-width="6" stroke-linejoin="round"/><path d="M20 54H80" stroke="#111" stroke-width="5"/><path class="glint" d="M30 44Q30 36 38 36" fill="none" stroke="#fff" stroke-width="5"/>'
  + '<path d="M36 42H64V80H36Z" fill="#FFE100" stroke="#111" stroke-width="4"/><path d="M43 55Q43 49 50 49T57 55Q57 59 50 61V64M50 69V74" fill="none" stroke="#111" stroke-width="5"/>';
const ZAP = 'M14 1 4 14H11L9 23 20 9H13Z';
const LINK = 'M10 6H7a6 6 0 0 0 0 12h3M14 6h3a6 6 0 0 1 0 12h-3M12 1v4M12 19v4';
const TEX = [ // 每個陣營的淡紋理，順便幫助分辨顏色
  '<path d="M-4 20 20-4M8 32 32 8" stroke="#111" stroke-width="3"/>', '<circle cx="7" cy="7" r="2.6"/><circle cx="19" cy="19" r="2.6"/>', '<path d="M0 6H24M0 18H24" stroke="#111" stroke-width="2.4"/>',
  '<path d="M4-4 28 20M-8 8 16 32" stroke="#111" stroke-width="3"/>', '<path d="M0 8Q6 2 12 8T24 8M0 20Q6 14 12 20T24 20" fill="none" stroke="#111" stroke-width="2.4"/>', '<path d="M7 3V11M3 7H11M19 15V23M15 19H23" stroke="#111" stroke-width="2.4"/>'
];
const DEFS = '<pattern id="topo" width="150" height="120" patternUnits="userSpaceOnUse"><g fill="none" stroke="#fff" stroke-width="2"><path d="M-10 40Q30 8 74 34T160 40"/><path d="M-10 64Q34 30 78 58T160 64"/><path d="M30 92Q62 74 96 90T124 112 60 116 30 92Z"/><path d="M50 98Q68 88 88 98T70 110Z"/></g></pattern>'
  + '<pattern id="cutp" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H12V26H0Z" fill="#111"/></pattern>'
  + TEX.map((t, i) => `<pattern id="tex${i}" width="24" height="24" patternUnits="userSpaceOnUse">${t}</pattern>`).join('');
const TILE = `<svg viewBox="0 0 100 115.47" aria-hidden="true"><polygon class="hx" points="${inner(1)}"/><polygon class="re" points="${inner(.74)}"/><polygon class="ho" points="${inner(.9)}"/>`
  + `<g class="am"><polygon points="${inner(.9)}" stroke="#111" stroke-width="13"/><polygon points="${inner(.9)}" stroke="#fff" stroke-width="6"/><g class="cx"><path d="M50 22V40M50 76V94M14 58H32M68 58H86" stroke="#111" stroke-width="12"/><path d="M50 24V38M50 78V92M16 58H30M70 58H84" stroke="#fff" stroke-width="5"/></g></g>`
  + `<path class="sy" transform="translate(28 35.7) scale(1.84)"/><polygon class="fl" points="${inner(1)}"/></svg>`;
const BOX = '<path d="M25 36H75V86H25Z" fill="#FFE100" stroke="#111" stroke-width="6"/><path d="M25 47H75" stroke="#111" stroke-width="4"/><path d="M41 58Q41 52 50 52T59 58Q59 63 50 66V69M50 75V80" fill="none" stroke="#111" stroke-width="6"/>';
const DONE = '<path transform="translate(1 -13) scale(2.1)" d="M12 1 15 8.6 23 9 16.8 14.2 19 22.3 12 17.8 5 22.3 7.2 14.2 1 9 9 8.6Z" fill="#FFE100" stroke="#111" stroke-width="2.6" stroke-linejoin="round"/>'; // 完成密令的星星，在主堡旗子旁邊
const fort = (d, me, hp, star) => (star ? DONE : '') + '<path d="M50 52V4" stroke="#111" stroke-width="7"/><path class="flag" d="M50 3H92L82 19 92 35H50Z" fill="#fff" stroke="#111" stroke-width="5" stroke-linejoin="round"/>'
  + `<path transform="translate(54.5 8) scale(.92)" d="${d}" fill="#111"/>`
  + '<path d="M20 86V44H32V53H43V44H57V53H68V44H80V86Z" fill="#111" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>'
  + (me ? '<text x="50" y="78" text-anchor="middle" font-size="22" font-weight="900" fill="#FFE100">你</text>' : '<path d="M42 86V73Q42 65 50 65T58 73V86Z" fill="#fff"/>') + pips(hp, 3, 17, 93);

// 橫斷山脈的山地：專屬的藍灰色底加雪山圖示。被佔領後縮小一圈，露出外圍的陣營顏色。
const RANGE = '<path d="M12 80 38 28 53 54 63 40 88 80Z" fill="#9DB4D6" stroke="#111" stroke-width="6" stroke-linejoin="round"/><path d="M38 28 26 52 35 49 42 56 50 49Z" fill="#fff" stroke="#111" stroke-width="3.5" stroke-linejoin="round"/>';
const peakArt = (own, small) => `<polygon points="${inner(own ? .74 : .92)}" fill="#33456B" stroke="#111" stroke-width="4"/><g transform="${small ? 'translate(27 6) scale(.46)' : own ? 'translate(13 9) scale(.74)' : 'translate(4 2) scale(.92)'}">${RANGE}</g>`;
// 金幣王國地上的金幣，中間是數量
const coinArt = (n, low) => `<g transform="translate(50 ${low ? 48 : 56})"><circle cx="5" cy="6" r="27" fill="#111"/><circle r="27" fill="#FFC21A" stroke="#111" stroke-width="5"/><circle r="20" fill="none" stroke="#111" stroke-width="2.5" stroke-dasharray="4 4"/><text y="9.5" text-anchor="middle" font-size="27" font-weight="900" fill="#111">${n}</text></g>`;

const walks = (c) => c !== undefined && !' ox'.includes(c);
// 房間裡的地圖預覽。land 和對戰用的地形字串相同，cols 是各座位的顏色。
export const mini = (land, cols) => {
  const c = [], rad = { 7: 1, 19: 2, 37: 3, 61: 4 }[land.length]; let n = 0;
  for (let r = -rad; r <= rad; r++) for (let q = -rad; q <= rad; q++) if (Math.abs(q + r) <= rad) { const k = land[n++]; if (k !== ' ') c.push([k, 100 * (q + r / 2 + rad), 86.6 * (r + rad)]); }
  const lo = (i) => Math.min(...c.map((t) => t[i])), hi = (i) => Math.max(...c.map((t) => t[i])), x = lo(1) - 14, y = lo(2) - 14, pts = ([, a, b], dy = 0) => V.map(([m, o]) => (a + m).toFixed(0) + ',' + (b + o + dy).toFixed(0)).join(' ');
  return `<svg class="mini" viewBox="${x} ${y} ${hi(1) + 114 - x} ${hi(2) + 152 - y}" aria-hidden="true"><g fill="#111" stroke="#111" stroke-width="14" stroke-linejoin="round">${c.map((t) => `<polygon points="${pts(t, 20)}"/><polygon points="${pts(t)}"/>`).join('')}</g>`
    + c.map((t) => `<polygon points="${pts(t)}" fill="${t[0] === 'o' ? '#2C8FB0' : t[0] === 'x' ? '#6B4B38' : t[0] === '=' ? '#FFB24A' : t[0] === '^' ? '#4A5F8C' : t[0] === '.' ? '#F4F1E6' : cols[t[0] - 1] || '#B9BEC6'}" stroke="#111" stroke-width="7"/>` + (t[0] === '=' ? `<path d="M${t[1] + 24} ${t[2] + 40}H${t[1] + 76}M${t[1] + 24} ${t[2] + 58}H${t[1] + 76}M${t[1] + 24} ${t[2] + 76}H${t[1] + 76}" stroke="#111" stroke-width="7"/>` : t[0] === '^' ? `<path d="M${t[1] + 16} ${t[2] + 82}L${t[1] + 41} ${t[2] + 30} ${t[1] + 54} ${t[2] + 54} ${t[1] + 64} ${t[2] + 42} ${t[1] + 86} ${t[2] + 82}Z" fill="#fff" stroke="#111" stroke-width="6" stroke-linejoin="round"/>` : t[0] > '0' && t[0] < '7' ? `<path d="M${t[1] + 28} ${t[2] + 80}V${t[2] + 36}H${t[1] + 40}V${t[2] + 48}H${t[1] + 60}V${t[2] + 36}H${t[1] + 72}V${t[2] + 80}Z" fill="#111"/>` : '')).join('') + '</svg>';
};

// 鋸齒圓盤：十個尖齒
const SAW = `<polygon points="${[...Array(20)].map((_, n) => { const r = n % 2 ? 13 : 21, a = n * Math.PI / 10; return (r * Math.sin(a)).toFixed(1) + ',' + (-r * Math.cos(a)).toFixed(1); }).join(' ')}" fill="#FF7A1A" stroke="#111" stroke-width="4.5" stroke-linejoin="round"/><circle r="5" fill="#111"/>`;
export function createMap(box, g, side, pick) {
  const rad = g.r, at = {}, tiles = [], calm = matchMedia('(prefers-reduced-motion:reduce)');
  for (let r = -rad; r <= rad; r++) for (let q = -rad; q <= rad; q++) if (Math.abs(q + r) <= rad) { at[q + ',' + r] = tiles.length; tiles.push({ q, r, base: -1, land: g.land[tiles.length], x: 100 * (q + r / 2 + rad), y: 86.6 * (r + rad) }); }
  g.players.forEach((p, i) => { tiles[p.base].base = i; });
  const solid = tiles.filter((t) => t.land !== ' '), min = (k) => Math.min(...solid.map((t) => t[k])), max = (k) => Math.max(...solid.map((t) => t[k]));
  const X0 = min('x') - 12, Y0 = min('y') - UP - 10, W = max('x') + 100 + 24 - X0, H = max('y') + 115.47 + DEEP + 16 - Y0, view = [X0, Y0, W, H].map((n) => n.toFixed(1)).join(' ');
  const go = (i) => tiles[i] && walks(tiles[i].land);
  tiles.forEach((t, i) => {
    t.ring = RING.map(([a, b]) => { const j = at[(t.q + a) + ',' + (t.r + b)]; return j === undefined ? -1 : j; });
    t.near = go(i) ? t.ring.filter(go) : []; t.peak = t.land === '^';
  });

  box.textContent = '';
  box.style.setProperty('--ar', W / H);
  const svg = mk('svg', { class: 'land', viewBox: view, 'aria-hidden': 'true' }, box);
  mk('defs', {}, svg).innerHTML = DEFS;
  const P = (t, k, up) => { const v = V[k % 6]; return (t.x + v[0]).toFixed(1) + ' ' + (t.y + v[1] - up).toFixed(1); };
  const hex = (t, up) => 'M' + V.map((_, k) => P(t, k, up)).join('L') + 'Z';
  const edge = (t, k, up) => 'M' + P(t, k + 1, up) + 'L' + P(t, k + 2, up);
  const wall = (t, k, up, h) => `M${P(t, k + 1, up)}L${P(t, k + 2, up)}L${P(t, k + 2, up - h)}L${P(t, k + 1, up - h)}Z`;
  const path = (cls, parent = svg) => mk('path', { class: cls }, parent);

  // 不會變的部分：桌面陰影（海島是浪花，空島是懸空的岩石）、沙盤側面、湖泊與峽谷
  const out = (j) => j < 0 || tiles[j].land === ' ';
  svg.classList.add('k' + g.map);
  if (g.map === 1) for (const c of ['m-foam1', 'm-foam2']) path(c).setAttribute('d', solid.map((t) => hex(t, -DEEP)).join(''));
  if (g.map === 2) path('m-rock').setAttribute('d', solid.map((t) => [1, 2].filter((k) => out(t.ring[k])).map((k) => { const [ax, ay] = V[(k + 1) % 6], [bx, by] = V[(k + 2) % 6], p = (f, d) => `${(t.x + ax + (bx - ax) * f).toFixed(1)} ${(t.y + ay + (by - ay) * f + DEEP + d).toFixed(1)}`; return `M${p(0, -4)}L${p(.2, 15)} ${p(.42, 9)} ${p(.62, 25)} ${p(.82, 10)} ${p(1, -4)}Z`; }).join('')).join(''));
  if (g.map !== 2) path('m-shadow').setAttribute('d', solid.map((t) => hex(t, -DEEP - 9)).join(''));
  for (const k of [1, 2]) path('m-slab' + k).setAttribute('d', solid.filter((t) => out(t.ring[k])).map((t) => wall(t, k, 0, DEEP)).join(''));
  for (const t of solid) {
    if (walks(t.land)) continue;
    const e = mk('g', { class: t.land === 'o' ? 'm-lake' : 'm-gorge', transform: `translate(${t.x.toFixed(1)} ${t.y.toFixed(1)})` }, svg);
    e.innerHTML = `<polygon points="${inner(1)}"/>` + (t.land === 'o'
      ? '<path d="M18 44Q26 37 34 44T50 44 66 44 82 44M12 64Q20 57 28 64T44 64 60 64 76 64 90 64M26 84Q34 77 42 84T58 84 74 84"/>'
      : `<polygon class="a" points="${inner(.8)}"/><polygon class="b" points="30,36 52,28 72,42 66,60 78,78 56,92 34,82 40,62 24,52"/><path d="M12 38 26 44M8 62 22 62M14 84 28 76M88 40 76 46M92 66 80 64M84 88 70 82M50 10V22M50 98V108"/>`);
  }
  for (const k of [1, 2]) path('m-bank' + k).setAttribute('d', tiles.filter((t, i) => go(i) && t.ring[k] >= 0 && 'ox'.includes(tiles[t.ring[k]].land)).map((t) => wall(t, k, 0, BANK)).join(''));

  const mid = path('m-mid'), topo = path('m-topo'), grid = path('m-grid'), coast = path('m-coast');
  const sides = g.players.map((p) => { const c = side[p.c][0]; return { p, c, w1: null, w2: null, top: null, tex: null }; });
  for (const s of sides) { s.w1 = path('m-wall'); s.w1.style.fill = dark(s.c, .5); s.w2 = path('m-wall'); s.w2.style.fill = dark(s.c, .36); }
  for (const s of sides) { s.top = path('m-top'); s.top.style.fill = s.top.style.stroke = s.c; s.tex = path('m-tex'); s.tex.setAttribute('fill', `url(#tex${s.p.c})`); }
  const shade = path('m-cut'), same = path('m-same'), rim = path('m-rim'), loose = path('m-loose'), front = path('m-front'), spark = path('m-spark'), want1 = path('m-want1'), want2 = path('m-want2'), wardP = [1, 2, 3].map((n) => path('m-ward' + n));
  const walls = solid.filter((t) => !walks(t.land)).length;
  const deco = mk('g', {}, svg);
  tiles.forEach((t, i) => {
    if (!go(i)) return;
    t.g = mk('g', {}, deco);
    // 隘口：走得通的鄰格被湖泊、峽谷或邊界隔成兩邊，畫上橋板。
    const open = t.ring.map(go), arcs = [];
    open.forEach((o, k) => { if (o && !open[(k + 5) % 6]) { const a = []; for (let n = k; open[n % 6] && n < k + 6; n++) a.push(n * 60); arcs.push(a.reduce((x, y) => x + y) / a.length); } });
    t.pass = t.land === '=' || walls > 0 && arcs.length > 1 && t.base < 0 && t.ring.filter((j) => j >= 0 && 'ox'.includes(tiles[j].land)).length === walls;
    if (t.land === '=') t.plank = `<g class="plank span" transform="rotate(${arcs[0]} 50 57.7)"><path class="bd" d="M4 34H96V82H4Z"/><path d="M4 34H96M4 82H96" stroke-width="7"/><path d="M18 34V82M34 34V82M50 34V82M66 34V82M82 34V82" stroke-width="4"/></g>`;
    else if (t.pass) t.plank = `<g class="plank" transform="rotate(${arcs[0]} 50 57.7)"><path class="bd" d="M18 42H82V74H18Z"/><path d="M8 32 18 42H82L92 32M8 84 18 74H82L92 84" stroke-width="7"/><path d="M26 58H74" stroke-width="4" stroke-dasharray="10 9"/></g>`;
  });

  // 每格一個透明按鈕，負責點選、鍵盤操作與選取框
  tiles.forEach((t, i) => {
    if (!go(i)) return;
    const e = t.e = document.createElement('button');
    e.type = 'button'; e.className = 'tile'; e.innerHTML = TILE; e.onclick = () => pick(i);
    Object.assign(e.style, { left: (t.x - X0) / W * 100 + '%', top: (t.y - Y0) / H * 100 + '%', width: 100 / W * 100 + '%', height: 115.47 / H * 100 + '%' });
    box.append(e);
  });
  const fx = mk('svg', { class: 'fx', viewBox: view, 'aria-hidden': 'true' }, box), aimG = mk('g', { class: 'aimg' }, fx), shockG = mk('g', { class: 'shockg' }, fx), wallG = mk('g', { class: 'wallg' }, fx), mineG = mk('g', { class: 'mineg' }, fx), guards = {};

  let sig = '', aimSig = '', shockSig = '', wardSig = '', wards = [], T = g.tiles, pops = [];
  const lift = (i) => T[i][0] >= 0 ? UP : 0;
  const mapObj = {
    tiles, open: tiles.filter((_, i) => go(i)).length,
    // 某格中心在地圖上的位置，單位是百分比
    xy(i) { const t = tiles[i]; return [(t.x + 50 - X0) / W * 100, (t.y + 57.7 - lift(i) - Y0) / H * 100]; },

    paint(G) {
      T = G.tiles;
      const want = G.sys.bounty, s = T.map((t) => t[0] + (t[4] ? '' : 'x')).join() + want;
      if (s !== sig) {
        sig = s;
        const d = { mid: '', grid: '', coast: '', shade: '', same: '', rim: '', loose: '', front: '', want: '' }, own = sides.map(() => ({ w1: '', w2: '', top: '' }));
        tiles.forEach((t, i) => {
          if (!go(i)) return;
          const o = T[i][0], cut = o >= 0 && !T[i][4], up = o >= 0 ? UP : 0, h = hex(t, up);
          if (o < 0) d.mid += h; else own[o].top += h;
          if (cut) d.shade += h;
          t.ring.forEach((j, k) => {
            const land = go(j), a = land ? T[j][0] : -2;
            if (o >= 0 && (k === 1 || k === 2) && a !== o) own[o]['w' + k] += wall(t, k, UP, land ? UP : out(j) ? UP + DEEP : UP + BANK);
            if (cut && !(a === o && !T[j][4])) d.loose += edge(t, k, UP);
            if (o >= 0 && o === want && a !== o) d.want += edge(t, k, UP);
            if (o < 0) { if (!land) d.coast += edge(t, k, 0); else if (a < 0 && k < 3) d.grid += edge(t, k, 0); return; }
            if (a === o) { if (k < 3) d.same += edge(t, k, UP); } else if (a >= 0) { if (k < 3) d.front += edge(t, k, UP); } else d.rim += edge(t, k, UP);
          });
        });
        const set = (e, v) => e.setAttribute('d', v);
        set(mid, d.mid); set(topo, d.mid); set(grid, d.grid); set(coast, d.coast); set(shade, d.shade); set(same, d.same); set(rim, d.rim); set(loose, d.loose); set(front, d.front); set(spark, d.front); set(want1, d.want); set(want2, d.want);
        sides.forEach((x, n) => { set(x.w1, own[n].w1); set(x.w2, own[n].w2); set(x.top, own[n].top); set(x.tex, own[n].top); });
      }
      tiles.forEach((t, i) => {
        if (!t.g) return;
        const [o, up, , crate, linked, coin] = T[i], hp = t.base >= 0 ? G.players[t.base].hp : 0, k = [o, up, crate, linked, hp, coin || 0, t.base >= 0 && G.players[t.base].star].join();
        if (t.k === k) return;
        t.k = k;
        t.g.setAttribute('transform', `translate(${t.x.toFixed(1)} ${(t.y - lift(i)).toFixed(1)})`);
        t.g.innerHTML = (t.plank || '') + (t.peak ? peakArt(o >= 0, crate) : '')
          + (t.base >= 0 ? fort(side[G.players[t.base].c][1], t.base === G.you, hp, G.players[t.base].star) : '')
          + (crate ? crate > 1 ? GOLD : BOX : '') + (coin ? coinArt(coin, up) : '')
          + (o >= 0 && !linked ? `<g transform="translate(${crate || coin || t.peak ? '66 14' : '32 40'}) scale(1.5)"><circle cx="12" cy="12" r="15" fill="#fff" stroke="#111" stroke-width="3"/><path d="${LINK}" transform="translate(3 3) scale(.75)" fill="none" stroke="#111" stroke-width="3.6"/></g>` : '')
          + (up ? pips(up + 1, 3, 14, 82) : '');
      });
      mapObj.ward(wards);
      const z = (G.sys.shock || []).join();
      if (z !== shockSig) { // 即將被雷擊的格子
        shockSig = z;
        shockG.textContent = '';
        for (const i of G.sys.shock || []) mk('g', { transform: `translate(${tiles[i].x} ${tiles[i].y - lift(i)})` }, shockG).innerHTML = `<g class="warn"><polygon points="${inner(.92)}" fill="none" stroke="#111" stroke-width="16"/><polygon points="${inner(.92)}" fill="none" stroke="#FFE100" stroke-width="8" stroke-dasharray="16 10"/><path d="${ZAP}" transform="translate(23 28) scale(2.3)" fill="#FFE100" stroke="#111" stroke-width="2.6" stroke-linejoin="round"/></g>`;
      }
    },
    // 究級防護：沿著整片領土最外圍畫出金屬防護牆。list 是每位玩家的防護牆是否還在
    ward(list) {
      wards = list;
      const k = list.some(Boolean) ? sig + list.join() : '';
      if (k === wardSig) return;
      wardSig = k; let d = '';
      if (k) tiles.forEach((t, i) => { const o = T[i][0]; if (o >= 0 && list[o]) t.ring.forEach((j, n) => { if (!go(j) || T[j][0] !== o) d += edge(t, n, UP); }); });
      wardP.forEach((e) => e.setAttribute('d', d));
    },
    // 主堡剛被打破的保護罩，或究級防護的倒數（ward）；秒數是 0 時移除
    wall(i, s, ward, star) {
      let e = guards[i];
      if (!s) { if (e) { e.remove(); delete guards[i]; } return; }
      if (!e) {
        e = guards[i] = mk('g', { transform: `translate(${tiles[i].x} ${tiles[i].y - lift(i)})` }, wallG);
        e.innerHTML = `<polygon class="wallr" points="${inner(.95)}" stroke="#111" stroke-width="15"/><polygon class="wallr" points="${inner(.95)}" stroke="#8FE9FF" stroke-width="8"/><g transform="translate(50 108)"><rect x="-40" y="-15" width="80" height="31" fill="#8FE9FF" stroke="#111" stroke-width="5"/><text y="8.5" text-anchor="middle" fill="#111"></text></g><g class="gs"></g>`;
      }
      const t = e.querySelector('text'), small = tiles[i].e.offsetWidth < 66, v = small ? '' + s : (ward ? '防護 ' : '保護 ') + s; // 格子很小時只留大的秒數
      e.classList.toggle('ward', !!ward);
      const gs = e.lastChild; if (!ward && star && !gs.firstChild) gs.innerHTML = DONE; // 保護罩會蓋到星星，再畫一次
      e.classList.toggle('small', small);
      if (t.textContent !== v) t.textContent = v;
    },
    // 自己的地雷：格子左下角的小鋸齒圖示；-1 是沒有
    mine(i) {
      const k = i < 0 ? '' : i + ',' + T[i][1];
      if (mineG.dataset.k === k) return;
      mineG.dataset.k = k; mineG.innerHTML = '';
      if (i >= 0) mk('g', { transform: `translate(${tiles[i].x + 50} ${tiles[i].y - lift(i) + (T[i][1] ? 62 : 82)})` }, mineG).innerHTML = SAW;
    },
    // 究級防護啟動：主堡上的盾牌閃爍三次
    shield(i) {
      const t = tiles[i];
      if (!t || !t.g || calm.matches) return;
      const e = mk('g', { transform: `translate(${t.x} ${t.y - lift(i)})` }, fx);
      e.innerHTML = `<g><polygon points="${inner(.98)}" fill="#8FE9FF" stroke="#111" stroke-width="8"/><path d="M50 18 82 30V58Q82 86 50 98Q18 86 18 58V30Z" fill="#fff" stroke="#111" stroke-width="7"/><path d="M34 57 46 70 68 42" fill="none" stroke="#111" stroke-width="9"/></g>`;
      e.firstChild.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: .15, offset: .3 }, { opacity: 1, offset: .45 }, { opacity: .15, offset: .62 }, { opacity: 1, offset: .76 }, { opacity: 0 }], 950).onfinish = () => e.remove();
      setTimeout(() => e.remove(), 1200);
    },
    // 雷擊：從畫面上方劈到這一格
    bolt(i) {
      const t = tiles[i];
      if (!t || calm.matches) return;
      const x = t.x + 50, y = t.y + 57.7 - lift(i), top = Y0 - 60, d = `M${x + 46} ${top}` + [1, 2, 3, 4, 5].map((n) => `L${(x + (n % 2 ? -30 : 34) * (1 - n / 7)).toFixed(0)} ${(top + (y - top) * n / 6).toFixed(0)}`).join('') + `L${x} ${y}`;
      const e = mk('g', { class: 'bolt' }, fx);
      mk('path', { d, stroke: '#111', 'stroke-width': 22 }, e); mk('path', { d, stroke: '#FFE100', 'stroke-width': 12 }, e); mk('path', { d, stroke: '#fff', 'stroke-width': 5 }, e);
      e.animate([{ opacity: 1 }, { opacity: .2, offset: .25 }, { opacity: 1, offset: .4 }, { opacity: 1, offset: .65 }, { opacity: 0 }], 560);
      setTimeout(() => e.remove(), 560);
      mapObj.hit(i, '#FFE100', true);
    },

    // 從己方相鄰格指向目標的流動箭頭；空降傘改畫拋物線。from 是 -1 時清除。
    aim(from, to, kind, color) {
      const s = from < 0 ? '' : [from, to, kind, lift(from), lift(to)].join();
      if (s === aimSig) return;
      aimSig = s;
      aimG.textContent = '';
      aimG.classList.toggle('arc', kind === 'drop');
      if (!s) return;
      const c = (i) => [tiles[i].x + 50, tiles[i].y + 57.7 - lift(i)], [ax, ay] = c(from), [bx, by] = c(to);
      let d, ang, ex, ey;
      if (kind === 'drop') {
        const len = Math.hypot(bx - ax, by - ay), f = (bx < ax ? -1 : 1) * (.45 + 60 / len); // 往上方那一側拱起
        const mx = (ax + bx) / 2 + (by - ay) * f, my = (ay + by) / 2 - (bx - ax) * f;
        ang = Math.atan2(by - my, bx - mx); ex = bx - Math.cos(ang) * 30; ey = by - Math.sin(ang) * 30;
        d = `M${ax} ${ay}Q${mx} ${my} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
      } else {
        ang = Math.atan2(by - ay, bx - ax); ex = bx - Math.cos(ang) * 32; ey = by - Math.sin(ang) * 32;
        d = `M${ax} ${ay}L${ex.toFixed(1)} ${ey.toFixed(1)}`;
      }
      for (const cl of ['a1', 'a2', 'a3']) mk('path', { class: cl, d }, aimG);
      aimG.children[1].style.stroke = color;
      mk('path', { class: 'ah', d: 'M24 0-8-20V20Z', transform: `translate(${ex.toFixed(1)} ${ey.toFixed(1)}) rotate(${(ang * 180 / Math.PI).toFixed(1)})` }, aimG);
      if (kind === 'drop' && !calm.matches) {
        const e = mk('g', {}, aimG);
        e.innerHTML = '<g transform="translate(-30 -44) scale(2.5)"><path d="M2 11Q12-4 22 11Z" fill="#fff" stroke="#111" stroke-width="2.4"/><path d="M4 11 12 21 20 11" fill="none" stroke="#111" stroke-width="2.4"/></g>';
        const a = mk('animateMotion', { dur: '1.5s', repeatCount: 'indefinite', path: d }, e);
        if (a.beginElement) a.beginElement();
      }
    },

    // 打擊回饋：目標格閃白，加上擴散圓環
    hit(i, color, big) {
      const t = tiles[i];
      if (!t || !t.e || calm.matches) return;
      t.e.querySelector('.fl').animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 0, offset: .4 }, { opacity: .7, offset: .55 }, { opacity: 0 }], 380);
      for (const [w, cl] of [[20, '#111'], [10, color]]) {
        const c = mk('circle', { r: 10, fill: 'none', stroke: cl, 'stroke-width': w }, mk('g', { transform: `translate(${t.x + 50} ${t.y + 57.7 - lift(i)})` }, fx));
        c.animate([{ transform: 'scale(1.8)', opacity: 1 }, { transform: `scale(${big ? 21 : 9.6})`, opacity: 0 }], { duration: big ? 620 : 460, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => c.parentNode.remove();
      }
    },

    // 漫畫字卡，同一格連續出現時往上錯開
    pop(text, color, i) {
      const now = Date.now();
      pops = pops.filter((p) => now - p.t < 700);
      const n = pops.filter((p) => p.i === i).length, [x, y] = i === undefined ? [50, 32] : mapObj.xy(i), e = document.createElement('div');
      pops.push({ t: now, i });
      e.className = 'pop'; e.textContent = text; e.style.color = color;
      e.style.left = Math.min(80, Math.max(20, x)) + '%'; e.style.top = Math.max(9, y - 7 - n * 11) + '%';
      box.append(e);
      if (!calm.matches) e.animate([{ transform: 'translate(-50%,-10%) scale(.3) rotate(-7deg)', opacity: 0 }, { transform: 'translate(-50%,-70%) scale(1.3) rotate(-7deg)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-60%) scale(1) rotate(-5deg)', opacity: 1, offset: .32 }, { transform: 'translate(-50%,-85%) scale(1) rotate(-5deg)', opacity: 1, offset: .82 }, { transform: 'translate(-50%,-130%) scale(.95) rotate(-5deg)', opacity: 0 }], { duration: 1200, delay: n * 140, fill: 'both' });
      setTimeout(() => e.remove(), 1200 + n * 140);
    }
  };
  mapObj.paint(g);
  return mapObj;
}
