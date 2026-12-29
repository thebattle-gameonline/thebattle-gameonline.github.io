// 戰場景色：地圖後方的風景會隨時間、勢力、名次、戰況和系統事件改變。只負責畫面，不含規則。
const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };

const FLAGS = 12;
const CLOUD = 'M0 40H150Q168 40 168 26T148 12Q142 13 138 16 130-6 106-4 88-2 82 12 72 4 60 8 48 12 48 22 40 18 32 22 26 25 26 30 10 26 0 40Z';
// 遠方的城市：x、寬、高
const CITY = [[0, 52, 66], [56, 38, 104], [98, 58, 78], [160, 34, 134], [198, 50, 92], [252, 40, 58], [508, 44, 72], [556, 36, 122], [596, 56, 88], [656, 40, 146], [700, 48, 98], [752, 48, 70]];

// 五張地圖各有風景，都用同一組圖層名稱，時間、勢力和戰況的變化才會一致。place 記錄探照燈的位置和旗幟的底座。
const PLACE = [
  { beams: [[178, 330], [676, 330]], flag: (i) => 414 - 12 * Math.sin(i * 1.1) },
  { beams: [[92, 262], [716, 300]], flag: (i) => 446 + 9 * Math.sin(i * 1.7), foot: 'M-19 22H19L12 36H-12Z' },
  { beams: [[120, 300], [690, 262]], flag: (i) => 428 + 14 * Math.sin(i * 1.4), foot: 'M-20 22H20L9 34 2 46-8 35Z' },
  { beams: [[150, 300], [650, 300]], flag: (i) => 424 + 8 * Math.sin(i * 1.3), foot: 'M-15 20H15V34H-15Z' },
  { beams: [[196, 300], [604, 280]], flag: (i) => 430 + 16 * Math.sin(i * 1.9), foot: 'M-20 34-6 20H8L20 34Z' }
];
const pine = (x, y, s) => `M${x} ${y - 46 * s}L${x + 15 * s} ${y - 20 * s}H${x + 8 * s}L${x + 20 * s} ${y}H${x - 20 * s}L${x - 8 * s} ${y - 20 * s}H${x - 15 * s}Z`; // 松樹
const wave = (y, w, a) => { let d = `M-20 ${y}`; for (let x = -20; x < 820; x += w) d += `q${w / 2} ${-a} ${w} 0`; return d; }; // 一排浪頭
const puffs = (y, r, k) => { let d = `M-40 ${y}`; for (let x = -40, i = 0; x < 840; i++) { const w = r * (1.3 + .5 * Math.sin(i * k)); d += `q${w / 2} ${-w * .8} ${w} 0`; x += w; } return d + 'V640H-40Z'; }; // 一層雲海
const isle = (x, y, w, h) => `M${x - w} ${y}Q${x - w * .5} ${y - h * .16} ${x} ${y - h * .1}T${x + w} ${y}L${x + w * .62} ${y + h * .34} ${x + w * .3} ${y + h * .5} ${x + w * .06} ${y + h} ${x - w * .28} ${y + h * .56} ${x - w * .66} ${y + h * .36}Z`;
const LAND = [
  null,
  { // 雙島斷橋：海面、燈塔、斷掉的大橋
    back(svg) {
      mk('path', { class: 's-far', d: 'M-10 384Q50 292 118 318T262 384ZM520 384Q590 306 660 330T812 366V384Z' }, svg);
      const c = mk('g', { class: 's-city' }, svg), lit = mk('g', { class: 's-lit' }, svg);
      mk('path', { d: 'M286 384V262H302V384M286 292H302M494 384V250H510V384M494 284H510M640 384V268H656V384M640 298H656' }, c); // 橋塔
      mk('path', { d: 'M206 330H352L344 344H206ZM440 344 452 330H812V344Z' }, c);
      mk('path', { class: 'mast', d: 'M214 330 294 264 346 326M448 330 502 252 574 328 648 270 730 328' }, c);
      mk('path', { d: 'M62 384 74 280H110L122 384ZM68 280H116V268H68ZM76 268V246H108V268ZM72 246 92 228 112 246Z' }, c); // 燈塔
      mk('path', { class: 'stripe', d: 'M71 306H113L116 330H68ZM65 354H119L122 380H62Z' }, c);
      mk('path', { d: 'M80 250H104V264H80Z' }, lit);
      for (let i = 0; i < 9; i++) mk('path', { d: `M${470 + i * 37} 334h7v6h-7z` }, lit);
    },
    front(svg) {
      mk('path', { class: 's-hill1', d: wave(384, 42, 10) + 'V640H-20Z' }, svg);
      const s = mk('g', { class: 's-wave' }, svg);
      [[60, 408], [240, 418], [430, 406], [600, 420], [740, 408]].forEach(([x, y]) => mk('path', { d: `M${x} ${y}q14-8 28 0t28 0` }, s));
    },
    near(svg) {
      mk('path', { class: 's-hill2', d: wave(492, 58, 15) + 'V640H-20Z' }, svg);
      const s = mk('g', { class: 's-wave' }, svg);
      [[20, 524], [180, 534], [350, 520], [520, 536], [690, 522]].forEach(([x, y]) => mk('path', { d: `M${x} ${y}q17-10 34 0t34 0` }, s));
      mk('path', { class: 's-hill3', d: wave(560, 74, 19) + 'V640H-20Z' }, svg);
    }
  },
  { // 環形空島：雲海、浮島、瀑布、熱氣球
    back(svg) {
      const b = mk('g', { class: 's-balloon' }, svg);
      [[226, 150, 1, 0], [604, 96, .8, 1]].forEach(([x, y, k, c]) => { const g = mk('g', {}, mk('g', { transform: `translate(${x} ${y}) scale(${k})` }, b)); mk('path', { class: 'bag' + c, d: 'M0-52Q46-52 46-10 46 18 12 44H-12Q-46 18-46-10-46-52 0-52Z' }, g); mk('path', { class: 'rib', d: 'M0-52Q-22-10-8 44M0-52Q22-10 8 44M-10 44-8 58M10 44 8 58' }, g); mk('path', { class: 'bag1', d: 'M-10 58H10V72H-10Z' }, g); });
      mk('path', { class: 's-far', d: isle(400, 236, 74, 96) + isle(262, 322, 46, 62) + isle(560, 330, 52, 70) }, svg);
      const f = mk('g', { class: 's-fall' }, svg);
      mk('path', { d: 'M176 334V452H196V336ZM632 298V440H650V300Z' }, f);
      mk('path', { class: 's-hill0', d: isle(120, 330, 134, 150) + isle(694, 294, 126, 158) }, svg);
      const c = mk('g', { class: 's-city' }, svg), lit = mk('g', { class: 's-lit' }, svg);
      [[60, 312, 24, 44], [92, 308, 34, 92], [136, 308, 26, 58], [640, 276, 26, 54], [674, 272, 34, 104], [718, 274, 28, 66], [386, 226, 26, 44]].forEach(([x, y, w, h]) => {
        mk('path', { d: `M${x} ${y}V${y - h}L${x + w / 2} ${y - h - w * .9} ${x + w} ${y - h}V${y}Z` }, c);
        for (let q = y - h + 8; q < y - 12; q += 18) mk('path', { d: `M${x + w / 2 - 4} ${q}h8v10h-8z` }, lit);
      });
    },
    front(svg) { mk('path', { class: 's-hill1', d: puffs(438, 62, 1.7) }, svg); },
    near(svg) { mk('path', { class: 's-hill2', d: puffs(506, 84, 1.3) }, svg); mk('path', { class: 's-hill3', d: puffs(566, 104, 1.9) }, svg); }
  },
  { // 金幣王國：黃金城堡和金幣堆
    back(svg) {
      mk('path', { class: 's-far', d: 'M0 372Q90 300 190 340T400 318 620 338 800 306V600H0Z' }, svg);
      const c = mk('g', { class: 's-city' }, svg), r = mk('g', { class: 's-roof' }, svg), lit = mk('g', { class: 's-lit' }, svg);
      const keep = (x, w, h) => { let d = `M${x} 420V${420 - h}`; for (let i = 0; i < 5; i++) d += `h${w / 9}${i < 4 ? `v9h${w / 9}v-9` : ''}`; mk('path', { d: d + 'V420Z' }, c); };
      keep(40, 330, 74); keep(470, 300, 74);
      [[56, 44, 150], [118, 56, 214], [196, 40, 128], [262, 50, 176], [330, 38, 112], [486, 40, 122], [544, 52, 188], [618, 60, 232], [700, 44, 146]].forEach(([x, w, h]) => {
        mk('path', { d: `M${x} 420V${420 - h}H${x + w}V420Z` }, c);
        mk('path', { d: `M${x - 7} ${420 - h}L${x + w / 2} ${420 - h - w * 1.25} ${x + w + 7} ${420 - h}Z` }, r);
        for (let y = 436 - h; y < 340; y += 30) mk('path', { d: `M${x + w / 2 - 5} ${y + 14}v-9q5-7 10 0v9z` }, lit);
      });
    },
    front(svg) { mk('path', { class: 's-hill1', d: 'M0 424Q160 392 330 414T640 406 800 416V600H0Z' }, svg); },
    near(svg) {
      mk('path', { class: 's-hill2', d: 'M0 490Q190 446 400 482T800 466V600H0Z' }, svg);
      const g = mk('g', { class: 's-coin' }, svg);
      [[84, 512, 5], [250, 498, 3], [548, 496, 4], [716, 508, 6]].forEach(([x, y, n]) => { for (let i = 0; i < n; i++) mk('ellipse', { cx: x + (i % 2 ? 4 : -3), cy: y - i * 9, rx: 26, ry: 9 }, g); mk('ellipse', { cx: x + 46, cy: y + 5, rx: 22, ry: 8 }, g); });
      mk('path', { class: 's-hill3', d: 'M0 560Q240 526 470 556T800 540V600H0Z' }, svg);
    }
  },
  { // 橫斷山脈：層層雪山和松樹林
    back(svg) {
      mk('path', { class: 's-far', d: 'M0 330 82 214 140 284 238 138 330 282 402 196 474 286 580 116 688 270 742 206 800 286V600H0Z' }, svg);
      mk('path', { class: 's-cap', d: 'M238 138 196 201 220 194 236 214 254 192 281 206ZM580 116 535 180 562 172 580 196 600 170 625 182ZM402 196 378 224 398 220 412 232 426 226ZM82 214 60 246 80 240 94 252 108 246Z' }, svg);
      mk('path', { class: 's-hill0', d: 'M-10 420 96 286 168 366 300 250 424 388 520 292 604 372 706 262 810 392V600H-10Z' }, svg);
      mk('path', { class: 's-cap', d: 'M300 250 258 287 282 284 300 304 320 284 336 290ZM706 262 672 299 694 295 710 312 726 294 736 300ZM96 286 70 319 92 314 104 326 124 318Z' }, svg);
      const c = mk('g', { class: 's-city' }, svg), lit = mk('g', { class: 's-lit' }, svg);
      [[208, 376], [448, 384], [640, 380]].forEach(([x, y]) => { mk('path', { d: `M${x} ${y + 40}V${y}H${x + 46}V${y + 40}ZM${x - 9} ${y}L${x + 23} ${y - 28} ${x + 55} ${y}Z` }, c); mk('path', { d: `M${x + 17} ${y + 10}h12v12h-12z` }, lit); });
    },
    front(svg) {
      mk('path', { class: 's-hill1', d: 'M0 420Q120 384 260 410T560 404 800 412V600H0Z' }, svg);
      mk('path', { class: 's-pine', d: [[64, 418, 1], [104, 412, .8], [330, 420, .9], [372, 416, 1.1], [590, 414, 1], [748, 416, 1.1]].map((a) => pine(...a)).join('') }, svg);
    },
    near(svg) {
      mk('path', { class: 's-hill2', d: 'M0 496Q180 450 380 486T800 462V600H0Z' }, svg);
      mk('path', { class: 's-pine', d: [[30, 512, 1.7], [146, 492, 1.4], [470, 502, 1.5], [664, 488, 1.4], [772, 494, 1.8]].map((a) => pine(...a)).join('') }, svg);
      mk('path', { class: 's-hill3', d: 'M0 566Q240 532 470 560T800 546V600H0Z' }, svg);
    }
  }
];

