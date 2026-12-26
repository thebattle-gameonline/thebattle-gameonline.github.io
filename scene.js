// 戰場景色：地圖後方的風景會隨時間、勢力、名次、戰況和系統事件改變。只負責畫面，不含規則。
const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };

const FLAGS = 12;
const CLOUD = 'M0 40H150Q168 40 168 26T148 12Q142 13 138 16 130-6 106-4 88-2 82 12 72 4 60 8 48 12 48 22 40 18 32 22 26 25 26 30 10 26 0 40Z';
// 遠方的城市：x、寬、高
const CITY = [[0, 52, 66], [56, 38, 104], [98, 58, 78], [160, 34, 134], [198, 50, 92], [252, 40, 58], [508, 44, 72], [556, 36, 122], [596, 56, 88], [656, 40, 146], [700, 48, 98], [752, 48, 70]];

export function createScene(box, colors) {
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
  [[178, 'b1'], [676, 'b2']].forEach(([x, c]) => { const g = mk('g', { transform: `translate(${x} 330)` }, beams); mk('path', { class: c, d: 'M-5 0-62-420H62L5 0Z' }, g); });
  // 黃金空投的運輸機
  const plane = mk('g', { class: 's-plane' }, svg);
  mk('path', { d: 'M0 22 26 12H96L128 0H142L132 18 142 34H128L104 28H26Z' }, plane); mk('path', { d: 'M56 14 84-14H98L84 14M56 26 78 48H92L84 26' }, plane);

  mk('path', { class: 's-far', d: 'M0 350 70 268 128 322 214 226 296 330 372 262 448 334 540 238 618 318 694 250 800 344V600H0Z' }, svg);
  mk('path', { class: 's-snow', d: 'M214 226 188 256 208 250 220 264 238 254 244 264ZM540 238 512 268 532 262 546 274 560 262 568 268Z' }, svg);
  const city = mk('g', { class: 's-city' }, svg), lit = mk('g', { class: 's-lit' }, svg);
  CITY.forEach(([x, w, h], n) => {
    mk('path', { d: `M${x} 420V${404 - h}H${x + w}V420Z` }, city);
    if (n % 3 === 1) mk('path', { class: 'mast', d: `M${x + w / 2} ${404 - h}v-26` }, city);
    for (let y = 416 - h; y < 384; y += 17) for (let q = 7; q < w - 9; q += 12) if ((x * 3 + y * 5 + q * 7) % 4 < 2) mk('path', { d: `M${x + q} ${y}h6v8h-6z` }, lit);
  });

  // 交戰越激烈，煙和火越多
  const war = mk('g', { class: 's-war' }, svg);
  [[90, 398, 'f1'], [716, 396, 'f1'], [236, 402, 'f2'], [574, 400, 'f2'], [30, 408, 'f3'], [662, 404, 'f3']].forEach(([x, y, c]) => {
    const g = mk('g', { class: c }, mk('g', { transform: `translate(${x} ${y}) scale(1.35)` }, war));
    mk('path', { class: 'smoke', d: 'M-8 0Q-34-36-12-66-40-96-10-130-30-166 8-196 44-170 26-138 52-108 24-74 42-34 12 0Z' }, g);
    mk('path', { class: 'fire', d: 'M-22 6Q-30-18-12-34-10-20-2-20-6-44 12-56 10-34 24-24 32-8 22 6Z' }, g);
  });

  mk('path', { class: 's-hill1', d: 'M0 418Q130 372 280 408T560 402T800 392V600H0Z' }, svg);
  const flags = [];
  for (let i = 0; i < FLAGS; i++) { // 山丘上的旗幟依領地比例換成各陣營的顏色
    const x = 24 + i * 68, y = 414 - 12 * Math.sin(i * 1.1), g = mk('g', { transform: `translate(${x} ${y.toFixed(1)})` }, svg);
    mk('path', { class: 'pole', d: 'M0 26V-44' }, g);
    flags.push(mk('path', { class: 'pennant', d: 'M0-44H40L30-30 40-16H0Z' }, g));
  }
  mk('path', { class: 's-hill2', d: 'M0 486Q170 436 380 478T800 456V600H0Z' }, svg);
  mk('path', { class: 's-road', d: 'M-10 566Q210 506 420 538T810 520' }, svg);
  mk('path', { class: 's-hill3', d: 'M0 566Q240 530 470 562T800 546V600H0Z' }, svg);

  const rain = mk('g', { class: 's-rain' }, svg);
  for (let i = 0; i < 44; i++) mk('path', { d: `M${(i * 97) % 860} ${(i * 53) % 600 - 40}l-12 34` }, rain);
  const storm = mk('g', { class: 's-storm' }, svg);
  [[-30, 0, 2], [220, -22, 2.3], [540, -6, 2.1]].forEach(([x, y, k]) => mk('path', { d: CLOUD, transform: `translate(${x} ${y}) scale(${k})` }, storm));
  const flash = mk('rect', { class: 's-flash', width: 800, height: 600 }, svg);

  let sig = '', flagSig = '';
  return {
    // s：left 剩餘毫秒、share 各玩家的格數、open 可走格數、rank 自己的名次、n 人數、heat 交戰程度 0～3、event 目前的系統事件
    update(s) {
      const u = Math.min(1, Math.max(0, 1 - s.left / 36e4)), sky = s.left <= 6e4 ? 'final' : u < .2 ? 'dawn' : u < .5 ? 'day' : u < .68 ? 'dusk' : 'night';
      const mood = s.n > 1 && s.rank === s.n - 1 && u > .08 ? ' rain' : s.rank === 0 ? ' clear' : '';
      const k = `scene ${sky} h${s.heat}${mood}${s.event ? ' e-' + s.event : ''}`;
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
