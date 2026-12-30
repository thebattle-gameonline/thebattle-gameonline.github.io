// 音效：全部即時合成，沒有音檔。只負責聲音，不含規則。背景音樂在 music.js。
import { band } from './music.js';

// 三層音量：ui（點擊）最輕、mid（答題、佔領）中等、big（爆破、斷鏈、警報、倒數）最鮮明。

const semi = (f, n) => f * 2 ** (n / 12);

// 每個音效：層級、最短間隔（秒）、音量微調、同名時是否先停掉前一個、合成方法。
// k.tone 是音高，k.hiss 是噪音；t 是開始時間，d 是長度，v 是音量，f 是起點到終點的頻率。
const KIT = {
  click: { l: 'ui', gap: .045, v: 1.6, go(k) { // 微動開關：按下和彈回
    k.hiss({ d: .012, v: .5, type: 'highpass', f: [4200] }); k.tone({ w: 'square', f: [2900, 1700], d: .014, v: .16 });
    k.hiss({ t: .026, d: .008, v: .22, type: 'highpass', f: [5600] });
  } },
  ok: { l: 'mid', gap: .1, v: 1, go(k, combo = 1) { // 叮咚；連續答對每次升半音，最多升一個八度
    const f = semi(659.26, Math.min(12, Math.max(0, combo - 1)));
    k.bell(f, 0, .2, .5); k.bell(f * 1.5, .085, .34, .6);
    if (combo > 0 && combo % 3 === 0) [2, 2.52, 3].forEach((m, i) => { k.bell(f * m, .2 + i * .068, i === 2 ? .42 : .16, .55); k.tone({ w: 'square', t: .2 + i * .068, f: [f * m / 2], d: .07, v: .09 }); });
  } },
  bad: { l: 'mid', gap: .15, v: 1, go(k) { // 噗：往下滑的低音，加上抖動
    k.tone({ w: 'sawtooth', f: [235, 78], d: .42, v: .55, lp: [1100, 260], wob: [17, 16] }); k.tone({ w: 'triangle', f: [150, 58], d: .4, v: .5 });
    k.hiss({ d: .05, v: .25, type: 'lowpass', f: [700] });
  } },
  stamp: { l: 'mid', gap: .08, v: 1, go: (k) => stamp(k) },
  punch: { l: 'mid', gap: .09, v: 1, go(k) { // 悶敲加碎石
    k.tone({ w: 'triangle', f: [210, 52], d: .17, v: 1 }); k.hiss({ d: .035, v: .6, type: 'lowpass', f: [1700] });
    k.hiss({ t: .025, d: .17, v: .75, type: 'bandpass', f: [2600, 900], q: .8, grit: 1 });
  } },
  broke: { l: 'big', gap: .4, v: 1, go(k) { // 倒塌，再接失能警示
    k.tone({ w: 'triangle', f: [150, 34], d: .5, v: 1 }); k.tone({ w: 'triangle', t: .1, f: [115, 30], d: .4, v: .7 });
    k.hiss({ d: .5, v: .85, type: 'lowpass', f: [1900, 180], grit: 1 }); k.hiss({ d: .05, v: .6, type: 'lowpass', f: [3000] });
    k.tone({ w: 'square', t: .42, f: [760, 430], d: .16, v: .24, lp: [2600] }); k.tone({ w: 'square', t: .61, f: [520, 165], d: .34, v: .26, lp: [2400, 700] });
  } },
  supply: { l: 'big', gap: .4, v: 1.35, go(k) { // 跳電：滋，咻
    k.hiss({ d: .15, v: .8, type: 'highpass', f: [3200], trem: [62, 1] }); k.tone({ w: 'sawtooth', d: .13, f: [118], v: .4, lp: [2400] });
    k.tone({ w: 'sawtooth', t: .11, f: [3000, 62], d: .4, v: .5, lp: [5200, 380] }); k.hiss({ t: .11, d: .34, v: .5, type: 'bandpass', f: [5200, 300], q: 1.4 });
    k.hiss({ t: .32, d: .16, v: .5, type: 'highpass', f: [4200], grit: 1 });
  } },
  boom: { l: 'big', gap: .3, v: 1, mono: 1, go(k) { // 往下沉的重低音，加上帶顆粒的餘韻
    k.hiss({ d: .025, v: .9, type: 'lowpass', f: [5200] }); k.tone({ w: 'triangle', f: [190, 30], d: .6, v: 1.1 }); k.tone({ w: 'sawtooth', f: [120, 34], d: .26, v: .45, lp: [900, 160] });
    k.hiss({ t: .02, d: .22, v: .9, type: 'lowpass', f: [3000, 420] }); k.hiss({ t: .1, d: .46, v: 1, type: 'lowpass', f: [2100, 260], grit: 1 });
  } },
  drop: { l: 'mid', gap: .3, v: 1.15, go(k) { // 俯衝，落地
    k.hiss({ d: .3, a: .11, v: .8, type: 'bandpass', f: [3000, 420], q: 1.2 }); k.tone({ f: [980, 240], a: .1, d: .29, v: .2 });
    stamp(k, .29);
  } },
  shield: { l: 'mid', gap: .3, v: 1, go(k) { // 三音往上疊成和弦，加上微光
    [1046.5, 1318.5, 1568].forEach((f, i) => k.bell(f, i * .055, .62 - i * .055, .42));
    [3136, 4186].forEach((f, i) => k.tone({ t: .17 + i * .05, f: [f, f * 1.01], a: .04, d: .5, v: .08, trem: [11, .7] }));
  } },
  fog: { l: 'mid', gap: .3, v: .72, go(k) { // 噴漆罐，從左噴到右
    k.hiss({ d: .35, a: .018, hold: .22, v: .7, type: 'highpass', f: [3600], pan: [-.7, .7], trem: [31, .25] }); k.hiss({ d: .35, a: .018, hold: .2, v: .4, type: 'bandpass', f: [6200, 5000], q: 1.5, pan: [-.7, .7] });
  } },
  spray: { l: 'big', gap: .6, v: .8, go(k) { // 農藥：兩段長噴霧，再接往下掉的警示音
    [[0, .3], [.36, .62]].forEach(([t, d]) => { k.hiss({ t, d, a: .02, hold: d * .7, v: .8, type: 'highpass', f: [2600, 3400], pan: [-.5, .5], trem: [27, .3] }); k.hiss({ t, d, a: .02, hold: d * .6, v: .45, type: 'bandpass', f: [5600, 4200], q: 1.2 }); });
    [622, 466].forEach((f, i) => { k.tone({ w: 'square', t: .4 + i * .24, f: [f, f * .97], d: .2, hold: .13, v: .34, lp: [2400] }); k.tone({ w: 'triangle', t: .4 + i * .24, f: [f / 2], d: .2, hold: .13, v: .5 }); });
  } },
  scythe: { l: 'big', gap: 2, v: .95, mono: 1, go(k) { // 鐮刀出現：磨刀聲往上掃，接一記金屬長音和低鼓
    k.hiss({ d: .5, a: .4, v: .75, type: 'bandpass', f: [1200, 7600], q: 2.2, pan: [-.8, .6] }); k.tone({ w: 'triangle', t: .46, f: [150, 38], d: .8, v: 1.1 });
    [1244.5, 1864.7, 2637, 3951].forEach((f, i) => k.tone({ t: .46, f: [f, f * .995], d: 1.5 - i * .25, v: .3 - i * .055, trem: [7, .35] })); k.brass(155.56, .46, 1, .6, 1); k.brass(233.08, .46, 1, .4);
  } },
  snap: { l: 'big', gap: .4, v: 1, go(k) { // 踩到地雷：咔、嚓兩聲金屬咬合，再接悶響
    [[0, 2400], [.085, 1500]].forEach(([t, f]) => { k.hiss({ t, d: .045, v: 1, type: 'bandpass', f: [f * 1.6, f], q: 1.4 }); k.tone({ w: 'square', t, f: [f, f * .55], d: .06, v: .42, lp: [6000] }); });
    k.tone({ t: .085, f: [3140, 3100], d: .4, v: .16, trem: [38, .5] }); k.tone({ w: 'triangle', t: .09, f: [170, 40], d: .38, v: 1 }); k.hiss({ t: .1, d: .22, v: .5, type: 'lowpass', f: [2200, 300], grit: 1 });
  } },
  ward: { l: 'big', gap: .4, v: 1, go(k) { // 究級防護：鐵門落下，兩記金屬撞擊，再留下長長的餘音
    k.hiss({ d: .16, a: .12, v: .5, type: 'bandpass', f: [900, 5200], q: 2 });
    [[.14, 1], [.3, .7]].forEach(([t, g]) => {
      k.hiss({ t, d: .03, v: .9 * g, type: 'highpass', f: [3600] }); k.tone({ w: 'triangle', t, f: [190, 62], d: .22, v: .9 * g });
      [523, 1417, 2093, 2837, 4310].forEach((f, i) => k.tone({ w: i ? 'sine' : 'square', t, f: [f, f * .996], d: (1.15 - i * .16) * g, v: [.12, .34, .3, .22, .12][i] * g, trem: [9 + i * 4, .3] }));
    });
  } },
  trade: { l: 'big', gap: .6, v: 1, go(k) { // 領土互換：兩道風聲左右交錯，再一起落地
    [[-.9, .9], [.9, -.9]].forEach((p, i) => { k.hiss({ t: i * .07, d: .42, a: .2, v: .8, type: 'bandpass', f: i ? [4200, 700] : [700, 4200], q: 1.5, pan: p }); k.tone({ w: 'triangle', t: i * .07, f: i ? [880, 330] : [330, 880], a: .12, d: .4, v: .4, pan: p }); });
    stamp(k, .44); [784, 1174.7].forEach((f, i) => k.bell(f, .5 + i * .08, .5, .4));
  } },
  secret: { l: 'big', gap: 2, v: .9, mono: 1, go(k) { // 看秘密密令：抽出紙張，蓋章，再留下神祕的低鳴
    k.hiss({ d: .3, a: .14, v: .7, type: 'bandpass', f: [1400, 6200], q: 1.3, pan: [-.6, .3] }); stamp(k, .42);
    [196, 233.08, 293.66].forEach((f, i) => k.tone({ w: 'triangle', t: .55 + i * .16, f: [f], a: .03, d: 1.1 - i * .16, v: .42, trem: [6, .4] }));
  } },
  quest: { l: 'big', gap: .6, v: .9, go(k) { // 有人完成密令：蓋章後，往上跑的一串亮音
    stamp(k); [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => k.bell(f, .1 + i * .075, i === 3 ? .8 : .22, .55)); k.brass(392, .32, .55, .5); k.brass(587.33, .32, .55, .36);
  } },
  wrath: { l: 'big', gap: 2, v: 1.1, mono: 1, kill: 'horn', go(k) { // 觸怒天神：三道雷劈下，加上長長的悶雷
    [[0, 1], [.34, .7], [.92, 1.1]].forEach(([t, g]) => { k.hiss({ t, d: .1, v: g, type: 'highpass', f: [1600] }); k.hiss({ t: t + .05, d: .5, v: .8 * g, type: 'lowpass', f: [2600, 170], grit: 1 }); k.tone({ w: 'triangle', t, f: [170, 30], d: .6, v: 1.1 * g }); k.tone({ w: 'sawtooth', t, f: [4200, 150], d: .09, v: .4 * g }); });
    k.brass(77.78, .1, 2, .8, 1); k.brass(110, .1, 2, .5, 1); k.hiss({ t: 1.1, d: 1.7, v: .75, type: 'lowpass', f: [900, 90], grit: 1 });
  } },
  bless: { l: 'big', gap: 2, v: .95, mono: 1, kill: 'horn', go(k) { // 召喚天神：溫暖的和弦往上展開，星星叮叮落下
    [261.63, 329.63, 392, 523.25].forEach((f, i) => { k.tone({ w: 'triangle', t: i * .12, f: [f], a: .16, d: 2.3 - i * .1, hold: 1.1, v: .42 }); k.tone({ t: i * .12, f: [f * 2.003], a: .2, d: 2.1, v: .16, trem: [5, .4] }); });
    [1046.5, 1318.5, 1568, 2093, 1760, 2637, 2093, 3136].forEach((f, i) => k.bell(f, .3 + i * .15, .5, .26)); k.brass(523.25, .5, 1.3, .45); k.brass(783.99, .5, 1.3, .32);
  } },
  ready: { l: 'mid', gap: 1, v: .7, go(k) { // 可以埋地雷或互換領土：兩聲短短的上揚
    [659.3, 987.8].forEach((f, i) => k.tone({ w: 'triangle', t: i * .09, f: [f], d: .12, hold: .05, v: .55 }));
  } },
  reap: { l: 'big', gap: 1, v: 1, go(k) { // 收割：快速揮過，再落下
    k.hiss({ d: .24, a: .16, v: 1, type: 'bandpass', f: [900, 6800], q: 1.5, pan: [.9, -.9] }); k.tone({ w: 'sawtooth', t: .2, f: [3600, 900], d: .12, v: .25 });
    k.tone({ w: 'triangle', t: .22, f: [190, 40], d: .5, v: 1.1 }); k.hiss({ t: .22, d: .3, v: .6, type: 'lowpass', f: [2600, 300], grit: 1 }); [1568, 2093, 2637].forEach((f, i) => k.bell(f, .3 + i * .07, .6, .3));
  } },
  rush: { l: 'mid', gap: .3, v: 1, go(k) { // 逼、逼、逼
    [[1396, .085], [1046, .07], [740, .055]].forEach(([f, d], i) => k.tone({ w: 'square', t: i * .1, f: [f, f * .94], d, hold: d * .6, v: .36, lp: [4200] }));
  } },
  cut: { l: 'mid', gap: .2, v: 2.3, go(k) { // 兩張卡片滑走
    [[0, -.6, 1], [.095, .6, 1.25]].forEach(([t, p, m]) => { k.hiss({ t, d: .1, a: .025, v: .75, type: 'bandpass', f: [1900 * m, 6400 * m], q: 1.6, pan: [p, p * 1.4] }); k.tone({ t, f: [1300 * m, 3100 * m], a: .02, d: .085, v: .22, pan: [p, p] }); });
  } },
  warn: { l: 'mid', gap: .4, v: .55, go(k) { // 自己被干擾：等道具原音過後，補一聲嘟
    k.tone({ w: 'square', t: .36, f: [622], d: .15, hold: .1, v: .4, lp: [2600] }); k.tone({ t: .36, f: [622], d: .15, hold: .1, v: .4 });
  } },
  horn: { l: 'big', gap: 1, v: 1, mono: 1, go(k) { k.brass(196, 0, .25, .8); k.brass(261.63, .25, .62, 1); } },
  final: { l: 'big', gap: 1, v: 1.05, mono: 1, kill: 'horn', go(k) { // 約 3 秒：兩次急促號角，最後拉長並加上警報
    [[220, 329.63, 0], [246.94, 369.99, 1]].forEach(([a, b, t]) => { k.brass(a, t, .14, .8, 1); k.brass(a, t + .16, .14, .85, 1); k.brass(b, t + .32, .6, .95, 1); k.tone({ w: 'triangle', t: t + .32, f: [110, 52], d: .5, v: .9 }); });
    k.brass(440, 2, 1.05, .95, 1); k.brass(293.66, 2, 1.05, .6); k.tone({ w: 'triangle', t: 2, f: [98, 40], d: .9, v: 1 }); k.hiss({ t: 2, d: .9, v: .3, type: 'highpass', f: [5200] });
    k.tone({ w: 'sawtooth', t: .1, f: [330, 880], a: 1.6, d: 2.8, v: .16, lp: [900, 3200], wob: [5, 22] });
  } },
  dong: { l: 'big', gap: .5, v: 1.05, go(k) { // 開戰倒數 3、2、1 的大鼓
    k.tone({ w: 'triangle', f: [168, 47], d: .62, v: 1.1 }); k.tone({ f: [84, 42], d: .7, v: .7 }); k.hiss({ d: .045, v: .75, type: 'lowpass', f: [2100] }); k.hiss({ t: .02, d: .3, v: .2, type: 'bandpass', f: [420, 180], q: 1 });
  } },
  open: { l: 'big', gap: 2, v: 1, mono: 1, go(k) { // 開戰：鼓、銅鈸和三段上揚的號角
    k.brass(293.66, 0, .15, .8, 1); k.brass(293.66, .16, .13, .75, 1); k.brass(440, .31, .2, .9, 1); k.brass(587.33, .52, 1.05, 1, 1); k.brass(440, .52, 1.05, .55);
    [0, .16, .31, .52].forEach((t, i) => { k.tone({ w: 'triangle', t, f: [165, 46], d: i === 3 ? .7 : .22, v: 1 }); k.hiss({ t, d: .04, v: .5, type: 'lowpass', f: [1900] }); });
    k.hiss({ t: .52, d: 1.1, v: .42, type: 'highpass', f: [4600, 7000] });
  } },
  vs: { l: 'big', gap: 3, v: 1, mono: 1, go(k) { // 進場 3.5 秒：兩邊衝進來、撞擊，再用越來越密的鼓聲往上推
    k.hiss({ d: .55, a: .42, v: .6, type: 'bandpass', f: [500, 3600], q: 1.1, pan: [-1, 0] }); k.hiss({ d: .55, a: .42, v: .6, type: 'bandpass', f: [500, 3600], q: 1.1, pan: [1, 0] });
    k.tone({ w: 'triangle', t: .6, f: [185, 32], d: .75, v: 1.1 }); k.hiss({ t: .6, d: .4, v: .8, type: 'lowpass', f: [3200, 260], grit: 1 }); k.hiss({ t: .6, d: .9, v: .3, type: 'highpass', f: [5000] }); k.brass(146.83, .6, .7, .8, 1); k.brass(155.56, .6, .7, .4);
    k.tone({ w: 'sawtooth', t: 1.2, f: [146.83, 440], a: 2, d: 2.3, v: .22, lp: [500, 3400], trem: [11, .7] }); k.tone({ w: 'sawtooth', t: 1.2, f: [155.56, 466], a: 2, d: 2.3, v: .16, lp: [500, 3000] }); k.hiss({ t: 1.4, d: 2.1, a: 1.9, v: .3, type: 'highpass', f: [2400, 7000] });
    for (let t = 1.35, g = .34; t < 3.42; t += g, g = Math.max(.085, g * .84)) k.tone({ w: 'triangle', t, f: [150, 52], d: .16, v: .35 + (t - 1.35) * .25 });
  } },
  knock: { l: 'big', gap: .6, v: .8, go(k) { // 有人想加入：敲門兩聲，加一個清亮的鈴
    [0, .15].forEach((t) => { k.tone({ w: 'triangle', t, f: [330, 170], d: .09, v: .9 }); k.hiss({ t, d: .02, v: .4, type: 'lowpass', f: [2600] }); }); k.bell(880, .34, .34, .4); k.bell(1174.66, .44, .5, .45);
  } },
  charge: { l: 'big', gap: 2, v: .95, go(k) { // 雷擊前一秒的蓄力嗡鳴
    k.tone({ w: 'sawtooth', f: [620, 2900], a: .9, d: 1, v: .32, lp: [1800, 6500], trem: [46, .6] }); k.tone({ f: [1240, 5800], a: .92, d: 1, v: .22 });
  } },
  bolt: { l: 'big', gap: .1, v: 1, kill: 'charge', go(k) { // 尖銳的雷劈
    k.hiss({ d: .09, v: 1.1, type: 'highpass', f: [1700] }); k.tone({ w: 'sawtooth', f: [4600, 160], d: .1, v: .5 });
    k.hiss({ t: .06, d: .13, v: .9, type: 'highpass', f: [2300], grit: 1 }); k.hiss({ t: .04, d: .55, v: .8, type: 'lowpass', f: [2400, 160] }); k.tone({ w: 'triangle', t: .03, f: [140, 38], d: .4, v: .6 });
  } },
  tick: { l: 'big', gap: .5, v: .85, go(k) { k.tone({ w: 'triangle', f: [1760], d: .075, v: .8 }); k.tone({ w: 'square', f: [3520], d: .03, v: .14 }); } },
  rapid: { l: 'big', gap: .5, v: .72, go(k, s = 1) { // 最後 3 秒：滴滴滴，一秒比一秒更密、更高
    const n = [10, 8, 5][Math.min(3, Math.max(1, s)) - 1], f = [2489, 2093, 1760][Math.min(3, Math.max(1, s)) - 1];
    for (let i = 0; i < n; i++) { k.tone({ w: 'square', t: i / n, f: [f], d: .05, hold: .028, v: .34, lp: [6000] }); k.tone({ w: 'triangle', t: i / n, f: [f], d: .055, hold: .03, v: .6 }); }
  } },
  podium: { l: 'big', gap: 3, v: .85, mono: 1, go(k, n = 3) { // 頒獎：每上台一位敲一聲鼓，接小鼓滾奏，第一名登場時吹號
    const at = n > 1 ? 1.9 : .7, up = [392, 523.25, 659.26];
    if (n > 1) [.3, 1.1].forEach((t, i) => { k.tone({ w: 'triangle', t, f: [150, 46], d: .3, v: 1 }); k.bell(up[i], t, .4, .5); k.bell(up[i + 1], t + .1, .4, .45); });
    for (let t = at - (n > 1 ? .55 : .65), i = 0; t < at - .03; t += .055, i++) k.hiss({ t, d: .05, v: .16 + i * .045, type: 'bandpass', f: [2100], q: .7 });
    k.tone({ w: 'triangle', t: at, f: [170, 40], d: .45, v: 1.1 }); k.hiss({ t: at, d: 1.1, v: .4, type: 'highpass', f: [5200] });
    [[523.25, 0, .15], [523.25, .17, .1], [523.25, .28, .1], [783.99, .4, .85]].forEach(([f, t, d]) => { k.brass(f, at + t, d, .6); k.brass(f * .75, at + t, d, .32); });
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => k.bell(f, at + .55 + i * .09, .7, .26));
  } },
  win: { l: 'big', gap: 1, v: .75, mono: 1, go(k) { // 大三和弦往上跑，最後一音拉長
    [523.25, 659.26, 783.99, 1046.5].forEach((f, i) => { const d = i === 3 ? 1.1 : .16; k.bell(f, i * .1, d, .7); k.tone({ w: 'square', t: i * .1, f: [f], d: d * .8, hold: i === 3 ? .25 : .06, v: .16, lp: [3800] }); });
    [1318.5, 1568].forEach((f) => k.bell(f, .3, 1.1, .34)); [2093, 3136, 4186].forEach((f, i) => k.tone({ t: .42 + i * .08, f: [f], a: .03, d: .7, v: .06, trem: [13, .8] }));
  } },
  lose: { l: 'big', gap: 1, v: .42, mono: 1, go(k) { // 慢慢往下，最後俏皮地往上勾
    [392, 349.23, 311.13].forEach((f, i) => { k.tone({ w: 'triangle', t: i * .23, f: [f, f * .985], a: .015, d: .3, hold: .12, v: .7, lp: [1800] }); k.tone({ t: i * .23, f: [f / 2], d: .28, v: .3 }); });
    k.tone({ w: 'triangle', t: .69, f: [261.63, 254], a: .015, d: .56, hold: .3, v: .8, lp: [1700], wob: [6, 7] }); k.tone({ t: .69, f: [130.8], d: .5, v: .35 }); k.tone({ w: 'triangle', t: 1.27, f: [262, 392], a: .01, d: .14, v: .5 });
  } }
};
function stamp(k, t = 0) { // 木章：往下敲，再彈起來，尾端喀噠
  k.tone({ w: 'triangle', t, f: [250, 98], d: .06, v: .9 }); k.tone({ w: 'triangle', t: t + .045, f: [104, 215], d: .15, v: .85 }); k.hiss({ t, d: .025, v: .55, type: 'lowpass', f: [1500] });
  k.hiss({ t: t + .115, d: .014, v: .4, type: 'highpass', f: [3800] }); k.tone({ w: 'square', t: t + .115, f: [2100, 1500], d: .016, v: .14 }); k.hiss({ t: t + .15, d: .01, v: .2, type: 'highpass', f: [4600] });
}
const LEVEL = { ui: .16, mid: .4, big: .62 }, MUSIC = .165, MASTER = .82, // MASTER 是全部聲音的總音量，MUSIC 是背景音樂
  RANK = { ui: 0, mid: 1, big: 2 }, MAX = 12;

