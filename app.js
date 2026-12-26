// THE BATTLE 畫面：結果由 rules.wasm 決定，這裡只負責顯示與送出操作。
import { net } from './net.js';

const root = document.documentElement;
const store = {
  get: (s, k) => { try { return s.getItem(k); } catch { return null; } },
  set: (s, k, v) => { try { v === null ? s.removeItem(k) : s.setItem(k, v); } catch { /* 無痕模式 */ } }
};
const setNight = (on) => { root.classList.toggle('night', on); store.set(localStorage, 'night', on ? '1' : '0'); document.querySelectorAll('.modebtn').forEach((b) => { b.textContent = on ? '日間模式' : '夜間模式'; }); };
if (store.get(localStorage, 'night') === '1') root.classList.add('night');

const SIDE = [
  ['#4D8DFF', 'M12 3 22 21H2Z', '三角陣營'], ['#FF7A1A', 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20Z', '圓形陣營'],
  ['#FFD60A', 'M3 3H21V21H3Z', '方形陣營'], ['#FF5FAE', 'M12 1 23 12 12 23 1 12Z', '菱形陣營'],
  ['#19C37D', 'M12 1 15 8.6 23 9 16.8 14.2 19 22.3 12 17.8 5 22.3 7.2 14.2 1 9 9 8.6Z', '星形陣營'], ['#B07CFF', 'M8 2H16V8H22V16H16V22H8V16H2V8H8Z', '十字陣營']
];
const LV = [['基礎題', 1, 10, '#19C37D', 10], ['進階題', 2, 15, '#FFD60A', 20], ['魔王題', 4, 25, '#FF5A4D', 40]];
const ITEM = {
  cross: ['十字爆破', '爆破', 80, 'M12 1 14 9 22 6 16 12 22 18 14 15 12 23 10 15 2 18 8 12 2 6 10 9Z', '選一格相鄰的敵方或中立區，把 X\u00a0形 5\u00a0格裡的對手領地炸回中立。對主堡無效。'],
  drop: ['空降傘', '空降', 60, 'M2 11Q12-4 22 11ZM4 11 12 21 20 11M12 11V21', '不用相鄰，直接佔領地圖上任何一格。不能降落在主堡。'],
  fog: ['迷霧塗鴉', '迷霧', 40, 'M8 9H16V22H8ZM10 9V5H14V9M17 4H18M20 2H21M20 6H21', '用塗鴉遮住一位對手的選項，對手要用手指或滑鼠擦開才能作答。'],
  rush: ['時間壓縮', '壓縮', 40, 'M5 2H19M5 22H19M6 2Q6 9 12 12Q18 9 18 2M6 22Q6 15 12 12Q18 15 18 22', '讓一位對手的下一題限時減半，最少保留 7\u00a0秒。'],
  guard: ['絕對護盾', '護盾', 50, 'M12 2 21 5V12Q21 19 12 22Q3 19 3 12V5ZM8 12 11 15 16 9', '保護自己的一格領地，擋下一次攻擊。'],
  cut: ['50/50 刪去', '刪去', 30, 'M3 7H21M3 17H21M7 3 17 21', '答題時刪掉兩個錯誤選項，每題限用一次。']
};
const LICS = [
  ['Go 標準函式庫與執行環境', '1.27.5', 'BSD-3-Clause', 'https://go.dev', 'Go-BSD-3-Clause.txt'],
  ['Trystero（core 與 nostr）', '0.27.0', 'MIT', 'https://github.com/dmotz/trystero', 'Trystero-MIT.txt'],
  ['noble-secp256k1', '3.2.0', 'MIT', 'https://github.com/paulmillr/noble-secp256k1', 'noble-secp256k1-MIT.txt'],
  ['Space Grotesk', '字型', 'OFL-1.1', 'https://fonts.google.com/specimen/Space+Grotesk', 'SpaceGrotesk-OFL-1.1.txt'],
  ['JetBrains Mono', '字型', 'OFL-1.1', 'https://fonts.google.com/specimen/JetBrains+Mono', 'JetBrainsMono-OFL-1.1.txt'],
  ['Noto Sans TC', '字型', 'OFL-1.1', 'https://fonts.google.com/noto/specimen/Noto+Sans+TC', 'NotoSansTC-OFL-1.1.txt']
];
const NB = '\u00a0';
const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.append(e); return e; };
const sym = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const setText = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const phone = matchMedia('(max-width:859px) and (max-aspect-ratio:1/1)');

