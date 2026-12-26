// 背景音樂：全部即時合成，沒有音檔。lobby 大廳、room 等待房間、battle 對戰。
// 對戰音樂會隨剩餘時間加快，並一層一層加上樂器；數值集中在 SONG 和 battle()。

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const AHEAD = .8; // 預先排好多久的音，單位是秒；畫面忙碌時音樂才不會斷

// 旋律格式：每小節一串 [第幾步, 音高, 長度]，一小節 16 步。
const SONG = {
  lobby: {
    root: [48, 43, 45, 41, 48, 43, 41, 43], chord: [[60, 64, 67], [59, 62, 67], [60, 64, 69], [60, 65, 69], [60, 64, 67], [59, 62, 67], [60, 65, 69], [59, 62, 65]],
    tune: [[[0, 76, 3], [3, 79, 3], [6, 84, 5], [12, 79, 4]], [[0, 74, 3], [3, 79, 3], [6, 83, 7]], [[0, 76, 3], [3, 81, 3], [6, 84, 5], [12, 81, 4]], [[0, 77, 3], [3, 81, 3], [6, 79, 9]],
      [[0, 76, 3], [3, 79, 3], [6, 84, 5], [12, 79, 4]], [[0, 74, 3], [3, 79, 3], [6, 86, 5], [12, 83, 4]], [[0, 84, 4], [4, 81, 4], [8, 79, 4], [12, 77, 4]], [[0, 74, 4], [4, 77, 4], [8, 74, 4], [12, 71, 4]]]
  },
  battle: {
    root: [38, 38, 34, 36, 38, 31, 34, 33], chord: [[62, 65, 69], [62, 65, 69], [62, 65, 70], [60, 64, 67], [62, 65, 69], [62, 67, 70], [62, 65, 70], [61, 64, 69]],
    tune: [[[0, 62, 6], [6, 65, 2], [8, 69, 8]], [[0, 67, 4], [4, 65, 4], [8, 64, 4], [12, 62, 4]], [[0, 70, 6], [6, 69, 2], [8, 65, 8]], [[0, 67, 6], [6, 64, 2], [8, 72, 8]],
      [[0, 74, 6], [6, 72, 2], [8, 69, 8]], [[0, 70, 4], [4, 69, 4], [8, 67, 4], [12, 65, 4]], [[0, 65, 6], [6, 67, 2], [8, 70, 8]], [[0, 69, 8], [8, 73, 8]]]
  }
};
SONG.room = SONG.lobby;

// battle 依剩餘秒數決定速度和層數：1 低音和戰鼓、2 加小鼓與弦樂、3 加銅管旋律、4 決戰。
export const battle = (left) => {
  const p = Math.min(1, Math.max(0, 1 - left / 360));
  return left > 60 ? { bpm: 108 + 33.6 * p, level: left > 285 ? 1 : left > 195 ? 2 : 3 } : { bpm: 137 + 9 * (1 - Math.max(0, left) / 60), level: 4 };
};

