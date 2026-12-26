// 各陣營的圖形和小表情，用在等待房間、進場動畫和結算。

// 眼睛和嘴巴以 (0,0) 為臉的中心，白色畫在黑色圖形上。
const EYE = {
  dot: '<circle class="w" cx="-3" cy="-1" r="1.7"/><circle class="w" cx="3" cy="-1" r="1.7"/><circle class="k" cx="-2.6" cy="-.8" r=".8"/><circle class="k" cx="3.4" cy="-.8" r=".8"/>',
  wide: '<circle class="w" cx="-3.1" cy="-1.1" r="2.2"/><circle class="w" cx="3.1" cy="-1.1" r="2.2"/><circle class="k" cx="-3.1" cy="-1.1" r=".9"/><circle class="k" cx="3.1" cy="-1.1" r=".9"/>',
  happy: '<path d="M-4.8-.2Q-3-3-1.2-.2M1.2-.2Q3-3 4.8-.2"/>',
  wink: '<circle class="w" cx="-3" cy="-1" r="1.7"/><circle class="k" cx="-2.6" cy="-.8" r=".8"/><path d="M1.3-.8H4.7"/>',
  cool: '<path class="w" d="M-5.6-2.6H5.6V-1Q5.2 1.2 3.2 1.2T.6-1H-.6Q-1 1.2-3 1.2T-5.6-1Z"/><path class="kl" d="M-4-1.6-2.8-.2M2.2-1.6 3.4-.2"/>',
  sly: '<path class="w" d="M-4.8-1.2H-1.2Q-1.4.8-3 .8T-4.8-1.2ZM1.2-1.2H4.8Q4.6.8 3 .8T1.2-1.2Z"/><circle class="k" cx="-2.4" cy="-.4" r=".7"/><circle class="k" cx="3.6" cy="-.4" r=".7"/>',
  mad: '<circle class="w" cx="-3" cy="-.4" r="1.7"/><circle class="w" cx="3" cy="-.4" r="1.7"/><circle class="k" cx="-2.5" cy="-.2" r=".8"/><circle class="k" cx="2.5" cy="-.2" r=".8"/><path d="M-5-3.6-1.4-2M5-3.6 1.4-2"/>',
  sleep: '<path d="M-4.7-.6Q-3 .8-1.3-.6M1.3-.6Q3 .8 4.7-.6"/>'
};
const MOUTH = {
  smile: '<path d="M-2.6 2.6Q0 5 2.6 2.6"/>', smirk: '<path d="M-1.6 3.4Q1 4 2.8 2.2"/>', flat: '<path d="M-1.6 3.4H1.6"/>', oh: '<circle class="w" cy="3.6" r="1.3"/>',
  grin: '<path class="w" d="M-3 2.2H3Q2.4 5.4 0 5.4T-3 2.2Z"/>', tongue: '<path d="M-2.6 2.6Q0 4.6 2.6 2.6"/><path class="r" d="M.2 3.6H2.2V4.8Q1.2 6 .2 4.8Z"/>', teeth: '<path class="w" d="M-2.8 2.4H2.8V4.8H-2.8Z"/><path class="kl" d="M-1 2.4V4.8M1 2.4V4.8"/>'
};
const AT = [[12, 15.6, .78], [12, 12, 1], [12, 12, 1], [12, 12, .92], [12, 12.8, .74], [12, 12, .92]]; // 每種圖形的臉中心和大小
const IDLE = [['sly', 'smirk'], ['dot', 'smile'], ['cool', 'smirk'], ['wink', 'tongue'], ['wide', 'oh'], ['dot', 'grin']];

// mood：idle 平常、ready 準備好、off 斷線、fight 準備對戰、win 獲勝
export const face = (c, d, mood = 'idle') => {
  const [x, y, z] = AT[c], [e, m] = mood === 'ready' || mood === 'win' ? ['happy', 'grin'] : mood === 'off' ? ['sleep', 'flat'] : mood === 'fight' ? ['mad', c % 2 ? 'teeth' : 'grin'] : IDLE[c];
  return `<svg class="face f-${mood}" viewBox="-1 -1 26 27" aria-hidden="true"><ellipse class="fsh" cx="12" cy="24.6" rx="8" ry="1.1"/><g class="hop"><path class="bod" d="${d}"/><g transform="translate(${x} ${y}) scale(${z})"><g class="eye">${EYE[e]}</g>${MOUTH[m]}</g></g></svg>`;
};