document.addEventListener('DOMContentLoaded', () => {
  let ready = false, pending = null, sess = null, form = null;
  let R = null, G = null, END = null, screen = '';
  let endT = 0, wait = 0, qEnd = 0, holdEnd = 0;
  let target = -1, aim = '', arm = '', busy = 0, sentQ = 0, sentI = -1, wiped = 0, fogQ = 0, board = null, news = [], newsT = 0, saidFinal = false;
  try { sess = JSON.parse(store.get(sessionStorage, 'seat')); } catch { /* 沒有保存的座位 */ }

  /* ---------- 連線 ---------- */
  const send = (m) => net.send(m);
  const veil = (title, text, button) => {
    const v = $('#lost');
    v.hidden = !title;
    if (title) { setText($('strong', v), title); setText($('span', v), text); setText($('button', v), button); }
  };
  $('#lost button').onclick = () => { if (ready) send({ t: 'leave' }); else on.left(); };
  const back = (s) => { sess = s; veil('重新連線中', '你的領地和分數都還在。', '離開房間'); return net.resume(s, store.get(sessionStorage, 'snap')); };
  const snap = () => { if (sess) store.set(sessionStorage, 'snap', net.save() || null); };
  setInterval(snap, 1000);

  const setSess = (s) => {
    sess = s;
    store.set(sessionStorage, 'seat', s ? JSON.stringify(s) : null);
    if (!s) store.set(sessionStorage, 'snap', null);
    store.set(localStorage, 'seat', s ? JSON.stringify({ ...s, at: Date.now(), live: Date.now() }) : null);
  };
  // 分頁還在使用座位時持續登記，其他分頁就不會顯示「回到房間」而搶走它。
  const hold = (live) => {
    if (!sess) return;
    let s = null;
    try { s = JSON.parse(store.get(localStorage, 'seat')); } catch { /* 沒有保存的座位 */ }
    if (s && s.key === sess.key) store.set(localStorage, 'seat', JSON.stringify({ ...s, at: Date.now(), live }));
  };
  addEventListener('pagehide', () => { snap(); hold(0); });
  addEventListener('pageshow', () => hold(Date.now()));
  setInterval(() => { hold(Date.now()); if (screen === 'lobby') lobbyBack(); }, 3000);
  let key = '';
  const on = {
    joined(m) { setSess({ code: m.code, nick: nick.value.trim(), key }); veil(); END = null; },
    seek(m) { if (!m.resume) veil('尋找房間中', '通常幾秒內就會連上。', '取消'); },
    lost(m) { if (m.v) veil('重新連線中', '你的領地和分數都還在。', '離開房間'); else veil(); },
    warn(m) { toast(m.m); if (G) say('注意，' + m.m, true); },
    gone(m) { on.left(); toast(m.m); },
    moved() { sess = null; store.set(sessionStorage, 'seat', null); veil(); R = G = END = null; show('lobby'); toast('已經在另一個視窗繼續'); },
    left() { setSess(null); veil(); R = G = END = null; show('lobby'); lobbyBack(); },
    err(m) { veil(); const e = $('.err', form || $('#fjoin')); e.textContent = m.m; e.hidden = false; if (e.getBoundingClientRect().bottom > innerHeight) toast(m.m); },
    no(m) { busy = 0; sentQ = 0; toast(m.m); if (G) paint(); },
    room(m) { R = m; G = null; if (!END) show('room'); if (screen === 'room') paintRoom(); },
    game: onGame,
    end: onEnd
  };

  function show(name) {
    if (name === screen) return;
    screen = name;
    root.classList.toggle('fixed', name === 'game');
    for (const id of ['lobby', 'room', 'game', 'end']) $('#' + id).hidden = id !== name;
    if (name !== 'game') { $('#menud').close(); board = null; }
    if (name === 'lobby') lobbyBack();
    scrollTo(0, 0);
  }
  let toastT;
  function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 1900); }

  /* ---------- 大廳 ---------- */
  let cap = 6;
  const nick = $('#nick'), code = $('#code');
  nick.value = store.get(localStorage, 'nick') || '';
  for (let n = 2; n <= 6; n++) { const b = el('button', 'num press', $('.caps'), n); b.type = 'button'; b.setAttribute('aria-pressed', n === cap); b.onclick = () => { cap = n; [...$('.caps').children].forEach((x) => x.setAttribute('aria-pressed', x === b)); }; }
  code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); $('#bjoin').disabled = code.value.length !== 4; };
  code.onpaste = (e) => { // 貼上整段文字或邀請網址時，只取出房號
    e.preventDefault();
    const t = e.clipboardData.getData('text').trim().toUpperCase(), m = t.match(/#([A-Z0-9]{4})(?![A-Z0-9])/) || t.match(/房號\s*([A-Z0-9]{4})(?![A-Z0-9])/);
    code.value = m ? m[1] : t;
    code.oninput();
  };
  code.value = decodeURIComponent(location.hash.slice(1)); // 從邀請網址帶入房號
  code.oninput();
  function submit(f, m) {
    form = f;
    document.querySelectorAll('.err').forEach((e) => { e.hidden = true; });
    m.nick = nick.value.trim();
    if (!m.nick) { on.err({ m: '請先輸入暱稱' }); nick.focus(); return; }
    store.set(localStorage, 'nick', m.nick);
    if (ready) net.enter(m); else { pending = m; veil('載入中', '第一次開啟要下載遊戲程式。', '取消'); }
  }
  $('#fjoin').onsubmit = (e) => { e.preventDefault(); if (code.value.length === 4) submit(e.target, { t: 'join', code: code.value }); };
  $('#fnew').onsubmit = (e) => { e.preventDefault(); submit(e.target, { t: 'create', cap }); };
  function lobbyBack() { // 關掉分頁再回來時，可以回到剛才的房間
    let s = null;
    try { s = JSON.parse(store.get(localStorage, 'seat')); } catch { /* 沒有保存的座位 */ }
    const b = $('#back');
    b.hidden = !(s && Date.now() - s.at < 6e5 && Date.now() - (s.live || 0) > 1e4);
    if (!b.hidden) { b.textContent = '回到房間 ' + s.code; b.onclick = () => { if (ready) back({ code: s.code, nick: s.nick, key: s.key }); }; }
  }

  /* ---------- 等待房間 ---------- */
  const slots = SIDE.map(() => { const s = el('div', 'slot', $('.rgrid')); s.innerHTML = '<div class="sym"></div><div class="info"><span class="who"><b></b><span></span></span><span class="stk"></span></div>'; return s; });
  function paintRoom() {
    setText($('.rcode'), R.code);
    const used = R.players.map((p) => p.c), free = SIDE.map((_, i) => i).filter((i) => !used.includes(i));
    slots.forEach((s, i) => {
      const p = R.players[i], c = p ? p.c : free[i - R.players.length];
      s.hidden = i >= R.cap;
      s.className = 'slot' + (p ? p.on ? '' : ' off' : ' none');
      s.style.setProperty('--c', p ? SIDE[c][0] : 'transparent');
      $('.sym', s).innerHTML = sym(SIDE[c][1]);
      setText($('.who b', s), p ? p.n + (i === R.you ? '（你）' : '') : '空位');
      setText($('.who span', s), p ? SIDE[c][2] : '等待好友');
      const k = $('.stk', s), ok = p && (p.host || p.ready);
      k.className = 'stk' + (ok && p.on ? ' ok' : '');
      setText(k, !p ? '空位' : !p.on ? '斷線中' : p.host ? '房主' : p.ready ? '已準備' : p.back ? '準備中' : '看結果中');
    });
    const me = R.players[R.you], rest = R.players.filter((p) => !p.host), all = rest.length > 0 && rest.every((p) => p.ready && p.on), b = $('#ready');
    b.disabled = me.host && !all;
    b.className = 'btn flat go' + (me.host ? ' start' : me.ready ? '' : ' set');
    setText(b, me.host ? '開戰' : me.ready ? '取消準備' : '我準備好了');
    b.onclick = () => send(me.host ? { t: 'start' } : { t: 'ready', v: !me.ready });
    setText($('#rtip'), me.host ? !rest.length ? '還差 1' + NB + '個人，就能開戰。' : all ? '大家都準備好了，可以開戰。' : '等所有人準備好，就能開戰。' : me.ready ? '準備好了，等房主開戰。' : '每局 6' + NB + '分鐘，總分最高的人獲勝。');
  }
  $('#leave').onclick = () => send({ t: 'leave' });
  const copyBtn = (b, label, done, text) => {
    let t;
    b.onclick = async () => {
      let ok = true;
      try { await navigator.clipboard.writeText(text()); } catch { // 瀏覽器不讓網頁使用新版剪貼簿時
        const a = el('textarea', '', document.body); a.value = text(); a.select(); ok = document.execCommand('copy'); a.remove();
      }
      b.textContent = ok ? done : '請手動抄下';
      clearTimeout(t); t = setTimeout(() => { b.textContent = label; }, 1500);
    };
  };
  copyBtn($('#copy'), '複製房號', '已複製房號', () => R.code);
  copyBtn($('#copyurl'), '複製網址', '已複製網址', () => location.href.split('#')[0] + '#' + R.code);

  /* ---------- 對戰 ---------- */
  const lvEl = LV.map((l, i) => { const b = el('button', 'lv press', $('.lvs')); b.type = 'button'; b.style.setProperty('--c', l[3]); el('b', '', b, l[0]); el('span', '', b, `+${l[1]}${NB}AP，${l[2]}${NB}秒`); b.onclick = () => { if (busy > Date.now()) return; busy = Date.now() + 600; send({ t: 'ask', lv: i }); }; return b; });
  const optEl = [0, 1, 2, 3].map((i) => { const b = el('button', 'opt press', $('.opts')); b.type = 'button'; el('i', 'num', b); el('span', '', b); b.onclick = () => { const q = G.me.q; if (sentQ === q.id) return; sentQ = q.id; sentI = i; b.classList.add('sent'); send({ t: 'ans', q: q.id, i }); }; return b; });
  const itEl = Object.entries(ITEM).map(([id, d]) => { const b = el('button', 'it press', $('.items')); b.type = 'button'; b.innerHTML = sym(d[3]) + '<span><b></b><small></small></span>'; b.onclick = () => useItem(id); return [id, b]; });
  const xy = (t) => [(t.q + t.r / 2 + board.R) / (2 * board.R + 1) * 100, (t.r + board.R) * .75 / (1.5 * board.R + 1) * 100];
  const HEX = '<svg viewBox="0 0 100 115.47" aria-hidden="true"><polygon class="sd" points="55,10 100,36 100,90 55,116 10,90 10,36"/><polygon class="hx" points="50,4 95,30 95,84 50,110 5,84 5,30"/>'
    + '<path class="cu" d="M12 62 56 14M10 88 82 28M24 98 90 44M46 106 90 70" stroke="#111" stroke-width="5" opacity=".75"/><polygon class="re" points="50,16 84,36 84,78 50,98 16,78 16,36" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="11 8"/>'
    + '<path class="sy" fill="#111"/><g class="bx"><path d="M24 32H76V84H24Z" fill="#FFE100" stroke="#111" stroke-width="6"/><path d="M39 49Q39 41 50 41T61 50Q61 56 50 60V65M50 72V77" fill="none" stroke="#111" stroke-width="7"/></g>'
    + '<g class="u1"><path d="M52 6H92V30H52Z" fill="#fff" stroke="#111" stroke-width="5"/><path d="M60 23 66 13 72 23Z" fill="#111"/></g><path class="u2" d="M74 23 80 13 86 23Z" fill="#111"/>'
    + '<g class="gd"><path d="M26 0 48 8V26Q48 42 26 50Q4 42 4 26V8Z" fill="#fff" stroke="#111" stroke-width="6"/><path d="M16 24 24 33 37 16" fill="none" stroke="#111" stroke-width="6"/></g>'
    + '<g class="am" fill="none"><circle cx="50" cy="57" r="33" stroke="#111" stroke-width="17"/><circle cx="50" cy="57" r="33" stroke="#fff" stroke-width="7"/><path d="M50 10V36M50 78V104M4 57H29M71 57H96" stroke="#111" stroke-width="9"/></g></svg>';

  function buildBoard(g) {
    const rad = g.r, box = $('.board'), tiles = [], at = {};
    box.textContent = '';
    box.style.setProperty('--ar', (2 * rad + 1) / ((1.5 * rad + 1) * 1.1547));
    board = { R: rad, tiles };
    for (let r = -rad; r <= rad; r++) for (let q = -rad; q <= rad; q++) if (Math.abs(q + r) <= rad) { at[q + ',' + r] = tiles.length; tiles.push({ q, r, base: -1 }); }
    g.players.forEach((p, i) => { tiles[p.base].base = i; });
    tiles.forEach((t, i) => {
      const get = (ds) => ds.map(([a, b]) => at[(t.q + a) + ',' + (t.r + b)]).filter((x) => x !== undefined);
      t.near = get(DIR); t.cross = [i, ...get(DIR.slice(2))];
      const e = t.e = el('button', 'tile', box), [x, y] = xy(t);
      e.type = 'button'; e.innerHTML = HEX; e.onclick = () => { target = i; paint(); };
      Object.assign(e.style, { left: x + '%', top: y + '%', width: 100 / (2 * rad + 1) + '%', height: 100 / (1.5 * rad + 1) + '%' });
      const z = t.base >= 0 ? 2.35 : 1.55;
      $('.sy', e).setAttribute('transform', `translate(${50 - 12 * z} ${57 - 12 * z}) scale(${z})`);
    });
    const ro = $('.roster'); ro.textContent = '';
    board.pl = g.players.map((p, i) => { const e = el('div', 'pl' + (i === g.you ? ' me' : ''), ro); e.style.setProperty('--c', SIDE[p.c][0]); e.innerHTML = `<i>${sym(SIDE[p.c][1])}</i><span><b></b><small class="num"></small></span>`; $('b', e).textContent = p.n; return e; });
    const tg = $('.tug'); tg.textContent = '';
    board.tug = g.players.map((p) => { const e = el('div', '', tg); e.style.background = SIDE[p.c][0]; e.innerHTML = sym(SIDE[p.c][1]) + '<span class="num"></span>'; return e; });
    target = tiles[g.players[g.you].base].near[0];
    aim = arm = ''; news = []; saidFinal = false; sentQ = fogQ = wiped = 0;
    closeFoe();
    say('開戰！選一種難度，賺 AP 搶地', true);
  }

  function onGame(m) {
    const now = Date.now(), prev = G;
    G = m; END = null; busy = 0;
    endT = now + m.left; wait = now + m.wait;
    if (m.me.q) { qEnd = now + m.me.q.left; holdEnd = now + (m.me.q.hold || 0); }
    show('game');
    if (!board || board.R !== m.r || board.pl.length !== m.players.length || !prev) buildBoard(m);
    const a = prev && prev.me, b = m.me;
    if (a && b.ph === 'hold' && a.ph !== 'hold') {
      const l = LV[b.lv];
      if (b.q.ok) { pop('+' + l[1] + ' AP', '#FFE100'); bump($('.combo')); } else { pop('凍結 ' + [2, 3, 5][b.lv] + ' 秒', '#FF5A4D'); shake(); }
    }
    if (b.ph !== 'ask' && arm === 'cut') arm = '';
    m.ev.forEach(onEvent);
    paint();
    tick();
  }

  const who = (p) => p === G.you ? '你' : G.players[p].n.replace(/^(?=[!-~])/, ' ').replace(/([!-~])$/, '$1 '); // 英數暱稱和中文之間空一格
  const own = (p, s) => p === G.you ? '你的' + s : who(p) + '的' + s;
  function onEvent(v) {
    const p = v.p, me = p === G.you, hitMe = v.o === G.you && !me, it = v.item ? ITEM[v.item][0].replace(/^(?=\d)/, ' ') : '';
    let t = '';
    switch (v.e) {
      case 'take': case 'drop': t = who(p) + (v.e === 'drop' ? '空降到' : v.o < 0 ? '擴張到' : '攻下') + (v.o < 0 ? '一格中立區' : own(v.o, '領地'));
        if (me) { pop(v.o < 0 ? '+20' : '+50', SIDE[G.players[p].c][0], v.i); shake(); } else if (hitMe) { pop('失守', '#FF5A4D', v.i); shake(); } break;
      case 'up': if (me) pop('強化', '#FFE100', v.i); return;
      case 'guard': t = me ? '你架起了絕對護盾' : ''; if (me) pop('護盾', '#fff', v.i); break;
      case 'block': t = own(v.o, '護盾') + '擋下' + (me ? '你' : who(p)) + '的攻擊'; if (me || hitMe) pop('擋下', '#fff', v.i); break;
      case 'hit': t = who(p) + '重擊了' + own(v.o, '主堡'); if (me || hitMe) { pop('耐久 -1', '#FF7A1A', v.i); shake(); } break;
      case 'broke': t = who(p) + '打破' + own(v.o, '主堡') + '，獲得 300 分'; if (me || hitMe) { pop(me ? '+300' : '主堡被破', '#FF7A1A', v.i); shake(); } break;
      case 'cross': t = who(p) + '引爆了十字爆破'; pop('BOOM!', '#FF7A1A', v.i); shake(); break;
      case 'supply': t = who(p) + '切斷了' + own(v.o, '補給線'); break;
      case 'box': t = me ? '補給箱開出' + it : who(p) + '打開了補給箱'; break;
      case 'loot': t = me ? '魔王題掉寶，你得到' + it : who(p) + '從魔王題得到道具'; break;
      case 'fog': t = who(p) + '對' + who(v.o) + '噴了迷霧塗鴉'; if (hitMe) shake(); break;
      case 'rush': t = who(p) + '壓縮了' + own(v.o, '下一題時間'); if (hitMe) shake(); break;
      case 'swap': t = me ? '出題的人斷線了，換一題，不扣分' : ''; break;
      case 'leave': t = who(p) + '離開了對戰'; break;
    }
    if (t) say(t, me || hitMe);
  }
  function say(t, mine) { // 和自己有關的消息優先，太多時丟掉別人的舊消息
    t = t.trim().replace(/ {2,}/g, ' ');
    if (mine) news = news.filter((x) => x.mine);
    news.push({ t, mine });
    if (news.length > 3) news.shift();
    if (Date.now() - newsT > 1300) nextNews();
  }
  function nextNews() { const n = news.shift(); if (n) { newsT = Date.now(); setText($('.news .txt'), n.t); } }
  function shake() { if (!calm.matches) $('#game').animate([{ transform: 'none' }, { transform: 'translate(-7px,3px)', offset: .2 }, { transform: 'translate(6px,-4px)', offset: .45 }, { transform: 'translate(-4px,-2px)', offset: .7 }, { transform: 'none' }], 220); }
  function bump(e) { if (!calm.matches) e.animate([{ transform: 'rotate(4deg) scale(1)' }, { transform: 'rotate(-3deg) scale(1.35)' }, { transform: 'rotate(4deg) scale(1)' }], 300); }
  function pop(t, bg, i) {
    const box = $('.board'), e = el('div', 'pop num', box, t), a = i === undefined ? [50 - 50 / (2 * board.R + 1), 30] : xy(board.tiles[i]);
    e.style.background = bg; e.style.left = Math.min(80, Math.max(20, a[0] + 50 / (2 * board.R + 1))) + '%'; e.style.top = a[1] + 9 + '%';
    if (!calm.matches) e.animate([{ transform: 'translate(-50%,-20%) scale(.3) rotate(-6deg)' }, { transform: 'translate(-50%,-70%) scale(1.25) rotate(-6deg)', offset: .45 }, { transform: 'translate(-50%,-60%) scale(1) rotate(-6deg)' }], { duration: 400, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    setTimeout(() => e.remove(), 1100);
  }

  const reach = (i) => board.tiles[i].near.some((n) => G.tiles[n][0] === G.you && G.tiles[n][4]);
  const locked = () => phone.matches && G.me.ph !== 'pick';
  // plan 說明目前選的格子能做什麼；格子狀態是 [擁有者, 強化, 護盾, 補給箱, 有補給]。
  function plan(i) {
    const [o, up, guard, box, linked] = G.tiles[i], b = board.tiles[i].base, near = reach(i), hp = b >= 0 ? G.players[b].hp : 0;
    const name = o < 0 ? box ? '補給箱' : '中立區' : own(o, b >= 0 ? '主堡' : '領地');
    if (aim === 'cross') return { v: '引爆', t: '以這格為中心', tip: '炸掉 X 形 5 格的對手領地', no: o === G.you || !near };
    if (aim === 'drop') return { v: '空降', t: name, tip: '不用相鄰，直接佔領', no: o === G.you || b >= 0 };
    if (aim === 'guard') return { v: '架盾', t: name, tip: '擋下一次攻擊', no: o !== G.you || b >= 0 || !!guard };
    if (o === G.you) return b >= 0 ? { v: '主堡', no: 1, t: name, tip: `耐久 ${hp}/3` } : up > 1 ? { v: '已滿級', no: 1, t: name, tip: '強化 2 級，已達上限' } : { v: '強化', cost: 1, t: name, tip: linked ? '對手攻擊要多花 1 AP' : '補給已斷，接回主堡才會得分' };
    if (!near) return { v: '太遠了', no: 1, t: name, tip: '要和有補給的領地相鄰' };
    if (o < 0) return { v: '擴張', cost: 1, t: name, tip: box ? '佔領後隨機得到道具' : '佔領後每 10 秒得分' };
    if (b >= 0) return { v: '攻打', cost: 3, t: name, tip: `耐久 ${hp}/3，打破得 300 分` };
    return { v: '攻擊', cost: Math.max(1, 2 + up - (linked ? 0 : 1)), t: name, tip: guard ? '有護盾，會擋下一次攻擊' : linked ? up ? `強化 ${up} 級` : '沒有強化' : '補給已斷，少花 1 AP' };
  }

  function paint() {
    if (!G || !board) return;
    const me = G.me, lock = locked(), q = me.q, n = G.tiles.length, ask = me.ph === 'ask', over = q && q.ans !== undefined;
    $('#game').classList.toggle('answering', me.ph !== 'pick');
    $('#game').classList.toggle('picking', me.ph === 'pick');
    // 勢力、分數
    const cnt = G.players.map((_, i) => G.tiles.reduce((s, t) => s + (t[0] === i), 0));
    G.players.forEach((p, i) => {
      board.tug[i].style.width = cnt[i] / n * 100 + '%'; setText($('span', board.tug[i]), '' + cnt[i]);
      const e = board.pl[i], rank = G.players.filter((x, j) => x.score > p.score || (x.score === p.score && j < i)).length;
      e.style.order = rank; e.classList.toggle('off', !p.on); setText($('small', e), p.out ? '已離開' : p.on ? p.score.toLocaleString() : '斷線中');
    });
    setText($('#tugn'), `佔領格數，共 ${n}${NB}格`);
    setText($('#score'), G.players[G.you].score.toLocaleString());
    setText($('.combo'), me.combo + NB + '連擊');
    // 地圖
    const hit = aim === 'cross' ? board.tiles[target].cross : [target];
    board.tiles.forEach((t, i) => {
      const [o, up, guard, box, linked] = G.tiles[i], c = o < 0 ? null : SIDE[G.players[o].c], sel = !lock && hit.includes(i);
      const can = aim === 'guard' ? o === G.you && t.base < 0 && !guard : o !== G.you && (aim === 'drop' ? t.base < 0 : reach(i));
      t.e.className = 'tile' + (o >= 0 && !linked ? ' t-cut' : '') + (can && !sel && !lock ? ' t-reach' : '') + (box ? ' t-box' : '') + (up ? ' t-up1' : '') + (up > 1 ? ' t-up2' : '') + (guard ? ' t-guard' : '') + (sel ? ' t-sel' : '') + (sel && i === target ? ' t-main' : '');
      t.e.disabled = lock;
      $('.hx', t.e).style.fill = c ? c[0] : '';
      const s = $('.sy', t.e); if (c && !box) s.setAttribute('d', c[1]); else s.removeAttribute('d');
      t.e.setAttribute('aria-pressed', i === target);
      t.e.setAttribute('aria-label', (o < 0 ? box ? '補給箱' : '中立區' : own(o, t.base >= 0 ? '主堡' : '領地')) + (up ? `，強化 ${up} 級` : '') + (guard ? '，有護盾' : '') + (o >= 0 && !linked ? '，補給中斷' : ''));
    });
    // 行動列
    const pl = plan(target), poor = (pl.cost || 0) > me.ap, act = $('.act');
    setText($('.ap span'), '' + me.ap); setText($('.tgt b'), pl.t.trim()); setText($('.tgt span'), pl.tip);
    const sig = target + pl.v + pl.cost + pl.no;
    if (sig !== board.sig && target === board.sigT) board.hold = Date.now() + 350; // 按鈕剛被別人的行動改掉時，先擋住連點
    board.sig = sig; board.sigT = target;
    setText(act, pl.v + (pl.cost ? ` ${pl.cost}${NB}AP` : ''));
    act.className = 'act' + (pl.no || poor ? ' no' : aim ? ' aim' : ''); act.disabled = !!pl.no;
    // 題目
    lvEl.forEach((b, i) => { b.disabled = me.ph !== 'pick'; b.classList.toggle('on', me.ph === 'pick' || i === me.lv); b.setAttribute('aria-pressed', me.ph !== 'pick' && i === me.lv); });
    const qe = $('.q'), done = over;
    $('.opts').hidden = !q; qe.classList.toggle('hint', !q);
    if (!q) { delete qe.dataset.id; setText(qe, me.ph === 'make' ? me.alone ? '等對手連回來出題' : '對手正在出題' : '選一種難度，開始答題'); } else {
      if (qe.dataset.id !== q.id + '-' + done) {
        qe.dataset.id = q.id + '-' + done; qe.textContent = '';
        const s = el('span', '', qe); s.append(q.pre); el('u', '', s, done ? q.opts[q.ans] : NB); s.append(q.post);
      }
      const cut = q.cut || [];
      optEl.forEach((b, i) => {
        const right = done && i === q.ans, bad = done && i === q.pick && !right, c = cut.includes(i);
        b.className = 'opt press' + (right ? ' right' : bad ? ' wrong' : c ? ' cut' : done ? ' dim' : !ask && sentQ === q.id && sentI === i ? ' sent' : '');
        setText(b.firstChild, right ? '✓' : bad ? '✕' : 'ABCD'[i]); setText(b.lastChild, q.opts[i]); b.lang = 'en';
        b.disabled = !ask || c || foggy();
      });
    }
    if (foggy()) { if (fogQ !== q.id) { fogQ = q.id; drawFog(); } } else { const c = $('.opts canvas'); if (c) c.remove(); }
    // 道具
    setText($('.coin .num'), '' + me.coin);
    itEl.forEach(([id, b]) => {
      const d = ITEM[id], k = me.bag[id] || 0, a = arm === id || aim === id, sm = phone.matches;
      b.className = 'it press' + (a ? ' arm' : k ? ' own' : '');
      b.disabled = !a && ((!k && me.coin < d[2]) || (id === 'cut' && (!ask || !!q.cut)) || (lock && (id === 'cross' || id === 'drop' || id === 'guard')));
      setText($('b', b), a ? id === 'cut' ? '確認' : '取消' : sm ? d[1] : d[0]);
      setText($('small', b), k ? '持有' + NB + k : sm ? '$' + d[2] : d[2] + NB + '金幣');
      b.setAttribute('aria-label', d[0] + (k ? `，持有 ${k} 個` : `，${d[2]} 金幣`) + (a ? id === 'cut' ? '，再按一次使用' : '，按一下取消' : ''));
    });
  }

  $('.act').onclick = () => {
    const p = plan(target);
    if (p.no || busy > Date.now() || board.hold > Date.now()) return;
    if ((p.cost || 0) > G.me.ap) { pop('AP 不足', '#FF5A4D', target); return; }
    busy = Date.now() + 700;
    if (aim) { send({ t: 'item', item: aim, i: target }); aim = ''; } else send({ t: 'act', i: target, o: G.tiles[target][0], c: p.cost });
  };
  function useItem(id) {
    closeFoe();
    const was = aim === id || arm === id;
    if (id === 'cut' && was) { arm = ''; send({ t: 'item', item: id }); } else {
      aim = arm = '';
      if (!was) { if (id === 'fog' || id === 'rush') { arm = id; openFoe(id); } else if (id === 'cut') arm = id; else { aim = id; say(id === 'guard' ? '選一格自己的領地，再按架盾' : id === 'drop' ? '選一格降落點，再按空降' : '選爆破中心，再按引爆', true); } }
    }
    paint();
  }
  function closeFoe() { const f = $('.foe'); f.hidden = true; f.textContent = ''; }
  function openFoe(id) {
    const f = $('.foe'), now = Date.now();
    el('h3', '', f, `對誰使用${ITEM[id][0]}？`);
    const box = el('div', '', f);
    G.players.forEach((p, i) => {
      if (i === G.you || p.out) return;
      const b = el('button', '', box); b.type = 'button'; b.style.setProperty('--c', SIDE[p.c][0]); b.innerHTML = sym(SIDE[p.c][1]); el('b', '', b, p.n);
      b.onclick = () => { arm = ''; closeFoe(); send({ t: 'item', item: id, o: i }); paint(); };
      if (p.safe > 0) { b.disabled = true; setTimeout(() => { b.disabled = false; }, p.safe - (Date.now() - now)); }
    });
    const c = el('button', '', box, '取消'); c.type = 'button'; c.onclick = () => { arm = ''; closeFoe(); paint(); };
    f.hidden = false; $('button', f).focus({ preventScroll: true });
  }

  /* 迷霧塗鴉 */
  const foggy = () => !!G && G.me.ph === 'ask' && G.me.q.fog && wiped !== G.me.q.id;
  function drawFog() {
    const old = $('.opts canvas'); if (old) old.remove();
    const c = el('canvas', '', $('.opts')), w = c.width = c.clientWidth, h = c.height = c.clientHeight, g = c.getContext('2d', { willReadFrequently: true });
    c.setAttribute('aria-label', '選項被塗鴉遮住，用手指或滑鼠擦開');
    g.fillStyle = '#FF5FAE'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    [['#FFE100', .2, .3, .3], ['#4D8DFF', .8, .72, .36], ['#19C37D', .55, .1, .22]].forEach(([f, x, y, r]) => { g.fillStyle = f; g.beginPath(); g.arc(w * x, h * y, h * r * 1.4, 0, 7); g.fill(); });
    g.fillStyle = '#111'; for (let i = 0; i < 90; i++) { g.beginPath(); g.arc((i * 67.3) % w, (i * i * 13.7) % h, 1 + i % 4, 0, 7); g.fill(); }
    g.translate(w / 2, h / 2); g.rotate(-.08); g.font = `900 ${Math.round(Math.min(h * .46, w * .2))}px "Noto Sans TC",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#111'; g.strokeText('擦掉它', 0, 0); g.fillStyle = '#fff'; g.fillText('擦掉它', 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 60;
    const id = G.me.q.id; let last = null, k = 0;
    c.onpointerdown = c.onpointermove = (e) => {
      const b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * w, y = (e.clientY - b.top) / b.height * h;
      if (e.type === 'pointerdown' || !last) last = [x, y];
      g.beginPath(); g.moveTo(...last); g.lineTo(x + .1, y); g.stroke(); last = [x, y];
      if (++k % 6) return;
      const d = g.getImageData(0, 0, w, h).data; let n = 0, t = 0;
      for (let i = 3; i < d.length; i += 160) { t++; if (!d[i]) n++; }
      if (n / t > .6) { wiped = id; paint(); }
    };
  }

  /* 每 0.1 秒更新時間 */
  function tick() {
    if (screen !== 'game' || !G) return;
    const now = Date.now(), left = Math.max(0, endT - now), pre = wait - now, s = Math.ceil(Math.min(left, 36e4) / 1000), fin = left <= 6e4 && left > 0, me = G.me, bar = $('.bar'), v = $('#veil');
    setText($('.time'), Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
    $('#game').classList.toggle('final', fin);
    setText($('.news .tag'), fin ? '決戰時刻' : '戰況快報');
    if (fin && !saidFinal) { saidFinal = true; news = []; newsT = 0; say('最後 1 分鐘，守住你的領地', true); shake(); }
    if (news.length && now - newsT > 1300) nextNews();
    if (!G.over) { v.hidden = pre <= 0; if (pre > 0) setText(v.firstChild, '' + Math.ceil(pre / 1000)); }
    const q = me.q, ql = Math.max(0, qEnd - now), hl = Math.ceil(Math.max(0, holdEnd - now) / 1000), ask = me.ph === 'ask';
    bar.className = 'bar' + (ask ? ql <= 5000 ? ' hurry' : '' : me.ph === 'pick' || me.ph === 'make' ? ' pick' : me.ph === 'lock' ? '' : q.ok ? ' good' : ' bad');
    bar.style.setProperty('--c', LV[me.lv][3]);
    bar.firstChild.style.transform = `scaleX(${ask ? ql / q.limit : 0})`;
    setText(bar.lastChild, ask ? foggy() ? '選項被塗鴉遮住了，快擦開' : (q.rush ? '時間被壓縮，' : '') + `剩 ${Math.ceil(ql / 1000)} 秒`
      : me.ph === 'make' ? me.alone ? '等對手連回來出題' : '對手正在出題' : me.ph === 'lock' ? '正在核對答案'
      : me.ph === 'pick' ? me.rushNext ? '你被干擾了，下一題限時減半' : me.fogNext ? '你被干擾了，下一題會有塗鴉' : '選一種難度，繼續賺 AP'
        : q.ok ? `答對，+${LV[me.lv][1]} AP：${q.base} ${q.zh}` : `${q.pick === -2 ? '超時' : '答錯'}，凍結 ${hl} 秒：${q.base} ${q.zh}`);
  }
  setInterval(tick, 100);
  phone.addEventListener('change', paint);
  $('#menu').onclick = () => { $('#quit').textContent = '離開對戰'; $('#menud').showModal(); };
  $('#quit').onclick = (e) => { if (e.target.textContent !== '確定離開') e.target.textContent = '確定離開'; else { $('#menud').close(); send({ t: 'leave' }); } };

  /* ---------- 結算 ---------- */
  function onEnd(m) {
    END = m;
    const first = screen === 'game' && G && G.over;
    if (first) { $('#veil').hidden = false; setText($('#veil').firstChild, endT - Date.now() > 1500 ? '對戰結束' : '時間到'); closeFoe(); }
    setTimeout(() => { if (END === m) { paintEnd(m); G = null; show('end'); } }, first ? 1600 : 0);
  }
  function paintEnd(m) {
    const top = m.rank.filter((r) => r.rank === 1), w = top[0], P = m.players, best = Math.max(1, w.score), draw = top.length > 1;
    $('.swin').style.setProperty('--c', SIDE[P[w.p].c][0]); $('.wsym').setAttribute('d', SIDE[P[w.p].c][1]);
    setText($('#wname'), draw ? '平分秋色' : P[w.p].n); setText($('#wtxt'), draw ? '並列第一' : '稱霸全場');
    setText($('#wsub'), `總分 ${w.score.toLocaleString()}，佔領 ${w.tiles}${NB}格`);
    const ol = $('#rank'); ol.textContent = '';
    m.rank.forEach((r) => {
      const li = el('li', '', ol), p = P[r.p]; el('span', 'rno num', li, r.rank);
      const b = el('span', 'rbar', li); b.style.setProperty('--c', SIDE[p.c][0]); b.style.setProperty('--w', r.score / best); b.innerHTML = '<i></i>' + sym(SIDE[p.c][1]);
      el('b', '', b, p.n + (r.p === m.you ? '（你）' : '')); el('span', 'num', b, r.score.toLocaleString());
      const t = el('span', 'rmeta', li); el('span', '', t, r.out ? '已離開' : r.tiles + NB + '格'); el('span', '', t, '答對' + NB + (r.all ? Math.round(r.ok / r.all * 100) : 0) + '%'); el('span', '', t, '金幣' + NB + r.coin);
    });
    const ws = [...new Map(m.wrong.map((x) => [x.w, x])).values()], me = m.rank.find((r) => r.p === m.you), box = $('#words'); box.textContent = '';
    setText($('#wh'), ws.length ? `這局答錯的 ${ws.length}${NB}個單字` : me.all ? '這局全部答對' : '這局沒有作答');
    ws.forEach((x) => { const d = el('div', 'wd', box), b = el('b', '', d, x.w); b.lang = 'en'; const i = el('i', '', d, `第${NB}${x.l}${NB}級`); i.style.setProperty('--c', x.l === 3 ? '#19C37D' : x.l === 6 ? '#FF5A4D' : '#FFD60A'); el('span', '', d, x.z); });
  }
  $('#again').onclick = () => { END = null; send({ t: 'back' }); if (R) { show('room'); paintRoom(); } };
  $('#home').onclick = () => send({ t: 'leave' });

  /* ---------- 說明 ---------- */
  setNight(root.classList.contains('night'));
  const help = $('#help');
  const tab = (n) => { help.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === n)); help.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== n; }); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('modebtn')) setNight(!root.classList.contains('night'));
    if (b.dataset.help) { $('#menud').close(); tab(b.dataset.help); help.showModal(); }
    if (b.dataset.tab) tab(b.dataset.tab);
    if ('close' in b.dataset) b.closest('dialog').close();
  });
  Object.values(ITEM).forEach((d) => { const r = el('div', '', $('#itemdl')); r.innerHTML = sym(d[3]); const dt = el('dt', '', r, d[0]); el('small', '', dt, d[2] + NB + '金幣'); el('dd', '', r, d[4]); });
  LICS.forEach(([n, v, l, u, f]) => {
    const d = el('details', '', $('#lics')), s = el('summary', '', d, n); el('small', '', s, v + '，' + l);
    const a = el('a', '', d, u); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer';
    const p = el('pre', '', d, '讀取中'); d.ontoggle = async () => { if (d.open && p.textContent === '讀取中') p.textContent = await fetch('licenses/' + f).then((r) => r.text()).catch(() => '讀取中'); };
  });
  // 對戰時不讓手機自動關閉螢幕，否則會斷線。
  let lock = null;
  setInterval(async () => {
    const want = (screen === 'game' || screen === 'room') && !document.hidden && navigator.wakeLock;
    if (want && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen').catch(() => null);
    else if (!want && lock) { lock.release(); lock = null; }
  }, 2000);

  show('lobby');
  if (sess) veil('重新連線中', '你的領地和分數都還在。', '離開房間');
  net.start((m) => { if (on[m.t]) on[m.t](m); }, (k) => { key = k; }).then(() => {
    ready = true;
    for (const e of document.querySelectorAll('.ver')) setText(e, net.version);
    if (sess) back(sess); else if (pending) net.enter(pending);
    pending = null;
  }).catch((e) => { console.error(e); sess = null; veil(); on.err({ m: '載入失敗，請重新整理網頁' }); });
});