// synth 建立混音器；ctx 可以換成離線版，用來量測每個音效。
export function synth(ctx) {
  // 最後兩關防破音：先壓縮突然變大的聲音，再用平滑曲線保證不超過 0.95。
  const all = ctx.createGain(), sum = ctx.createGain(), comp = ctx.createDynamicsCompressor(), clip = ctx.createWaveShaper(), bus = {};
  Object.entries({ threshold: -12, knee: 8, ratio: 8, attack: .002, release: .16 }).forEach(([n, v]) => { comp[n].value = v; });
  clip.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1, a = Math.abs(x); return Math.sign(x) * (a < .7 ? a : .7 + .25 * Math.tanh((a - .7) / .25)); });
  sum.gain.value = .62; // 抵銷壓縮器自動加上的音量
  sum.connect(comp); comp.connect(clip); clip.connect(all); all.gain.value = MASTER; all.connect(ctx.destination);
  for (const l in LEVEL) { bus[l] = ctx.createGain(); bus[l].connect(sum); }
  const song = ctx.createGain(); song.gain.value = MUSIC; song.connect(clip); // 背景音樂走自己的線路，不經過壓縮器，音效再大聲也不會被壓小或中斷

  const make = (n, f) => { const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); f(d); return b; }, len = Math.round(ctx.sampleRate * 1.2);
  const white = make(len, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  const gritty = make(len, (d) => { let v = 0, g = 0, n = 0; for (let i = 0; i < d.length; i++) { if (--n < 0) { n = 20 + Math.random() * 420; g = Math.random() ** 2.2 * 1.6; } if (i % 3 === 0) v = Math.random() * 2 - 1; d[i] = v * g; } }); // 碎石：一粒一粒、大小不一

  const last = {};
  let live = [];
  const kill = (x, now) => { x.dead = true; x.g.gain.cancelScheduledValues(now); x.g.gain.setTargetAtTime(0, now, .012); x.src.forEach((s) => { try { s.stop(now + .07); } catch { /* 已經結束 */ } }); live = live.filter((y) => y !== x); };

  function play(name, arg, at) {
    const s = KIT[name], now = at === undefined ? ctx.currentTime : at;
    if (!s || now - (last[name] ?? -9) < s.gap) return false; // 防連打：同一個音效太密就略過
    if (live.length >= MAX) { // 同時太多聲音時，先停掉最不重要、最舊的
      const x = live.reduce((a, b) => RANK[b.l] < RANK[a.l] ? b : a);
      if (RANK[x.l] > RANK[s.l]) return false;
      kill(x, now);
    }
    last[name] = now;
    live.filter((x) => (s.mono && x.name === name) || (s.kill && x.name === s.kill)).forEach((x) => kill(x, now));
    const g = ctx.createGain(), me = { name, l: s.l, g, src: [], dead: false }, t0 = now + .004;
    g.gain.value = LEVEL[s.l] * s.v; g.connect(bus[s.l]);
    let end = 0, tail = null;
    const env = (o, v) => { // 音量曲線：快速起音、可選的平台、指數衰減
      const e = ctx.createGain(), t = t0 + (o.t || 0), a = o.a || .003, p = e.gain;
      p.setValueAtTime(.0001, t); p.exponentialRampToValueAtTime(v, t + a); if (o.hold) p.setValueAtTime(v, t + Math.max(a, o.hold));
      p.exponentialRampToValueAtTime(.002, t + Math.max(o.d, a + .004)); p.linearRampToValueAtTime(0, t + Math.max(o.d, a + .004) + .004);
      let out = e;
      if (o.trem) { const r = ctx.createGain(), w = ctx.createOscillator(), m = ctx.createGain(); r.gain.value = 1 - o.trem[1] / 2; w.frequency.value = o.trem[0]; m.gain.value = o.trem[1] / 2; w.connect(m); m.connect(r.gain); e.connect(r); run(w, o); out = r; }
      if (o.pan && ctx.createStereoPanner) { const n = ctx.createStereoPanner(), c = (x) => Math.max(-1, Math.min(1, x)); n.pan.setValueAtTime(c(o.pan[0]), t); n.pan.linearRampToValueAtTime(c(o.pan[1]), t + o.d); out.connect(n); out = n; }
      out.connect(g);
      return e;
    };
    const slide = (p, f, o) => { const t = t0 + (o.t || 0); p.setValueAtTime(f[0], t); if (f.length > 1) p.exponentialRampToValueAtTime(f[1], t + o.d); };
    const run = (n, o, off) => { const t = t0 + (o.t || 0), e = t + o.d + .02; if (off === undefined) n.start(t); else n.start(t, off); n.stop(e); me.src.push(n); if (e > end) { end = e; tail = n; } };
    const filt = (type, f, q, o) => { const n = ctx.createBiquadFilter(); n.type = type; n.Q.value = q || .7; slide(n.frequency, f, o); return n; };
    const k = {
      tone(o) {
        const n = ctx.createOscillator(); n.type = o.w || 'sine'; slide(n.frequency, o.f, o);
        if (o.wob) { const w = ctx.createOscillator(), m = ctx.createGain(); w.frequency.value = o.wob[0]; m.gain.value = o.wob[1]; w.connect(m); m.connect(n.frequency); run(w, o); }
        let out = n; if (o.lp) { const x = filt('lowpass', o.lp, .7, o); n.connect(x); out = x; }
        out.connect(env(o, o.v)); run(n, o);
      },
      hiss(o) { const n = ctx.createBufferSource(), x = filt(o.type, o.f, o.q, o); n.buffer = o.grit ? gritty : white; n.loop = true; n.connect(x); x.connect(env(o, o.v)); run(n, o, Math.random()); },
      bell(f, t, d, v) { k.tone({ w: 'triangle', t, f: [f], d, v }); k.tone({ t, f: [f * 2], d: d * .7, v: v * .34 }); k.tone({ t, f: [f * 3.01], d: d * .35, v: v * .14 }); },
      brass(f, t, d, v, low) { // 銅管：三個稍微走音的鋸齒波，濾波器先開後收
        for (const [m, c, w] of [[1, -7, .34], [1, 6, .34], [1.5, 2, .17], [.5, 0, low ? .5 : .26], ...(low ? [[.25, 0, .4]] : [])]) {
          const n = ctx.createOscillator(), x = ctx.createBiquadFilter(), a = t0 + t; n.type = 'sawtooth'; n.frequency.setValueAtTime(f * m * .97, a); n.frequency.exponentialRampToValueAtTime(f * m, a + .04); n.detune.value = c;
          x.type = 'lowpass'; x.Q.value = 1.1; x.frequency.setValueAtTime(380, a); x.frequency.exponentialRampToValueAtTime(low ? 3400 : 2700, a + .06); x.frequency.exponentialRampToValueAtTime(700, a + d);
          n.connect(x); x.connect(env({ t, d, a: .02, hold: d * .62 }, v * w)); run(n, { t, d });
        }
      }
    };
    s.go(k, arg);
    live.push(me);
    if (tail) tail.onended = () => { g.disconnect(); live = live.filter((x) => x !== me); };
    if (s.l === 'big') for (const l of ['ui', 'mid']) { const p = bus[l].gain; p.cancelScheduledValues(now); p.setTargetAtTime(.5, now, .012); p.setTargetAtTime(1, now + .32, .1); } // 重要音效響起時，其他聲音先讓開
    return true;
  }
  return { play, song, stop: () => { [...live].forEach((x) => kill(x, ctx.currentTime)); }, voices: () => live.length };
}
export const NAMES = Object.keys(KIT);