// kind 是地圖編號，total 是一局的毫秒數
export function createScene(box, colors, kind = 0, total = 36e4) {
  const place = PLACE[kind], land = LAND[kind];
  const old = box.querySelector('.scene'); if (old) old.remove();
  const svg = mk('svg', { class: 'scene', viewBox: '0 0 800 600', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
  box.prepend(svg);
  mk('rect', { class: 's-sky1', width: 800, height: 600 }, svg);
  mk('path', { class: 's-sky2', d: 'M0 190Q200 150 400 186T800 170V600H0Z' }, svg);
  mk('path', { class: 's-sky3', d: 'M0 300Q220 262 430 296T800 280V600H0Z' }, svg);
  const stars = mk('g', { class: 's-stars' }, svg);
  for (let i = 0; i < 34; i++) mk('path', { d: `M${(i * 137) % 800} ${(i * 71) % 250}h${3 + i % 3}` }, stars);

  const sun = mk('g', { class: 's-sun' }, svg), rays = mk('g', { class: 's-rays' }, sun);
  for (let a = 0; a < 360; a += 30) mk('path', { d: 'M0-58V-80', transform: `rotate(${a})` }, rays);
  mk('circle', { class: 's-disc', r: 42 }, sun); mk('circle', { class: 's-moon', cx: 17, cy: -11, r: 34 }, sun);

  const clouds = mk('g', { class: 's-clouds' }, svg);
  [[40, 60, 1, 'c1'], [470, 34, 1.25, 'c2'], [250, 130, .8, 'c3'], [640, 150, .9, 'c1']].forEach(([x, y, k, c]) => { const g = mk('g', { transform: `translate(${x} ${y}) scale(${k})` }, clouds); mk('path', { class: c, d: CLOUD }, g); });

  // 懸賞的探照燈，從城市往天空掃
  const beams = mk('g', { class: 's-beams' }, svg);
  place.beams.forEach(([x, y], i) => { const c = 'b' + (i + 1), g = mk('g', { transform: `translate(${x} ${y})` }, beams); mk('path', { class: c, d: 'M-5 0-62-420H62L5 0Z' }, g); });
  // 黃金空投的運輸機
  const plane = mk('g', { class: 's-plane' }, svg);
  mk('path', { d: 'M0 22 26 12H96L128 0H142L132 18 142 34H128L104 28H26Z' }, plane); mk('path', { d: 'M56 14 84-14H98L84 14M56 26 78 48H92L84 26' }, plane);

  if (land) land.back(svg); else {
    mk('path', { class: 's-far', d: 'M0 350 70 268 128 322 214 226 296 330 372 262 448 334 540 238 618 318 694 250 800 344V600H0Z' }, svg);
    mk('path', { class: 's-snow', d: 'M214 226 188 256 208 250 220 264 238 254 244 264ZM540 238 512 268 532 262 546 274 560 262 568 268Z' }, svg);
    const city = mk('g', { class: 's-city' }, svg), lit = mk('g', { class: 's-lit' }, svg);
    CITY.forEach(([x, w, h], n) => {
      mk('path', { d: `M${x} 420V${404 - h}H${x + w}V420Z` }, city);
      if (n % 3 === 1) mk('path', { class: 'mast', d: `M${x + w / 2} ${404 - h}v-26` }, city);
      for (let y = 416 - h; y < 384; y += 17) for (let q = 7; q < w - 9; q += 12) if ((x * 3 + y * 5 + q * 7) % 4 < 2) mk('path', { d: `M${x + q} ${y}h6v8h-6z` }, lit);
    });
  }

  // 交戰越激烈，煙和火越多
  const war = mk('g', { class: 's-war' }, svg);
  [[90, 398, 'f1'], [716, 396, 'f1'], [236, 402, 'f2'], [574, 400, 'f2'], [30, 408, 'f3'], [662, 404, 'f3']].forEach(([x, y, c]) => {
    const g = mk('g', { class: c }, mk('g', { transform: `translate(${x} ${y}) scale(1.35)` }, war));
    mk('path', { class: 'smoke', d: 'M-8 0Q-34-36-12-66-40-96-10-130-30-166 8-196 44-170 26-138 52-108 24-74 42-34 12 0Z' }, g);
    mk('path', { class: 'fire', d: 'M-22 6Q-30-18-12-34-10-20-2-20-6-44 12-56 10-34 24-24 32-8 22 6Z' }, g);
  });

  if (land) land.front(svg); else mk('path', { class: 's-hill1', d: 'M0 418Q130 372 280 408T560 402T800 392V600H0Z' }, svg);
  const flags = [];
  for (let i = 0; i < FLAGS; i++) { // 山丘上的旗幟依領地比例換成各陣營的顏色
    const x = 24 + i * 68, y = place.flag(i), g = mk('g', { transform: `translate(${x} ${y.toFixed(1)})` }, svg);
    if (place.foot) mk('path', { class: 'foot', d: place.foot }, g);
    mk('path', { class: 'pole', d: 'M0 26V-44' }, g);
    flags.push(mk('path', { class: 'pennant', d: 'M0-44H40L30-30 40-16H0Z' }, g));
  }
  if (land) land.near(svg); else {
    mk('path', { class: 's-hill2', d: 'M0 486Q170 436 380 478T800 456V600H0Z' }, svg);
    mk('path', { class: 's-road', d: 'M-10 566Q210 506 420 538T810 520' }, svg);
    mk('path', { class: 's-hill3', d: 'M0 566Q240 530 470 562T800 546V600H0Z' }, svg);
  }

  const rain = mk('g', { class: 's-rain' }, svg);
  for (const m of [0, 1]) { let d = ''; for (let i = 0; i < 44; i++) if ((i % 3 === 2) === !!m) d += `M${(i * 97) % 860} ${(i * 53) % 600 - 40}l-12 34`; mk('path', { d }, rain); } // 同速度的雨滴合成一條線，手機才不會卡
  const storm = mk('g', { class: 's-storm' }, svg);
  [[-30, 0, 2], [220, -22, 2.3], [540, -6, 2.1]].forEach(([x, y, k]) => mk('path', { d: CLOUD, transform: `translate(${x} ${y}) scale(${k})` }, storm));
  mk('rect', { class: 's-dim', width: 800, height: 600 }, svg);
  const flash = mk('rect', { class: 's-flash', width: 800, height: 600 }, svg);

  let sig = '', flagSig = '';
  return {
    // s：left 剩餘毫秒、share 各玩家的格數、open 可走格數、rank 自己的名次、n 人數、heat 交戰程度 0～3、event 目前的系統事件
    update(s) {
      const u = Math.min(1, Math.max(0, 1 - s.left / total)), sky = s.left <= 6e4 ? 'final' : u < .2 ? 'dawn' : u < .5 ? 'day' : u < .68 ? 'dusk' : 'night';
      const mood = s.n > 1 && s.rank === s.n - 1 && u > .08 ? ' rain' : s.rank === 0 ? ' clear' : '';
      const k = `scene k${kind} ${sky} h${s.heat}${mood}${s.event ? ' e-' + s.event : ''}`;
      if (k !== sig) { sig = k; svg.setAttribute('class', k); }
      const v = sky === 'night' || sky === 'final' ? (u - .68) / .32 : u / .68; // 太陽落下後換成月亮升起
      sun.style.transform = `translate(${(70 + 660 * v).toFixed(0)}px,${(250 - 190 * Math.sin(Math.PI * v)).toFixed(0)}px)`;
      const f = s.share.join() + s.open;
      if (f === flagSig) return;
      flagSig = f;
      const own = []; // 依比例分配旗幟，剩下的是中立的灰旗
      s.share.forEach((c, p) => { for (let i = Math.round(c / s.open * FLAGS) || (c ? 1 : 0); i > 0; i--) own.push(p); });
      flags.forEach((e, i) => { const p = own[i]; e.style.fill = p === undefined ? '#9AA0A8' : colors[p]; e.classList.toggle('mute', p === undefined); });
    },
    // 雷擊時天空閃一下
    flash() { if (!matchMedia('(prefers-reduced-motion:reduce)').matches) flash.animate([{ opacity: .6 }, { opacity: 0 }], 420); }
  };
}