// band 是演奏者；ctx 可以換成離線版，用來量測。
export function band(ctx, out) {
  const rate = ctx.sampleRate, buf = (sec, f) => { const b = ctx.createBuffer(1, Math.ceil(rate * sec), rate), d = b.getChannelData(0); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; d[i] = f(t, (h) => { ph += h / rate; return Math.sin(ph * 6.2832); }) * Math.min(1, (sec - t) * 80); } return b; };
  const rnd = () => Math.random() * 2 - 1;
  let lo = 0, hi = 0;
  const low = (x, k) => (lo += (x - lo) * k), high = (x) => { const y = x - hi; hi = x; return y; };
  const D = { // 鼓組先算好，演奏時只要播放，手機才不會吃力
    taiko: buf(.62, (t, s) => s(46 + 92 * Math.exp(-t * 26)) * Math.exp(-t * 7.5) + low(rnd(), .22) * Math.exp(-t * 42) * .9),
    tom: buf(.34, (t, s) => s(96 + 120 * Math.exp(-t * 30)) * Math.exp(-t * 13) + low(rnd(), .3) * Math.exp(-t * 60) * .5),
    snare: buf(.2, (t, s) => high(rnd()) * .55 * Math.exp(-t * 26) + s(190) * Math.exp(-t * 38) * .5),
    hat: buf(.06, (t) => high(rnd()) * .5 * Math.exp(-t * 80)),
    crash: buf(1.5, (t) => high(rnd()) * .5 * Math.exp(-t * 3.4)),
    kick: buf(.24, (t, s) => s(52 + 88 * Math.exp(-t * 40)) * Math.exp(-t * 15)),
    clap: buf(.13, (t) => high(rnd()) * .5 * (Math.exp(-t * 45) + (t > .014 ? Math.exp(-(t - .014) * 45) : 0)))
  };
  let run = null;

  function begin(mode, at) {
    const g = ctx.createGain(), f = (type, hz0, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz0; n.Q.value = q || .7; n.connect(g); return n; };
    g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(1, at + (mode === 'battle' ? .15 : 1.2)); g.connect(out);
    return { mode, g, bass: f('lowpass', mode === 'battle' ? 460 : 620, 1.2), pad: f('lowpass', 2100), lead: f('lowpass', mode === 'battle' ? 1900 : 3200), dry: g, next: at + .03, step: 0 };
  }
  const drum = (r, name, t, v) => { const n = ctx.createBufferSource(), e = ctx.createGain(); n.buffer = D[name]; e.gain.value = v; n.connect(e); e.connect(r.dry); n.start(t); };
  const note = (r, to, w, m, t, d, v, det) => { // 一個音：起音快、尾端收乾淨
    const n = ctx.createOscillator(), e = ctx.createGain(), p = e.gain;
    n.type = w; n.frequency.value = hz(m); if (det) n.detune.value = det;
    p.setValueAtTime(.0001, t); p.linearRampToValueAtTime(v, t + .008); p.setValueAtTime(v, t + d * .45); p.linearRampToValueAtTime(.0001, t + d);
    n.connect(e); e.connect(r[to]); n.start(t); n.stop(t + d + .02);
  };

  const hold = (r, m, t, d, v) => { // 長音：和下一個長音重疊一點，中間不留空白
    for (const c of [-7, 6]) {
      const n = ctx.createOscillator(), e = ctx.createGain(), p = e.gain; n.type = 'sawtooth'; n.frequency.value = hz(m); n.detune.value = c;
      p.setValueAtTime(.0001, t); p.linearRampToValueAtTime(v, t + .18); p.setValueAtTime(v, t + d); p.linearRampToValueAtTime(.0001, t + d + .22);
      n.connect(e); e.connect(r.pad); n.start(t); n.stop(t + d + .25);
    }
  };

  function bar(r, t, left) { // 排好一步（十六分音符），回傳這一步的長度
    const S = SONG[r.mode], k = r.step % 16, b = Math.floor(r.step / 16) % 8, root = S.root[b], ch = S.chord[b], first = r.step < 128;
    if (r.mode === 'battle') {
      const { bpm, level: L } = battle(left), d = 15 / bpm, up = L === 4 ? 2 : 0;
      r.bass.frequency.setValueAtTime(380 + 130 * L, t);
      if (k === 0) { hold(r, root + 12 + up, t, d * 16, .07); for (const m of ch) hold(r, m + up, t, d * 16, .034); } // 弦樂長音從頭鋪到尾
      if (k % 4 !== 1) { const oct = k === 14 || (L > 2 && k % 4 === 3) ? 12 : 0; note(r, 'bass', 'sawtooth', root + up + oct, t, d * (k % 4 ? .85 : 1.5), k % 4 ? .34 : .46); } // 馬蹄節奏的低音
      const T = L < 3 ? [1, 0, 0, .45, 0, 0, .8, 0, .9, 0, 0, .5, 0, 0, .7, .4] : [1, 0, .4, .6, 0, 0, .9, .4, 1, 0, .5, .6, .7, 0, .9, .6];
      if (T[k]) drum(r, 'taiko', t, T[k] * .62);
      if (b % 4 === 3 && k > 11) drum(r, 'tom', t, .3 + k * .025); // 每四小節一段過門
      if (L > 1) {
        drum(r, 'snare', t, k % 8 === 4 ? .5 : k % 2 ? .1 : .17);
        note(r, 'pad', 'sawtooth', ch[[0, 1, 2, 1][k % 4]] + 12 + up, t, d * .8, .055);
      }
      if (L > 2) {
        drum(r, 'hat', t, k % 4 === 2 ? .3 : .13);
        for (const [s, m, n] of S.tune[b]) if (s === k) for (const c of [-6, 7]) note(r, 'lead', 'sawtooth', m + up, t, d * n * .92, .1, c);
      } else for (const [s, m, n] of S.tune[b]) if (s === k) note(r, 'lead', 'triangle', m + up, t, d * n * .9, .16);
      if (L > 3) { if (k % 4 === 0) drum(r, 'kick', t, .55); if (k % 2 === 0) note(r, 'pad', 'square', ch[2] + 24 + (k % 4 ? 1 : 0), t, d * .7, .028); } // 半音顫動，增加壓迫感
      if (k === 0 && b % 4 === 0) drum(r, 'crash', t, L > 2 ? .34 : .2);
      return d;
    }
    const room = r.mode === 'room', d = 15 / (room ? 122 : 108), sw = k % 2 ? d * .14 : 0, u = t + sw; // 一點搖擺，聽起來比較輕鬆
    if ([0, 6, 8, 14].includes(k)) note(r, 'bass', 'triangle', root + (k === 14 ? 12 : 0), u, d * 2.2, .5);
    if (k % 2 === 0) note(r, 'pad', 'triangle', ch[[0, 1, 2, 1][(k / 2) % 4]] + 12, u, d * 1.5, .15);
    if (k % 8 === 0) drum(r, 'kick', u, .5);
    if (k % 8 === 4) drum(r, 'clap', u, .3);
    drum(r, 'hat', u, k % 4 === 2 ? .15 : .05);
    if (room) { drum(r, 'snare', u, [.2, 0, .07, .1, .26, 0, .07, .1][k % 8]); if (b % 4 === 3 && k > 11) drum(r, 'tom', u, .32); if (k % 8 === 0) drum(r, 'taiko', u, .24); }
    if (!first || r.step >= 32 || room) for (const [s, m, n] of S.tune[b]) if (s === k) { note(r, 'lead', 'triangle', m, u, d * n * .8, .2); note(r, 'lead', room ? 'square' : 'sine', m + (room ? 0 : 12), u, d * n * .6, room ? .035 : .05); }
    return d;
  }

  const end = (fade) => { const r = run; run = null; if (!r) return; const t = ctx.currentTime, p = r.g.gain; p.cancelScheduledValues(t); p.setTargetAtTime(0, t, fade / 4); setTimeout(() => r.g.disconnect(), (fade + AHEAD) * 1000 + 200); };
  return {
    // 定時呼叫；mode 換了就淡出舊的再開始新的。left 是對戰剩餘秒數。
    pump(mode, left, now = ctx.currentTime, ahead = AHEAD) {
      if (run && run.mode !== mode) end(.5);
      if (!mode) return;
      if (!run) run = begin(mode, now + (mode === 'battle' ? .5 : .3));
      if (run.next < now) run.next = now + .05; // 剛從背景回來，不補播漏掉的
      while (run.next < now + ahead) { run.next += bar(run, run.next, left - (run.next - now)); run.step++; }
    },
    end
  };
}