// createSound 給遊戲使用：手機要在第一次點擊後才能出聲，所以那時才建立。
export function createSound(muted, tune) {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, s = null, b = null, mode = '', left = () => 360;
  setInterval(() => { // 背景音樂：能出聲時才排下一小段
    if (!s || ctx.state !== 'running' || document.hidden) return;
    const m = muted || !tune ? '' : mode;
    try { if (m) b ??= band(ctx, s.song); if (b) b.pump(m, left()); } catch { /* 音樂失敗不影響遊戲 */ }
  }, 90);
  const wake = () => {
    if (muted || !AC || document.hidden) return null;
    try {
      if (!ctx) { ctx = new AC({ latencyHint: 'interactive' }); s = synth(ctx); }
      if (ctx.state !== 'running') return ctx.resume().catch(() => {});
    } catch { ctx = s = null; }
    return null;
  };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); } else wake(); });
  return {
    // 還不能出聲時直接略過，不會積著等一下一起響
    play(name, arg) { if (!muted && s && ctx.state === 'running' && !document.hidden) { try { s.play(name, arg); } catch { /* 聲音失敗不影響遊戲 */ } } },
    get muted() { return muted; },
    get tune() { return tune; },
    set tune(v) { tune = v; },
    music(m, f) { mode = m; if (f) left = f; }, // 空字串表示停止
    async mute(v) {
      muted = v;
      if (v) { if (s) { s.stop(); setTimeout(() => { if (muted && ctx) ctx.suspend().catch(() => {}); }, 90); } } else { await wake(); this.play('ok', 1); }
    }
  };
}
