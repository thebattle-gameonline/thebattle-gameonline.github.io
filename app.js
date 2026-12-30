// THE BATTLE 畫面：結果由 rules.wasm 決定，這裡只負責顯示與送出操作。
import { net, clock } from './net.js';
import { createMap, mini } from './map.js';
import { createScene } from './scene.js';
import { createSound } from './sound.js';
import { createRooms } from './rooms.js';
import { face } from './faces.js';
import { createTour } from './tour.js';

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
const MAPS = [ // 順序和規則程式的 lands 相同
  ['經典競技場', '均衡無死角，拼正面推進'], ['雙島斷橋', '兩格橋相連，小心斷鏈'], ['環形空島', '正中央挖空，繞圈搶邊境'],
  ['金幣王國', '土地會冒出金幣，打下就拿走'], ['橫斷山脈', '山地較難打，打下多得 20\u00a0分']
];
const DOUBLE = 'M12 1 14.6 7.6 21.7 8 16.2 12.5 18 19.3 12 15.5 6 19.3 7.8 12.5 2.3 8 9.4 7.6ZM4 22.5H20'; // 雙倍懸賞
const PEAK = 'M1 21 9 5 13.5 13 16 9 23 21Z';
const TIMES = [[270, '4\u00a0分\u00a030\u00a0秒'], [360, '6\u00a0分鐘']];
const LV = [['基礎題', 1, 10, '#19C37D', 10], ['進階題', 2, 15, '#FFD60A', 25], ['魔王題', 4, 25, '#FF5A4D', 45]];
const ITEM = {
  guard: ['究級防護', '防護', 90, 'M12 2 21 5V12Q21 19 12 22Q3 19 3 12V5ZM8 12 11 15 16 9', '按一下，整片領土的邊緣升起防護牆。時間內對手不能攻擊、爆破或空降你的任何一格，也擋得下雷擊。4\u00a0分\u00a030\u00a0秒的局持續 7\u00a0秒，6\u00a0分鐘的局持續 8.5\u00a0秒。搶奪鐮刀擋不住。'],
  jam: ['一鍵干擾', '干擾', 40, 'M12 3V7M12 17V21M3 12H7M17 12H21M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12ZM12 11V13', '自動鎖定第 1\u00a0名的對手，自己第 1\u00a0名時鎖定第 2\u00a0名。迷霧塗鴉和時間壓縮輪流發射。'],
  cut: ['50/50 刪去', '刪去', 30, 'M3 7H21M3 17H21M7 3 17 21', '答題倒數時，按題目上方的按鈕，刪掉兩個錯誤選項，每題限用一次。'],
  cross: ['十字爆破', '爆破', 80, 'M12 1 14 9 22 6 16 12 22 18 14 15 12 23 10 15 2 18 8 12 2 6 10 9Z', '點選相鄰的對手領地，攻擊旁邊就會出現這個按鈕。把那一格和周圍的對手領地都炸回中立，對主堡無效。'],
  drop: ['空降傘', '空降', 90, 'M2 11Q12-4 22 11ZM4 11 12 21 20 11M12 11V21', '點選碰不到的遠處格子，行動按鈕會自動變成空降佔領。不能降落在主堡。'],
  spray: ['農藥', '農藥', 0, 'M12 2C6 2 3 6 3 11Q3 15 7 17V22H17V17Q21 15 21 11C21 6 18 2 12 2ZM8 10V12.5M16 10V12.5M10.5 18V22M13.5 18V22', '6\u00a0分鐘的局剩 3\u00a0分鐘、4\u00a0分\u00a030\u00a0秒的局剩 2\u00a0分鐘時，當時的第 1\u00a0名會得到一瓶，一局只有一瓶，不能購買。使用後，所有對手的畫面中間會跳出一題進階題，答完才能做其他事。正在答的題目會先暫停，之後從剩下的時間繼續。答對得 10\u00a0金幣，答錯或超時凍結 3\u00a0秒。免疫和究級防護都擋不住。']
};
ITEM.mine = ['地雷', '地雷', 0, 'M2 12A10 9.5 0 0 1 22 12L19.5 16 17 11.5 14.5 16 12 11.5 9.5 16 7 11.5 4.5 16ZM3 18.5Q12 25 21 18.5', '金幣達到標準時，地圖下方就會出現「設置地雷？」，按「是」就埋好。4\u00a0分\u00a030\u00a0秒的局要 50\u00a0金幣，6\u00a0分鐘的局要 60\u00a0金幣。系統會把地雷藏在你最容易被攻擊的邊境，只有你看得到鋸齒圖示。對手攻擊那一格時，攻擊會取消，AP\u00a0照扣，並且凍結 2.5\u00a0秒，你得到 10\u00a0金幣。一次只能埋一個，格子被別的方式奪走時，地雷也會消失。', '50\u00a0或 60\u00a0金幣'];
ITEM.trade = ['領土互換', '互換', 120, 'M3 8H18M13 3 18 8 13 13M21 16H6M11 11 6 16 11 21', '金幣達到 120\u00a0時，地圖下方就會出現「領土互換？」，按「是」再選一位對手，雙方的領地和主堡位置立刻對調，陣營和顏色不變。強化、主堡耐久和埋好的地雷跟著領土走；總分、AP、金幣和道具都維持不變。'];
const STAR = 'M12 1 15 8.6 23 9 16.8 14.2 19 22.3 12 17.8 5 22.3 7.2 14.2 1 9 9 8.6Z';
const QUEST = [ // 秘密密令，順序和規則程式的種類相同：完整說明、地圖上方的簡短說明
  null, ['連續答對 3\u00a0題<wbr>進階題', '連續答對進階題'], ['打開 5\u00a0個問號箱，<wbr>黃金寶箱也算', '打開問號箱或黃金寶箱'], ['使用 2\u00a0次一鍵干擾，<wbr>迷霧或壓縮都算', '使用一鍵干擾'],
  ['累積得到 250\u00a0金幣，<wbr>花掉的也算', '累積得到金幣'], ['攻打任何一位對手的<wbr>主堡 1\u00a0次', '攻打對手的主堡'], ['開戰 10\u00a0秒後，<wbr>連續 20\u00a0秒保持第一名', '連續保持第一名']
];
const JAM = { // 一鍵干擾的兩種效果
  fog: ['迷霧塗鴉', '迷霧', 'M8 9H16V22H8ZM10 9V5H14V9M17 4H18M20 2H21M20 6H21', '遮住選項，要用手指或滑鼠擦開才能作答。'],
  rush: ['時間壓縮', '壓縮', 'M5 2H19M5 22H19M6 2Q6 9 12 12Q18 9 18 2M6 22Q6 15 12 12Q18 15 18 22', '下一題限時減半，最少保留 7\u00a0秒。']
};
const LICS = [
  ['Go 標準函式庫與執行環境', '1.27.5', 'BSD-3-Clause', 'https://go.dev', 'Go-BSD-3-Clause.txt'],
  ['Trystero（core 與 nostr）', '0.27.0', 'MIT', 'https://github.com/dmotz/trystero', 'Trystero-MIT.txt'],
  ['noble-secp256k1', '3.2.0', 'MIT', 'https://github.com/paulmillr/noble-secp256k1', 'noble-secp256k1-MIT.txt'],
  ['Space Grotesk', '字型', 'OFL-1.1', 'https://fonts.google.com/specimen/Space+Grotesk', 'SpaceGrotesk-OFL-1.1.txt'],
  ['JetBrains Mono', '字型', 'OFL-1.1', 'https://fonts.google.com/specimen/JetBrains+Mono', 'JetBrainsMono-OFL-1.1.txt'],
  ['Noto Sans TC', '字型', 'OFL-1.1', 'https://fonts.google.com/noto/specimen/Noto+Sans+TC', 'NotoSansTC-OFL-1.1.txt']
];
const BLADE = 'M21.6 3.4C13.5-1.6 2.6 2 .9 14.6 4.6 8.2 11.4 5.7 19.8 8.1Z', SHAFT = 'M19.6 1 22.2 2 12.6 23.6 10 22.6Z', GRIP = 'M16.9 12.4 21.4 14.4 20.6 16.3 16.1 14.3Z';
const HALF = 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20ZM12 2V22M4.9 4.9V19M8.4 2.7V21.3'; // 總分減半：塗掉一半的圓
const NB = '\u00a0';
const TAG = { // 排行榜的狀態小圖示
  want: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20ZM12 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12ZM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6Z',
  crown: 'M3 21H21L23 7 16 12 12 3 8 12 1 7Z', fire: 'M13 1Q14 7 18 11Q22 17 17 21.5Q12 24.5 7 21.5Q2 17 6 10.5Q8 13 9.5 13Q8.5 6 13 1Z', fog: 'M6 18a5 5 0 0 1 0-10a7 7 0 0 1 13-1a5.5 5.5 0 0 1-1 11Z', rush: 'M5 2H19V6L14 12 19 18V22H5V18L10 12 5 6Z'
};

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.append(e); return e; };
const sym = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const setText = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const setAttr = (e, k, v) => { if (e.getAttribute(k) !== '' + v) e.setAttribute(k, v); }; // 內容沒變就不寫入，省下重新排版
const setOff = (e, v) => { if (e.disabled !== v) e.disabled = v; };
const setHide = (e, v) => { if (e.hidden !== v) e.hidden = v; };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const phone = matchMedia('(max-width:859px) and (max-aspect-ratio:1/1)');

document.addEventListener('DOMContentLoaded', () => {
  let ready = false, pending = null, sess = null, form = null;
  let R = null, G = null, END = null, screen = '';
  let fighting = false, endT = 0, wait = 0, qEnd = 0, holdEnd = 0;
  let target = -1, blast = false, scene = null, safeT = [], wallT = [], wallK = '', sys = { next: 0, bounty: 0, shock: 0 }, evT = { kind: '', at: 0 }, fights = [], sceneT = 0, boltT = 0, lastSec = 0, zapT = 0, lastPre = 0, rooms = null, asks = [], busy = 0, sentQ = 0, sentI = -1, wiped = 0, fogQ = 0, board = null, news = [], newsT = 0, saidFinal = false;
  let alertT = 0, apLag = 0, lockT = 0;
  let rp = null, froze = 0, rpOpen = 0, rpEnd = 0, rpHold = 0, rpSent = 0, rpPick = -1, rpMs = 0, rpT = 0, rpNum = 0; // 搶奪鐮刀：froze 是對戰停住的時間，rpOpen 是題目出現的時間
  let stunT = 0, stunOn = false, wardT = [], swapOn = false; // 踩到地雷凍結到什麼時候；究級防護到什麼時候；是不是正在選互換的對手
  let leadAt = 0, lastH = ''; // 密令：從什麼時候開始是第一名；最近記下的題目
  let gas = null, gasEnd = 0, gasHold = 0, gasSent = 0, gasPick = -1; // 農藥的強迫題
  let tour = false, hush = false; // 正在看動畫導覽：畫面用準備好的資料，不送出操作，音樂維持大廳的
  try { sess = JSON.parse(store.get(sessionStorage, 'seat')); } catch { /* 沒有保存的座位 */ }

  const snd = createSound(store.get(localStorage, 'mute') === '1', store.get(localStorage, 'tune') !== '0'), sfx = (...a) => { if (!hush) snd.play(...a); };
  const showMute = () => document.querySelectorAll('.mute').forEach((muteB) => { const off = snd.muted; muteB.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M2 8.5H7L13 3V21L7 15.5H2Z"/><path d="${off ? 'M16.5 9 22 15M22 9 16.5 15' : 'M16.5 8.5Q19 12 16.5 15.5M19.5 5.5Q24 12 19.5 18.5'}"/></svg>`; muteB.classList.toggle('off', off); muteB.setAttribute('aria-pressed', off); muteB.title = off ? '開啟聲音' : '靜音'; });
  const showTune = () => document.querySelectorAll('.tunebtn').forEach((b) => { b.textContent = '背景音樂：' + (snd.tune ? '開' : '關'); });
  document.querySelectorAll('.mute').forEach((b) => { b.onclick = () => { const off = !snd.muted; store.set(localStorage, 'mute', off ? '1' : null); snd.mute(off); showMute(); }; });
  document.querySelectorAll('.tunebtn').forEach((b) => { b.onclick = () => { snd.tune = !snd.tune; store.set(localStorage, 'tune', snd.tune ? null : '0'); showTune(); }; });
  showMute(); showTune();
  const leftSec = () => (endT - (rp ? froze : clock())) / 1000;

  /* ---------- 連線 ---------- */
  const send = (m) => { if (!tour) net.send(m); };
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
    store.set(localStorage, 'seat', s ? JSON.stringify({ ...s, at: clock(), live: clock() }) : null);
  };
  // 分頁還在使用座位時持續登記，其他分頁就不會顯示「回到房間」而搶走它。
  const hold = (live) => {
    if (!sess) return;
    let s = null;
    try { s = JSON.parse(store.get(localStorage, 'seat')); } catch { /* 沒有保存的座位 */ }
    if (s && s.key === sess.key) store.set(localStorage, 'seat', JSON.stringify({ ...s, at: clock(), live }));
  };
  addEventListener('pagehide', () => { snap(); hold(0); });
  addEventListener('pageshow', () => hold(clock()));
  setInterval(() => { hold(clock()); if (screen === 'lobby') lobbyBack(); }, 3000);
  let key = '';
  const on = {
    joined(m) { setSess({ code: m.code, nick: nick.value.trim(), key }); veil(); END = null; },
    asks: onAsks,
    seek(m) { if (m.wait) veil('等房主同意', '房主按下同意後，就會自動進入房間。', '取消'); else if (!m.resume) veil('尋找房間中', '通常幾秒內就會連上。', '取消'); },
    lost(m) { if (m.v) veil('重新連線中', '你的領地和分數都還在。', '離開房間'); else veil(); },
    warn(m) { toast(m.m); if (G) say('注意，' + m.m, true); },
    gone(m) { on.left(); toast(m.m); },
    moved() { sess = null; store.set(sessionStorage, 'seat', null); veil(); R = G = END = null; show('lobby'); toast('已經在另一個視窗繼續'); },
    left() { setSess(null); veil(); R = G = END = null; show('lobby'); lobbyBack(); },
    err(m) { veil(); const e = $('.err', form || $('#fjoin')) || $('.err'); e.textContent = m.m; e.hidden = false; if (e.getBoundingClientRect().bottom > innerHeight) toast(m.m); },
    no(m) { busy = 0; sentQ = gasSent = rpSent = 0; toast(m.m); if (G) paint(); },
    room(m) { R = m; if (!END || screen !== 'game') G = null; if (!END) show('room'); announce(); if (screen === 'room') paintRoom(); }, // 頒獎時還在對戰畫面，等切到結算才清掉
    game: onGame,
    end: onEnd
  };

  const closePod = () => { $('#pod').hidden = true; $('#game').inert = false; };
  function show(name) {
    if (name === screen) return;
    screen = name;
    if (name !== 'game') closePod();
    if (name !== 'room') { clearInterval(roll); roll = dice = 0; locked1 = -1; nudged = seen = false; }
    root.classList.toggle('fixed', name === 'game');
    for (const id of ['lobby', 'room', 'game', 'end']) $('#' + id).hidden = id !== name;
    if (name !== 'game') { $('#menud').close(); board = null; }
    if (name === 'lobby') { lobbyBack(); R = null; }
    snd.music(name === 'lobby' || name === 'room' ? name : tour ? 'lobby' : '');
    if (rooms) rooms.look(name === 'lobby');
    announce(); drawAsks();
    scrollTo(0, 0);
  }
  // 公開房間還在等人時，由房主公告到大廳
  function announce() {
    if (rooms) rooms.host(R && R.pub && !G && R.players[R.you].host ? { c: R.code, h: R.players[R.you].n, n: R.players.length, m: R.cap } : null);
  }
  function onAsks(m) {
    if (m.list.length > asks.length) { sfx('knock'); }
    asks = m.list; drawAsks();
  }
  function drawAsks() { // 有人想加入：房主在等待房間或結算畫面都能回覆
    const box = $('#asks');
    if (screen !== 'room' && screen !== 'end') { box.hidden = true; if (screen === 'lobby') asks = []; return; }
    box.hidden = !asks.length; box.textContent = '';
    asks.forEach((a) => {
      const r = el('div', 'ask', box); el('b', '', r, a.n); el('span', '', r, '想加入房間');
      for (const [t, v] of [['同意', true], ['拒絕', false]]) { const b = el('button', 'btn' + (v ? ' yes' : ''), r, t); b.type = 'button'; b.setAttribute('aria-label', t + a.n + '加入'); b.onclick = () => send({ t: 'allow', id: a.id, v }); }
    });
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
  // 這個瀏覽器做過的題目：每種難度一串識別碼，最近的在最後面。識別碼由題目內容算出，題庫更新後，只有改過的題目會重新算成沒做過。
  const IDS = 5, cutIds = (s) => s.match(/.{5}/g) || [];
  const seenIds = () => {
    let s = null; try { s = JSON.parse(store.get(localStorage, 'seen')); } catch { /* 沒有紀錄 */ }
    if (s && s.v === 2 && Array.isArray(s.q)) return [0, 1, 2].map((i) => typeof s.q[i] === 'string' ? s.q[i] : '');
    if (s && s.v === '1.10.0' && Array.isArray(s.q)) return [0, 1, 2].map((i) => (s.q[i] || []).map((n) => net.ids[i].substr(n * IDS, IDS)).join('')); // 1.10.0 記的是題號，換成識別碼
    return ['', '', ''];
  };
  // 建立或加入房間時帶進去的題號
  const seenQ = () => seenIds().map((s, i) => { const at = new Map(cutIds(net.ids[i]).map((h, n) => [h, n])); return cutIds(s).map((h) => at.get(h)).filter((n) => n !== undefined); });
  function remember(lv, h) { // 看到題目就記下來，中途離開也不會漏
    if (!h || h === lastH || tour) return;
    lastH = h;
    const q = seenIds(); q[lv] = cutIds(q[lv]).filter((x) => x !== h).join('') + h;
    store.set(localStorage, 'seen', JSON.stringify({ v: 2, q }));
  }
  function submit(f, m) {
    form = f;
    document.querySelectorAll('.err').forEach((e) => { e.hidden = true; });
    m.nick = nick.value.trim();
    if (!m.nick) { on.err({ m: '請先輸入暱稱' }); nick.focus(); return; }
    store.set(localStorage, 'nick', m.nick);
    if (ready) net.enter({ ...m, seen: seenQ() }); else { pending = m; veil('載入中', '第一次開啟要下載遊戲程式。', '取消'); }
  }
  $('#fjoin').onsubmit = (e) => { e.preventDefault(); if (code.value.length === 4) submit(e.target, { t: 'join', code: code.value }); };
  let pub = store.get(localStorage, 'pub') !== '0';
  const showPub = () => { $('#pub').setAttribute('aria-pressed', pub); $('#priv').setAttribute('aria-pressed', !pub); setText($('#pubtip'), pub ? '大廳的人都看得到房號和你的暱稱，加入要你同意。' : '不會列在大廳，知道房號的人可以直接加入。'); };
  for (const [id, v] of [['#pub', true], ['#priv', false]]) $(id).onclick = () => { pub = v; store.set(localStorage, 'pub', v ? null : '0'); showPub(); };
  showPub();
  $('#fnew').onsubmit = (e) => { e.preventDefault(); submit(e.target, { t: 'create', cap, v: pub }); };
  function paintRooms(l, done) {
    const box = $('#rooms'), top = box.scrollTop; box.textContent = '';
    setText($('#openn'), l.length ? l.length + NB + '間' : '');
    if (!l.length) { el('p', 'none', box, done ? '現在沒有公開的房間，自己開一間吧。' : '正在尋找房間'); return; }
    l.forEach((r) => {
      const full = r.n >= r.m, b = el('button', 'rm1 press', box); b.type = 'button'; b.disabled = full;
      el('b', 'num', b, r.c); el('span', '', b, r.h + (/[\x21-\x7e]$/.test(r.h) ? ' ' : '') + '的房間'); el('i', 'num', b, `${r.n}/${r.m}`); el('em', '', b, full ? '已滿' : '申請加入');
      b.onclick = () => submit($('.open'), { t: 'join', code: r.c });
    });
    box.scrollTop = top;
  }
  paintRooms([], false);
  function lobbyBack() { // 關掉分頁再回來時，可以回到剛才的房間
    let s = null;
    try { s = JSON.parse(store.get(localStorage, 'seat')); } catch { /* 沒有保存的座位 */ }
    const b = $('#back');
    b.hidden = !(s && clock() - s.at < 6e5 && clock() - (s.live || 0) > 1e4);
    if (!b.hidden) { b.textContent = '回到房間 ' + s.code; b.onclick = () => { if (ready) back({ code: s.code, nick: s.nick, key: s.key }); }; }
  }

  /* ---------- 動畫導覽 ---------- */
  const ask = $('#tourd'), asked = () => store.set(localStorage, 'tour', '1');
  function startTour() {
    asked(); ask.close();
    if (tour || screen !== 'lobby') return;
    tour = true;
    createTour({
      name: nick.value.trim() || '我', calm: calm.matches, tile: (i) => board.tiles[i].e, hush: (v) => { hush = v; },
      game: (m) => { if (m) onGame(m); else { G = null; $('#notes').textContent = ''; } }, // 每次重播都從頭畫一次
      pick: (i) => { target = i; sfx('click'); paint(); },
      done: () => { tour = false; $('#game').classList.remove('touring'); G = rp = gas = null; clearTimeout(rpT); clearTimeout(lockT); apLag = 0; swapOn = false; $('#reap').hidden = $('#gas').hidden = true; show('lobby'); $('#tourb').focus({ preventScroll: true }); }
    });
    $('#game').inert = true; $('#game').classList.add('touring');
  }
  $('#tourgo').onclick = $('#tourb').onclick = startTour;
  $('#tourno').onclick = () => ask.close();
  ask.onclose = asked; // 按跳過或 Esc 都算問過了，下次不再擋路

  /* ---------- 等待房間 ---------- */
  let roll = 0, dice = 0, locked1 = -1, nudged = false, seen = false; // 隨機抽選的動畫、看過的抽選次數、上次鎖定的地圖、是否已捲到選地圖的位置、是否畫過這個房間
  const steps = ['玩家準備', '選擇地圖', '開始對戰'].map((t, i) => { const e = el('li', '', $('.steps')); el('b', 'num', e, i + 1); el('span', '', e, t); return e; });
  const times = TIMES.map(([s, t]) => { const b = el('button', 'press', $('.times')); b.type = 'button'; el('b', '', b, t); b.onclick = () => { sfx('click'); send({ t: 'time', i: s }); }; return b; });
  // 一次顯示一張地圖，用左右箭頭換。輪到房主選時，換到哪一張就鎖定哪一張；還沒輪到時，每個人都能先翻閱。
  let look = 0, mayPick = false;
  const arrow = (d, t) => { const b = el('button', 'marr press', $('.maps')); b.type = 'button'; b.setAttribute('aria-label', t); b.innerHTML = sym(d < 0 ? 'M16 3 7 12 16 21' : 'M8 3 17 12 8 21'); b.onclick = () => turn(d); return b; };
  const back1 = arrow(-1, '上一張地圖'), card = el('button', 'mcard press', $('.maps')), next1 = arrow(1, '下一張地圖'), dots = el('div', 'mdots', $('.maps'));
  card.type = 'button'; const pic = el('span', 'pic', card), mname = el('b', '', card), mtext = el('small', '', card), seal = el('i', 'seal', card);
  dots.setAttribute('aria-hidden', 'true'); MAPS.forEach(() => el('i', '', dots));
  card.onclick = () => { if (!roll && mayPick && R.map !== look) { sfx('click'); send({ t: 'map', i: look }); } };
  function turn(d) {
    if (roll || !R || !mayPick && R.map >= 0) return;
    look = (look + d + MAPS.length) % MAPS.length; sfx('click');
    if (mayPick) send({ t: 'map', i: look });
    paintRoom();
    if (!calm.matches) for (const e of [pic.firstChild, mname]) e.animate([{ transform: `translateX(${d * 46}px)`, opacity: .1 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
  addEventListener('keydown', (e) => {
    if (screen !== 'room' || e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') || e.target.closest && e.target.closest('input')) return;
    e.preventDefault(); turn(e.key === 'ArrowLeft' ? -1 : 1);
  });
  function paintCard() {
    const cols = R.players.map((p) => SIDE[p.c][0]), land = R.lands[look], k = look + land + cols;
    if (pic.dataset.k !== k) { pic.dataset.k = k; pic.className = 'pic p' + look; pic.innerHTML = mini(land, cols); el('em', '', pic, [...land].filter((c) => !' ox'.includes(c)).length + NB + '格'); }
    setText(mname, MAPS[look][0]); setText(mtext, MAPS[look][1]);
    [...dots.children].forEach((e, i) => e.classList.toggle('on', i === look));
  }
  $('#dice').onclick = () => { if (!roll) { sfx('click'); send({ t: 'map', i: MAPS.length }); } };
  // 隨機抽選：所有人都看到光框輪流跳動，最後停在抽中的地圖
  function rollMaps() {
    clearInterval(roll);
    const n = MAPS.length, stop = R.map + n * 3; let k = 0;
    roll = setInterval(() => {
      if (!R || screen !== 'room') return;
      look = k % n; paintCard(); card.classList.add('lit');
      if (k++ < stop) { sfx('click'); return; }
      clearInterval(roll); roll = 0; paintRoom();
    }, 105);
  }
  function paintSetup(me, all, ready, total) {
    const host = me.host, first = !seen; seen = true;
    if (R.dice > dice) { dice = R.dice; if (R.map >= 0 && !first && !calm.matches) rollMaps(); }
    const map = roll ? -1 : R.map, now = !all ? 0 : map < 0 ? 1 : 2;
    steps.forEach((e, i) => { const c = i < now || i === 1 && map >= 0 ? 'done' : i === now ? 'now' : ''; if (e.className !== c) e.className = c; });
    setText(steps[0].lastChild, total > 1 ? (innerWidth < 860 ? '準備 ' : '玩家準備 ') + `${ready}/${total}` : '等待好友');
    $('.setup').classList.toggle('open', host && all);
    TIMES.forEach(([s], i) => { times[i].setAttribute('aria-pressed', R.secs === s); times[i].disabled = !host; });
    mayPick = host && all;
    if (map >= 0) look = map;
    paintCard();
    const free = !roll && (mayPick || map < 0);
    card.setAttribute('aria-pressed', map >= 0); card.disabled = !mayPick || !!roll; card.classList.toggle('dimmed', !roll && map < 0 && !mayPick); if (!roll) card.classList.remove('lit');
    setText(seal, map >= 0 ? '已鎖定' : mayPick && !roll ? '按這裡選定' : ''); seal.hidden = !seal.textContent;
    back1.disabled = next1.disabled = !free;
    $('#dice').hidden = !host; $('#dice').disabled = !all || !!roll;
    setText($('.mtip'), roll ? '隨機抽選中' : map >= 0 ? host && all ? `已鎖定${MAPS[map][0]}，開始前都能改選。` : `已鎖定${MAPS[map][0]}。` : host ? all ? '按左右箭頭選地圖，或按隨機抽一張。' : '所有人準備好後，就能選地圖。' : '所有人準備好後，由房主選擇。');
    if (map !== locked1) { if (map >= 0 && !first) sfx('stamp'); locked1 = map; }
    if (!all) nudged = false; else if (host && !nudged) { nudged = true; if (phone.matches || innerHeight <= 520) $('.mset').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' }); }
    return map;
  }
  const slots = SIDE.map(() => { const s = el('div', 'slot', $('.rgrid')); s.innerHTML = '<div class="sym"></div><div class="info"><span class="who"><b></b><span></span></span><span class="stk"></span></div>'; return s; });
  function paintRoom() {
    setText($('.rcode'), R.code); setText($('#kind'), R.pub ? '公開' : '私人');
    setText($('#rnote'), R.pub ? '這間房間列在大廳，有人申請時，由房主決定是否同意。' : `把房號傳給好友，2${NB}到 6${NB}人就能開戰。`);
    const used = R.players.map((p) => p.c), free = SIDE.map((_, i) => i).filter((i) => !used.includes(i));
    $('.rgrid').dataset.n = R.cap;
    slots.forEach((s, i) => {
      const p = R.players[i], c = p ? p.c : free[i - R.players.length];
      s.hidden = i >= R.cap;
      s.className = 'slot' + (p ? p.on ? '' : ' off' : ' none');
      s.style.setProperty('--c', p ? SIDE[c][0] : 'transparent');
      const mood = !p ? 'none' : !p.on ? 'off' : p.host || p.ready ? 'ready' : 'idle', y = $('.sym', s);
      if (y.dataset.k !== c + mood) { y.dataset.k = c + mood; y.innerHTML = p ? face(c, SIDE[c][1], mood) : sym(SIDE[c][1]); }
      setText($('.who b', s), p ? p.n + (i === R.you ? '（你）' : '') : '空位');
      setText($('.who span', s), p ? SIDE[c][2] : '等待好友');
      const k = $('.stk', s), ok = p && (p.host || p.ready);
      k.className = 'stk' + (ok && p.on ? ' ok' : '');
      setText(k, !p ? '空位' : !p.on ? '斷線中' : p.host ? '房主' : p.ready ? '已準備' : p.back ? '準備中' : '看結果中');
    });
    const me = R.players[R.you], rest = R.players.filter((p) => !p.host), all = rest.length > 0 && rest.every((p) => p.ready && p.on), b = $('#ready');
    const map = paintSetup(me, all, rest.filter((p) => p.ready && p.on).length + 1, R.players.length);
    b.disabled = me.host && (!all || map < 0);
    b.className = 'btn flat go' + (me.host ? ' start' : me.ready ? '' : ' set');
    setText(b, me.host ? '開始對戰' : me.ready ? '取消準備' : '我準備好了');
    b.onclick = () => send(me.host ? { t: 'start' } : { t: 'ready', v: !me.ready });
    setText($('#rtip'), me.host ? !rest.length ? '還差 1' + NB + '個人，就能開戰。' : !all ? '等所有人準備好，就能選地圖。' : map < 0 ? '大家都準備好了，請選地圖。' : '地圖已鎖定，可以開始對戰。' : !me.ready ? '準備好時，請按「我準備好了」。' : map < 0 ? '準備好了，等房主選地圖。' : '準備好了，等房主開始對戰。');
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
  const lvEl = LV.map((l, i) => { const b = el('button', 'lv press', $('.lvs')); b.type = 'button'; b.style.setProperty('--c', l[3]); el('b', '', b, l[0]); el('span', '', b, `+${l[1]}${NB}AP，${l[2]}${NB}秒`); el('small', '', b, `+${l[4]}${NB}金幣，答錯凍結${NB}${[2, 3, 5][i]}${NB}秒`); const k = el('em', '', b); k.setAttribute('aria-hidden', 'true'); for (let n = 0; n < 3; n++) el('i', n <= i ? 'on' : '', k); if (i === 2) b.classList.add('boss'); b.onclick = () => { if (busy > clock()) return; busy = clock() + 600; sfx('click'); send({ t: 'ask', lv: i }); }; return b; });
  const optEl = [0, 1, 2, 3].map((i) => { const b = el('button', 'opt press', $('.opts')); b.type = 'button'; el('i', 'num', b); el('span', '', b); b.onclick = () => { const q = G.me.q; if (sentQ === q.id) return; sentQ = q.id; sentI = i; sfx('click'); b.classList.add('sent'); send({ t: 'ans', q: q.id, i }); }; return b; });
  const quick = (id, box, html) => { const b = $(box); b.innerHTML = sym(ITEM[id][3]) + html; b.onclick = () => { if (busy > clock()) return; busy = clock() + 500; b.disabled = true; send({ t: 'item', item: id, i: -1 }); }; return b; };
  const guardB = quick('guard', '#bguard', '<span><b>究級防護</b><small></small></span>'), jamB = quick('jam', '#bjam', '<i class="cool"></i><span><b></b><small></small></span><em></em>'), cutB = quick('cut', '#bcut', '<span><b>50/50</b><small></small></span>');
  const sprayB = quick('spray', '#bspray', '<span><b>農藥</b><small>全體出題</small></span>');
  /* 地雷和領土互換：金幣達到標準時，地圖下方就一直有小按鈕 */
  $('#mineok').onclick = () => { if (busy > clock()) return; busy = clock() + 500; sfx('click'); send({ t: 'item', item: 'mine', i: -1 }); paintAsk(); };
  $('#tradeok').onclick = () => { swapOn = !swapOn; sfx('click'); paintAsk(); };
  function paintAsk() {
    const me = G.me, off = !!gas || !!rp || stunned() || busy > clock(), laid = me.mine >= 0;
    const flip = (id, on) => { const e = $(id); if (e.hidden === on) { e.hidden = !on; if (on) sfx('ready'); } };
    flip('#askmine', !G.over && me.coin >= me.layAt);
    setText($('#askmine b'), laid ? '地雷\u200b已埋好' : '設置\u200b地雷？'); setText($('#askmine small'), laid ? '等人來踩' : me.layAt + NB + '金幣'); setHide($('#mineok'), laid); setOff($('#mineok'), off || !me.lay);
    const can = !G.over && me.coin >= ITEM.trade[2] && G.players.some((p, i) => i !== G.you && !p.out); if (!can || off && busy <= clock()) swapOn = false;
    flip('#asktrade', can); setOff($('#tradeok'), off); setAttr($('#tradeok'), 'aria-expanded', swapOn);
    setText($('#tradeok'), swapOn ? '取消' : '是'); setHide($('#swap'), !swapOn);
    if (!swapOn) return;
    const box = $('#swapl'), l = G.players.map((p, i) => [p, i]).filter(([p, i]) => i !== G.you && !p.out).sort(([a], [b]) => a.rank - b.rank), k = l.map(([p, i]) => i + p.c + ':' + G.tiles.filter((t) => t[0] === i).length).join();
    if (box.dataset.k === k) return;
    box.dataset.k = k; box.textContent = '';
    l.forEach(([p, i]) => { const b = el('button', '', box); b.type = 'button'; b.style.setProperty('--c', tint(i)); b.innerHTML = sym(SIDE[p.c][1]); el('span', '', b, p.n); el('i', '', b, G.tiles.filter((t) => t[0] === i).length + NB + '格');
      b.onclick = () => { if (busy > clock()) return; busy = clock() + 700; swapOn = false; sfx('click'); send({ t: 'item', item: 'trade', i }); paintAsk(); }; });
  }
  const stunned = () => stunT > (rp ? froze : clock());
  /* 農藥：強迫題在畫面中間，答完前蓋住其他操作 */
  const gasEl = [0, 1, 2, 3].map((i) => { const b = el('button', 'opt press', $('.gopts')); b.type = 'button'; b.lang = 'en'; el('i', 'num', b); el('span', '', b); b.onclick = () => { if (!gas || !gas.q || gasSent === gas.q.id) return; gasSent = gas.q.id; gasPick = i; sfx('click'); send({ t: 'ans', q: gas.q.id, i }); paintGas(); }; return b; });
  function paintGas() {
    const box = $('#gas'), on = !!gas && !G.over && !rp, opened = on && box.hidden, cover = on || !!rp;
    setHide(box, !on); $('#game').classList.toggle('cover', cover);
    document.querySelectorAll('#game>.top,#game>.news,#game>.map,#game>.quiz,#game>.items').forEach((e) => { if (e.inert !== cover) e.inert = cover; });
    if (!on) return;
    if (opened) { $('#menud').close(); $('#help').close(); $('.gbox').focus({ preventScroll: true }); }
    const q = gas.st > 1 ? gas.q : null, done = !!q && q.ans !== undefined, qe = $('.gq'), by = $('.gby'), k = q ? q.id + '-' + done : gas.st + gas.ph;
    by.textContent = ''; const n = el('b', '', by, G.players[gas.by].n); n.style.setProperty('--c', tint(gas.by)); el('i', '', by, '對你噴藥');
    $('.gopts').hidden = !q; qe.classList.toggle('wait', !q);
    if (qe.dataset.k !== k) {
      qe.dataset.k = k; qe.textContent = '';
      if (q) { const s = el('span', '', qe); s.append(q.pre); el('u', '', s, done ? q.opts[q.ans] : NB); s.append(q.post); } else qe.textContent = gas.st < 2 ? '手上的題目結束後，馬上出題' : G.me.alone ? '等對手連回來出題' : '對手正在出題';
    }
    if (q) gasEl.forEach((b, i) => {
      const right = done && i === q.ans, bad = done && i === q.pick && !right;
      b.className = 'opt press' + (right ? ' right' : bad ? ' wrong' : done ? ' dim' : gasSent === q.id && gasPick === i ? ' sent' : '');
      setText(b.firstChild, right ? '✓' : bad ? '✕' : 'ABCD'[i]); setText(b.lastChild, q.opts[i]); b.disabled = gas.ph !== 'ask' || stunned();
    });
    drawGas(clock());
  }
  function drawGas(now) { // 倒數
    if (!gas || $('#gas').hidden) return;
    const b = $('.gbar'), q = gas.q, ask = gas.st > 1 && gas.ph === 'ask', l = Math.max(0, gasEnd - Math.max(now, stunT)), h = Math.ceil(Math.max(0, gasHold - now) / 1000), end = gas.st > 1 && gas.ph === 'hold';
    const c = 'bar gbar' + (ask ? l <= 5000 ? ' hurry' : '' : end ? q.ok ? ' good' : ' bad' : ' pick'); if (b.className !== c) b.className = c;
    b.firstChild.style.transform = `scaleX(${ask ? Math.min(1, l / 15000) : 0})`;
    setText(b.lastChild, ask ? `剩 ${Math.min(15, Math.ceil(l / 1000))} 秒` : end ? q.ok ? `答對，+10 金幣：${q.base} ${q.zh}` : `${q.pick === -2 ? '超時' : '答錯'}，凍結 ${h} 秒：${q.base} ${q.zh}` : gas.ph === 'hold' && !q.ok ? `還在凍結，剩 ${h} 秒` : gas.ph === 'lock' ? '正在核對答案' : '準備作答');
  }
  /* 搶奪鐮刀：對戰暫停，先倒數 3 秒，再讓所有人同時看到同一題 */
  const xEl = [0, 1, 2, 3].map((i) => { const b = el('button', 'opt press', $('.xopts')); b.type = 'button'; b.lang = 'en'; el('i', 'num', b); el('span', '', b); b.onclick = () => { const now = clock(); if (!rp || rp.st !== 2 || now < rpOpen || rpSent === rp.id || rp.pick >= 0) return; rpSent = rp.id; rpPick = i; rpMs = now - rpOpen; sfx('click'); send({ t: 'reap', q: rp.id, i }); paintReap(); }; return b; });
  $('.xart').innerHTML = `<svg viewBox="-1 -1 25 26" aria-hidden="true"><path class="w" d="${GRIP}"/><path class="w" d="${SHAFT}"/><path d="${BLADE}"/><path class="s" d="M4 8.6C7.4 5 12 3.6 17 4.3"/></svg>`;
  const secs = (ms) => (Math.floor(ms / 10) / 100).toFixed(2) + NB + '秒';
  function paintReap() {
    const o = $('#reap'), opened = rp && o.hidden, now = clock();
    setHide(o, !rp); $('#game').classList.toggle('reaping', !!rp);
    if (!rp) return;
    if (rp.st < 3) setText($('.xbox header span'), '對戰暫停');
    if (opened) { $('#menud').close(); $('#help').close(); $('.xbox').focus({ preventScroll: true }); rpNum = 9; }
    const on = rp.st > 1 && now >= rpOpen, end = rp.st > 2, mine = rp.pick >= 0 ? rp.pick : rpSent === rp.id ? rpPick : -1;
    $('.xin').hidden = on; $('.xask').hidden = !on; $('.xopts').hidden = end; $('.xbox').classList.toggle('done', end);
    if (on) {
      const qe = $('.xq'), k = rp.id + '-' + end;
      if (qe.dataset.k !== k) { qe.dataset.k = k; qe.textContent = ''; const s = el('span', '', qe); s.append(rp.q.pre); el('u', '', s, end ? rp.q.opts[rp.ans] : NB); s.append(rp.q.post); }
      setText($('.xzh'), end ? `${rp.base} ${rp.zh}` : mine < 0 ? '答對而且最快的人，就能搶到鐮刀' : `你用了 ${secs(rp.pick >= 0 ? rp.ms : rpMs)}，時間到一起揭曉`);
      xEl.forEach((b, i) => { b.className = 'opt press' + (mine === i ? ' sent' : mine >= 0 ? ' dim' : ''); setText(b.firstChild, 'ABCD'[i]); setText(b.lastChild, rp.q.opts[i]); b.disabled = mine >= 0; });
    } else delete $('.xq').dataset.k;
    // 玩家：作答中只顯示誰答完了，揭曉後依名次列出答案、用時和被收割的東西
    const P = G.players, box = $('.xwho'), ok = (i) => end && rp.picks[i] === rp.ans, key = end ? 'end' + rp.id : on + rp.done.join() + rp.id;
    if (box.dataset.k !== key) {
      box.dataset.k = key; box.textContent = '';
      const l = P.map((_, i) => i).filter((i) => !P[i].out);
      if (end) l.sort((a, b) => (b === rp.win) - (a === rp.win) || ok(b) - ok(a) || (rp.picks[a] < 0) - (rp.picks[b] < 0) || rp.times[a] - rp.times[b]);
      l.forEach((i) => {
        const e = el('li', i === rp.win && end ? 'win' : rp.done[i] ? 'yes' : '', box), n = el('b', '', e); n.style.setProperty('--c', tint(i)); n.innerHTML = sym(SIDE[P[i].c][1]); el('span', '', n, P[i].n); if (i === G.you) el('u', '', n, '(你)');
        if (!end) { el('em', '', e, rp.done[i] ? '已作答' : on ? '作答中' : '準備'); return; }
        const pick = rp.picks[i], [g, v] = rp.got[i];
        const w = el('span', 'xp ' + (ok(i) ? 'ok' : 'no'), e, pick < 0 ? '沒有作答' : (ok(i) ? '✓ ' : '✕ ')); if (pick >= 0) { const s = el('span', '', w, rp.q.opts[pick]); s.lang = 'en'; }
        el('i', 'num', e, pick < 0 ? '' : secs(rp.times[i]));
        el('em', '', e, i === rp.win ? `+20${NB}金幣和防護` : rp.win < 0 ? '' : g === 1 ? `被收割 1${NB}格` : g === 2 ? `被搶 ${v}${NB}金幣` : g === 3 ? `被搶 ${v}${NB}AP` : '沒有損失');
      });
    }
    drawReap(now);
  }
  function drawReap(now) {
    if (!rp) return;
    const b = $('.xbar'), on = rp.st > 1 && now >= rpOpen, n = Math.ceil((rpOpen - now) / 1000), l = Math.max(0, rpEnd - now);
    if (on && $('.xask').hidden) { sfx('horn'); paintReap(); return; }
    const num = rp.st > 1 && !on && n <= 3 ? n : 0, x = $('.xnum');
    $('.xart').hidden = !!num; x.hidden = !num;
    if (num && num !== rpNum) { setText(x, '' + num); sfx('dong'); if (!calm.matches) x.animate([{ transform: 'scale(2)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: .3 }, { transform: 'none' }], 380); }
    if (num) rpNum = num;
    if (!on) return;
    const end = rp.st > 2, s = Math.ceil(l / 1000), c = 'bar xbar' + (end ? rp.win < 0 ? ' bad' : ' good' : l <= 3000 ? ' hurry' : '');
    if (!end && s !== rpNum) { if (s <= 3 && s > 0) sfx('tick'); rpNum = s; }
    if (b.className !== c) b.className = c;
    b.firstChild.style.transform = `scaleX(${end ? 0 : l / 10000})`;
    setText(b.lastChild, end ? rp.win < 0 ? '沒有人答對，鐮刀失效' : rp.win === G.you ? '你搶到鐮刀，收割所有對手！' : `${G.players[rp.win].n} 搶到鐮刀，收割所有對手！` : l ? `剩 ${s} 秒` : '準備揭曉');
    if (end) setText($('.xbox header span'), `${Math.max(1, Math.ceil((rpHold - now) / 1000))}${NB}秒後繼續`);
  }
  // 小通知：從上往下滑進來，2.5 秒後消失；同時有好幾則時往下排，不會蓋到題目。who 是使用道具的人，good 是好消息。
  function note(who, top, big, tip, icon, good) {
    const box = $('#notes'); while (box.children.length > 3) box.firstChild.remove();
    const o = el('div', 'note' + (good ? ' good' : ''), box); o.innerHTML = sym(icon);
    const d = el('div', '', o), a = el('p', '', d); if (who >= 0) el('b', '', a, G.players[who].n).style.setProperty('--c', tint(who));
    if (top) el('span', '', a, top); el('strong', '', a, big); el('p', '', d, tip);
    setTimeout(() => o.remove(), 2500);
    return o;
  }
  const basesOf = (g) => g.players.map((p) => p.base + '-' + p.c).join();
  // 建立地圖和跟著陣營顏色的部分；領土互換後也要重建
  function buildBoard(g) {
    wallK = ''; board = createMap($('.board'), g, SIDE, (i) => { target = i; sfx('click'); paint(); lockOn(); });
    board.R = g.r; board.n = g.players.length; board.map = g.map; board.bases = basesOf(g);
    const ro = $('.roster'); ro.textContent = '';
    board.pl = g.players.map((p, i) => { const e = el('div', 'pl' + (i === g.you ? ' me' : ''), ro); e.style.setProperty('--c', SIDE[p.c][0]); e.innerHTML = `<i>${sym(SIDE[p.c][1])}</i><span><b><s></s>${i === g.you ? '<u>(你)</u>' : ''}</b><small class="num"></small></span><em></em>`; $('s', e).textContent = p.n; return e; });
    const tg = $('.tug'); tg.textContent = '';
    board.tug = g.players.map((p) => { const e = el('div', '', tg); e.style.background = SIDE[p.c][0]; e.innerHTML = sym(SIDE[p.c][1]) + '<span class="num"></span><em></em>'; return e; });
    target = board.tiles[g.players[g.you].base].near[0]; blast = false; board.hold = clock() + 500;
    scene = createScene($('.stage'), g.players.map((p) => SIDE[p.c][0]), g.map, g.secs * 1000); sceneT = 0;
  }
  function openGame(g) {
    news = []; fights = []; evT = { kind: '', at: 0 }; saidFinal = false; lastSec = zapT = lastPre = 0; paintHow(g.players.length); $('#vs').hidden = true;
    sentQ = fogQ = wiped = gasSent = rpSent = 0; alertT = apLag = 0; swapOn = false;
    $('.news .txt').textContent = $('#notes').textContent = '';
    say([MAPS[g.map][0] + '，開戰！選一種難度，賺 AP 搶地'], true);
  }
  // 左側最下方的簡短教學，每項一行。
  function paintHow(n) {
    const box = $('.how'); box.textContent = ''; el('h2', '', box, '怎麼變強');
    box.classList.toggle('crowd', n > 4);
    [['擴張', '中立格', '1 AP', '#19C37D'], ['攻擊', '對手領地', '2 AP', '#FF5A4D'], ['強化', '自己領地', '1 AP', '#4D8DFF'], ['連線', '連主堡才得分', '', '#FFE100']]
      .forEach(([a, t, c, k]) => { const d = el('p', '', box), b = el('b', '', d, a); b.style.setProperty('--c', k); el('span', '', d, t); if (c) el('i', 'num', d, c.replace(' ', NB)); });
  }
  // 進場動畫：自己在一邊，對手在另一邊。at 是已經過了多久，重新整理後也能接著播。
  function openVs(at) {
    const v = $('#vs'), P = G.players, n = P.length;
    v.textContent = ''; v.hidden = false; v.style.setProperty('--t', -at + 'ms'); v.style.setProperty('--n', n); v.classList.toggle('many', n > 2);
    const card = (p, box) => {
      box.style.setProperty('--c', SIDE[p.c][0]);
      const d = el('div', 'vc', box); d.innerHTML = face(p.c, SIDE[p.c][1], 'fight');
      const s = el('div', 'vn', d); el('b', '', s, p.n);
      if (p === P[G.you]) { box.classList.add('own'); el('u', '', s, '這是你'); } el('span', '', s, SIDE[p.c][2]);
    };
    if (n === 2) { card(P[G.you], el('div', 'vl', v)); card(P[1 - G.you], el('div', 'vr', v)); el('b', 'vx disp', v, 'VS'); }
    else { // 3 人以上：每人一格，左右（直放時上下）排開，兩格之間放一個 VS
      P.forEach((p, i) => { const b = el('div', 'vp', v), set = (k, x) => b.style.setProperty(k, x + '%'); set('--a', i ? i / n * 100 + .3 : -30); set('--b', i < n - 1 ? (i + 1) / n * 100 - .3 : 130); set('--m', (i + .5) / n * 100); card(p, b); });
      for (let i = 1; i < n; i++) el('b', 'vx disp', v, 'VS').style.setProperty('--m', i / n * 100 + '%');
    }
    if (at < 700) sfx('vs');
    if (at < 600) setTimeout(() => { if (screen === 'game') shake(); }, 600 - at);
  }
  // 開戰前：先播進場動畫，再看 5 秒自己的密令，最後數 3、2、1
  function countIn(pre) {
    const v = $('#veil'), vs = $('#vs'), se = $('#secret'), n = Math.ceil(pre / 1000), qs = G.me.quest, look = pre > 3000 && pre <= 8000 && !!qs;
    if (pre > 8000) { v.hidden = true; if (vs.hidden) openVs(Math.max(0, 11600 - pre)); lastPre = 9; return; }
    vs.hidden = true;
    if (look) {
      if (se.hidden) { $('.stxt').innerHTML = QUEST[qs.k][0]; se.hidden = false; if (pre > 4000) sfx('secret'); }
      $('.sbar i').style.transform = `scaleX(${((pre - 3000) / 5000).toFixed(4)})`; v.hidden = true; lastPre = 9; return;
    }
    setHide(se, true); v.hidden = pre <= 0;
    if (pre > 0) { if (n !== lastPre) { lastPre = n; setText(v.firstChild, '' + n); sfx('dong'); if (!calm.matches) v.firstChild.animate([{ transform: 'rotate(-2deg) scale(2.1)', opacity: 0 }, { transform: 'rotate(-2deg) scale(.92)', opacity: 1, offset: .3 }, { transform: 'rotate(-2deg) scale(1)' }], 380); } return; }
    if (lastPre && lastPre < 9) { sfx('open'); const e = el('div', 'gofx', $('#game'), '開戰！'); setTimeout(() => e.remove(), 1000); shake(); }
    lastPre = 0;
  }
  // 地圖上方的密令，完成後就收起來
  function drawQuest(now) {
    const q = G.me.quest, b = $('#qbar'), on = !!q && !q.ok && !G.over; setHide(b, !on);
    if (!on) return;
    const n = q.k === 6 ? leadAt ? Math.min(q.max, Math.floor((now - leadAt) / 1000)) : 0 : q.n;
    setText(b.children[1], QUEST[q.k][1]); setText(b.lastChild, n + '/' + q.max + (q.k === 6 ? NB + '秒' : ''));
    setAttr(b, 'aria-label', '你的秘密密令：' + QUEST[q.k][0].replace(/<wbr>/g, '') + `，進度 ${n}/${q.max}`);
    if (b.dataset.n !== q.k + '-' + q.n) { if (b.dataset.n && q.n > 0 && !calm.matches) b.lastChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 380); b.dataset.n = q.k + '-' + q.n; }
  }
  // 天神審判：全螢幕的字和特效，不擋操作
  function fate(good) {
    const o = el('div', 'fate ' + (good ? 'bless' : 'wrath'), $('#game')), w = innerWidth, h = innerHeight; o.setAttribute('role', 'status');
    const c = el('div', 'fcard', o); el('strong', '', c, good ? '召喚天神' : '觸怒天神');
    el('p', '', c, good ? `平均答對率達到 60%，每人 +100${NB}分` : '平均答對率低於 60%'); el('p', '', c, good ? '一半的土地出現黃金寶箱！' : '所有人的土地和金幣歸零！');
    setTimeout(() => o.remove(), 3000);
    if (calm.matches) return;
    if (good) {
      for (let i = 0; i < 46; i++) {
        const s = el('i', 'fstar', o), z = 16 + Math.random() * 30, x = Math.random() * w; s.innerHTML = sym(STAR); s.style.width = s.style.height = z + 'px';
        s.animate([{ transform: `translate(${x}px,${-60}px) rotate(0)`, opacity: 1 }, { opacity: 1, offset: .8 }, { transform: `translate(${x + (Math.random() - .5) * 160}px,${h * (.75 + Math.random() * .4)}px) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0 }], { duration: 1500 + Math.random() * 900, delay: Math.random() * 1100 - 500, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' });
      }
      return;
    }
    const zap = (x, at) => { // 一道從天頂劈到底的閃電，旁邊帶兩條分岔
      const pt = [[x, -20]]; for (let y = 0; y < h;) { y += h * (.09 + Math.random() * .07); pt.push([pt.at(-1)[0] + (Math.random() - .5) * Math.min(w, h) * .26, y]); }
      const d = 'M' + pt.map((p) => p.map(Math.round).join(' ')).join('L'), br = [2, 4].map((k) => { const [a, b] = pt[Math.min(k, pt.length - 1)], s = Math.random() < .5 ? -1 : 1, r = Math.min(w, h) * .13; return `M${a | 0} ${b | 0}l${s * r | 0} ${r * .7 | 0} ${-s * r * .2 | 0} ${r * .3 | 0} ${s * r * .7 | 0} ${r * .8 | 0}`; }).join('');
      const e = el('div', 'fzap', o); e.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${[['#111', 30], ['#FFE100', 17], ['#fff', 7]].map(([k, n]) => `<path d="${d}" stroke="${k}" stroke-width="${n}"/><path d="${br}" stroke="${k}" stroke-width="${n * .55}"/>`).join('')}</svg>`;
      e.animate([{ opacity: 0 }, { opacity: 1, offset: .04 }, { opacity: .2, offset: .2 }, { opacity: 1, offset: .32 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: 620, delay: at, fill: 'both' });
      setTimeout(() => { if (screen === 'game') shake(); }, at + 40);
    };
    zap(w * .24, 0); zap(w * .78, 340); zap(w * .5, 920); zap(w * .08, 1000); zap(w * .93, 1080);
  }
  // 選了對手的格子並停留一下，才通知對方邊境被鎖定。
  function lockOn() {
    clearTimeout(lockT);
    const i = target;
    lockT = setTimeout(() => { if (G && !G.over && screen === 'game' && i === target && !locked() && G.tiles[i][0] >= 0 && G.tiles[i][0] !== G.you && reach(i)) send({ t: 'aim', i }); }, 450);
  }

  function onGame(m) {
    const now = clock(), prev = G;
    if (END) closePod();
    G = m; END = null; busy = 0;
    const was = gas; gas = m.me.spray ? { st: m.me.spray, by: m.me.by, ph: m.me.ph, q: m.me.q } : null;
    if (gas && gas.q) { gasEnd = now + gas.q.left; gasHold = now + (gas.q.hold || 0); }
    if (gas && gas.st > 1) { m.me.ph = 'pick'; m.me.q = undefined; } // 強迫題只在中間顯示，底下的答題區維持待命
    const cut = rp; rp = m.over ? null : m.reap; froze = now;
    if (rp) {
      rpOpen = now + (rp.pre || 0); rpEnd = now + (rp.left || 0); rpHold = now + (rp.hold || 0); if (rp.st < 2) rpOpen = Infinity;
      clearTimeout(rpT); if (rp.st === 2 && rp.pre) rpT = setTimeout(() => { if (rp) drawReap(clock()); }, rp.pre + 1); // 題目準時出現，計時才公平
      if (!rp.pre) rpOpen = rpEnd - 10000;
    }
    endT = now + m.left; wait = now + m.wait; stunT = now + m.me.stun;
    safeT = m.players.map((p) => now + p.safe); wallT = m.players.map((p) => now + p.wall); wardT = m.players.map((p) => now + p.ward);
    sys = { next: now + m.sys.next, bounty: now + m.sys.bleft, shock: now + m.sys.sleft };
    leadAt = m.me.quest && m.me.quest.at !== undefined ? now - m.me.quest.at : 0;
    if (gas && gas.st > 1 && gas.q) remember(1, gas.q.h); else if (m.me.q) remember(m.me.lv, m.me.q.h);
    if (rp && rp.st > 1 && rp.q && !rp.pre) remember(0, rp.q.h);
    if (m.me.q) { qEnd = now + m.me.q.left; holdEnd = now + (m.me.q.hold || 0); }
    show('game');
    if (!board || board.R !== m.r || board.map !== m.map || board.n !== m.players.length || !prev) { buildBoard(m); openGame(m); } else if (board.bases !== basesOf(m)) buildBoard(m);
    const a = prev && prev.me, b = m.me;
    if (a && b.ph === 'hold' && a.ph !== 'hold') {
      const l = LV[b.lv];
      if (b.q.ok) { sfx('ok', b.combo); charge(b.q.pick, l[1] * (b.q.dbl ? 2 : 1)); bump($('.combo')); } else { if (a.dbl > 0) say('答錯了，雙倍懸賞失效', true); sfx('bad'); pop('凍結 ' + [2, 3, 5][b.lv] + ' 秒！', '#FF5A4D'); shake(); }
    }
    if (a && b.q && b.q.cut && b.q.cut.length && a.q && a.q.id === b.q.id && !(a.q.cut || []).length) sfx('cut');
    if (prev && board.n === prev.players.length) {
      if (basesOf(prev) === basesOf(m) && m.tiles.some((t, i) => prev.tiles[i][0] === m.you && t[0] !== m.you)) alertT = now + 2000;
      m.players.forEach((p, i) => { const was = prev.players[i].combo; if (p.combo > was && p.combo % 3 === 0) say([i, `達成 ${p.combo} 連擊！`], i === m.you); });
    }
    if (was && was.st > 1 && was.ph !== 'hold' && gas && gas.st > 1 && gas.ph === 'hold') { if (gas.q.ok) sfx('ok'); else { sfx('bad'); shake(); } }
    if (rp && rp.st > 2 && !(cut && cut.st > 2)) { if (rp.win < 0) sfx('bad'); else { sfx('reap'); shake(); } }
    paint(); paintGas(); paintReap();
    if (cut && !rp) tick(); // 先播決戰警報，再播收割的戰報
    m.ev.forEach(onEvent);
    tick();
  }

  const own = (p, s) => p === G.you ? '你的' + s : G.players[p].n.replace(/([!-~])$/, '$1 ') + '的' + s;
  const tint = (p) => p < 0 ? '#FFE100' : SIDE[G.players[p].c][0];
  // 字卡跳在排行榜的玩家旁邊；沒有顯示排行榜時改在他的主堡上。
  function popAt(p, text, color) {
    const e = board.pl[p], f = $('.map');
    if (!e.offsetWidth || phone.matches) { pop(text, color, G.players[p].base); return; }
    const a = e.getBoundingClientRect(), b = f.getBoundingClientRect(), c = el('div', 'pop', f, text);
    c.style.color = color; c.style.top = a.top - b.top + a.height / 2 + 'px'; c.style.left = a.right - b.left + c.offsetWidth * .36 + 'px';
    if (!calm.matches) {
      c.animate([{ transform: 'translate(-50%,-50%) scale(.3) rotate(-5deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.25) rotate(-5deg)', opacity: 1, offset: .15 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-60%) scale(1) rotate(-4deg)', opacity: 1, offset: .85 }, { transform: 'translate(-50%,-90%) scale(1) rotate(-4deg)', opacity: 0 }], { duration: 1400, fill: 'both' });
      e.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 130, iterations: 3 });
    }
    setTimeout(() => c.remove(), 1400);
  }
  const sysEvent = (kind) => { const now = clock(), same = evT.kind === kind && now - evT.at < 900; evT = { kind, at: now }; return !same; }; // 同一次事件只播報一次
  // 戰報的內容是陣列，數字代表玩家，顯示時換成帶顏色的暱稱。
  function onEvent(v) {
    const p = v.p, me = p === G.you, hitMe = v.o === G.you && !me, mine = me || hitMe, it = ITEM[v.item] ? ITEM[v.item][0] : '';
    let t = null, hot = false;
    if (v.o >= 0 && ['take', 'drop', 'hit', 'broke', 'bolt'].includes(v.e) || v.e === 'cross') fights.push(clock());
    if (hitMe && ['take', 'drop', 'hit', 'broke'].includes(v.e)) { alertT = clock() + 2000; hot = true; }
    const boom = (text, color, big) => { board.hit(v.i, tint(p), big); if (mine) { pop(text, color, v.i); shake(); } };
    if (mine) { // 和自己有關的才出聲；系統事件和雷擊所有人都聽得到
      if (v.e === 'take' || v.e === 'up') sfx(v.o < 0 || v.e === 'up' ? 'stamp' : 'punch'); else if (v.e === 'hit') sfx('punch');
      else if (v.e === 'drop' || v.e === 'broke' || v.e === 'supply') sfx(v.e); else if (v.e === 'fog' || v.e === 'rush') { sfx(v.e); if (hitMe) sfx('warn'); }
    }
    if (v.e === 'cross') sfx('boom');
    switch (v.e) {
      case 'take': case 'drop':
        t = v.o < 0 ? [p, v.e === 'drop' ? '空降到一格中立區' : '佔領了一格中立區'] : [p, v.e === 'drop' ? '空降攻下了' : '攻下了', v.o, '的領地！'];
        if (hitMe && v.e === 'drop') note(p, '對你使用', '空降傘', '搶走你的一格領地', ITEM.drop[3]);
        boom(hitMe ? '失守！' : v.o < 0 ? '佔領！+20' : '佔領！+50', hitMe ? '#FF5A4D' : '#FFE100'); break;
      case 'up': board.hit(v.i, '#fff'); if (me) pop('強化！', '#fff', v.i); return;
      case 'guard': sfx('ward'); board.shield(v.i); board.hit(v.i, '#8FE9FF', true); if (me) pop('究級防護！', '#8FE9FF', v.i); t = [p, me ? '啟動究級防護，整片領土都打不進來' : '啟動了究級防護，暫時打不進去']; break;
      case 'half': if (!me) return; sfx('bad'); shake(); note(-1, '總分', '減半', `答對率低於 30%，扣掉 ${v.item}${NB}分`, HALF); pop('-' + v.item, '#FF5A4D', v.i); t = ['答對率低於 30%，你的總分減半']; hot = true; break;
      case 'trade': if (mine) { sfx('trade'); shake(); note(me ? v.o : p, me ? '已和你' : '和你', '領土互換', '雙方的領地和主堡對調了', ITEM.trade[3], me); board.hit(G.players[G.you].base, '#fff', true); } t = [p, '和', v.o, '互換了整片領土！']; hot = hitMe; break;
      case 'hit': t = [p, '重擊了', v.o, '的主堡！']; boom('-1 HP', '#FF7A1A', true); break;
      case 'broke': t = [p, '打破了', v.o, '的主堡，獲得 300 分！']; boom(me ? '攻破！+300' : '主堡被破！', '#FF7A1A', true); break;
      case 'cross': t = [p, '引爆了十字爆破！'];
        [v.i, ...board.tiles[v.i].near].forEach((j, n) => setTimeout(() => { if (board && screen === 'game') board.hit(j, '#FF7A1A', !n); }, n ? 90 : 0));
        pop('BOOM!', '#FF7A1A', v.i); shake(); break;
      case 'quest': sfx('quest'); board.hit(G.players[p].base, '#FFE100', true);
        note(p, '', '已完成秘密密令', me ? `你得到 70${NB}金幣和${JAM[v.item] ? JAM[v.item][0] : it}` : `得到 70${NB}金幣和 1${NB}個道具`, STAR, true).classList.add('star');
        if (me) { pop('密令完成！', '#FFE100', v.i); bump($('.coin')); } say([p, '已完成秘密密令！'], true, true); return;
      case 'wrath': fate(false); sfx('wrath'); say('觸怒天神！平均答對率低於 60%，所有人的土地和金幣歸零', true, true); return;
      case 'bless': fate(true); sfx('bless'); sysEvent('gold'); say(`召喚天神！每人 +100${NB}分，一半的土地出現黃金寶箱`, true, true); return;
      case 'supply': t = p < 0 ? ['雷擊切斷了', v.o, '的補給線！'] : [p, '切斷了', v.o, '的補給線！']; hot = hitMe; if (mine) pop('補給切斷！', '#FF5A4D', v.i); break;
      case 'aim': if (!hitMe) return; t = ['警告：', p, '鎖定了你的邊境！']; hot = true; board.hit(v.i, '#FF2E2E'); break;
      case 'box': t = me ? ['補給箱開出' + it + '！'] : [p, '打開了補給箱']; break;
      case 'loot': t = me ? ['魔王題掉寶，得到' + it + '！'] : [p, '從魔王題得到道具']; break;
      case 'fog': case 'rush':
        t = v.item === 'combo' ? [p, '連擊爆發，自動送', v.o, '一發' + JAM[v.e][0] + '！'] : [p, '用' + JAM[v.e][0] + '干擾了', v.o, '！']; hot = hitMe;
        if (me) popAt(v.o, '已干擾 ' + G.players[v.o].n + '！', '#FF9CCB');
        else if (hitMe) { note(p, v.item === 'combo' ? '連擊送你' : '對你使用', JAM[v.e][0], v.e === 'rush' ? '下一題限時減半' : G.me.q && G.me.q.fog && G.me.ph === 'ask' ? '擦開塗鴉才能作答' : '下一題的選項會被遮住', JAM[v.e][2]); shake(); }
        break;
      case 'bomb': if (!hitMe) return; sfx('warn'); note(p, '對你使用', '十字爆破', `你失去 ${v.item}${NB}格領地`, ITEM.cross[3]); return;
      case 'sprayget': horn(); board.hit(v.i, '#B6F23C', true);
        if (me) { sfx('shield'); note(-1, '第一名獎勵', '得到農藥', '按農藥，讓對手都先答題', ITEM.spray[3], true); }
        say(me ? ['你是第一名，得到一瓶農藥！'] : [p, '是第一名，得到一瓶農藥，小心！'], true, true); return;
      case 'mine':
        if (mine) { sfx('snap'); shake(); board.hit(v.i, '#FF7A1A', true); }
        if (hitMe) { note(p, '踩到你的地雷', '咔嚓！', `攻擊被擋下，你得到 10${NB}金幣`, ITEM.mine[3], true); pop('+10 金幣！', '#FFE100', v.i); }
        else if (me) { note(v.o, '埋的地雷', '咔嚓！', `攻擊取消，凍結 2.5${NB}秒`, ITEM.mine[3]); pop('咔嚓！', '#FF7A1A', v.i); }
        t = [p, '踩到了', v.o, '的地雷！']; break;
      case 'spray': sfx('spray'); if (me) return; // 只通知被害者，使用的人只聽到噴霧聲
        shake(); note(p, '對你使用', '農藥', '答完這題才能行動', ITEM.spray[3]); say([p, '噴了農藥，先答完題目才能行動！'], true, true); return;
      case 'double': if (!me) return; sfx('shield'); shake(); note(-1, '你的專屬事件', '雙倍懸賞', `接下來 2${NB}題，答對得雙倍 AP 和金幣`, DOUBLE, true); say('雙倍懸賞開始！連續答對 2 題，AP 和金幣都加倍', true, true); return;
      case 'peak': if (me) pop('山地 +20', '#BFE3FF', v.i); return;
      case 'coin': board.hit(v.i, '#FFC21A'); return;
      case 'coinget': if (me) { pop(`+${v.item} 金幣！`, '#FFC21A', v.i); bump($('.coin')); } return;
      case 'reapgift': if (me) note(-1, '鐮刀獎勵', '+20 金幣', `還有 1${NB}次究級防護`, ITEM.guard[3], true); return;
      case 'scythe': sfx('scythe'); return; // 搶奪鐮刀的視窗本身就是通知
      case 'reap': board.hit(v.i, tint(p), true); if (mine) pop(me ? '收割！+50' : '被收割！', me ? '#FFE100' : '#FF5A4D', v.i); if (sysEvent('reap')) say([p, '用鐮刀收割了對手！'], true, true); return;
      case 'reapcoin': case 'reapap': if (mine) { const x = v.e === 'reapcoin' ? '20 金幣' : 'AP'; if (me) popAt(v.o, '搶到 ' + x, '#FFE100'); else pop('被搶走 ' + x, '#FF5A4D', v.i); } if (sysEvent('reap')) say([p, '用鐮刀收割了對手！'], true, true); return;
      case 'immune': if (!me) return; t = ['連擊獎勵被擋下，', v.o, '正在免疫']; popAt(v.o, '免疫中', '#fff'); break;
      case 'bounty': horn(); sysEvent('bounty'); t = ['懸賞開始！攻打', v.o, '的領地少花 1 AP']; pop(hitMe ? '你被懸賞了！' : '懸賞開始！', '#FF5A4D', v.i); board.hit(v.i, '#FF2E2E', true); say(t, true, true); return;
      case 'gold': board.hit(v.i, '#FFE100', true); if (!sysEvent('gold')) return; horn(); pop('黃金空投！', '#FFE100', v.i); say(['黃金空投！先搶到寶箱的人得 60 金幣和道具'], true, true); return;
      case 'goldbox': t = me ? ['搶到黃金寶箱：60 金幣和' + it + '！'] : [p, '搶到了黃金寶箱！']; if (me) pop('+60 金幣！', '#FFE100', v.i); break;
      case 'shock': horn(); pop(hitMe ? '小心雷擊！' : '雷擊警告！', '#FFE100', v.i); if (hitMe) alertT = clock() + 3000; if (sysEvent('shock') || hitMe) say(['補給震盪！3 秒後雷擊', v.o, '的補給線'], true, true); return;
      case 'bolt': boltT = clock() + 1200; sfx('bolt'); board.bolt(v.i); scene.flash(); shake();
        pop(v.item === 'guard' ? '防護牆擋下！' : '-1 HP', v.item === 'guard' ? '#8FE9FF' : '#FF7A1A', v.i);
        t = v.item === 'guard' ? [v.o, '的防護牆擋下了雷擊！'] : v.item === 'lost' ? [v.o, '的領地被雷擊毀，變回中立！'] : [v.o, '的領地被雷擊中，強化少 1 級！']; hot = hitMe; break;
      case 'swap': t = me ? ['出題的人斷線了，換一題，不扣分'] : null; break;
      case 'leave': t = [p, '離開了對戰']; break;
    }
    if (t) say(t, mine, hot);
  }
  const horn = () => { if (!saidFinal || endT - clock() < 57000) sfx('horn'); }; // 剛響過決戰警報時不重複
  function say(t, mine, hot) { // 和自己有關的消息優先，太多時丟掉別人的舊消息
    if (typeof t === 'string') t = [t];
    if (mine) news = news.filter((x) => x.mine);
    news.push({ t, mine, hot });
    if (news.length > 3) news.shift();
    if (clock() - newsT > (hot ? 500 : 1100)) nextNews();
  }
  function nextNews() {
    const n = news.shift(), box = $('.news .txt'); if (!n || !G) return;
    newsT = clock();
    const o = el('div', 'fd' + (n.hot ? ' hot' : '')), e = el('span', '', o);
    n.t.forEach((x) => { if (typeof x === 'number') { const b = el('b', '', e, x === G.you ? '你' : G.players[x].n); b.style.setProperty('--c', tint(x)); } else e.append(x); });
    box.prepend(o);
    // 放不下的舊消息整則拿掉，不會和新消息擠在一起
    const room = box.clientWidth - 20; let w = 0; [...box.children].forEach((e, i) => { w += e.offsetWidth + 8; if (i && (i > 3 || w > room)) e.remove(); });
    if (!calm.matches) o.animate([{ marginLeft: -o.offsetWidth + 'px', opacity: 0 }, { marginLeft: 0, opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' });
    const more = e.offsetWidth + 14 - o.clientWidth; // 放不下時往左捲，讓後半句也看得到
    if (more > 0) { newsT += 900; e.animate([{ transform: 'none' }, { transform: `translateX(${-more}px)` }], { duration: more * 12, delay: 700, fill: 'forwards' }); }
  }
  function shake() { if (!calm.matches) $('#game').animate([{ transform: 'none' }, { transform: 'translate(-5px,2px)', offset: .25 }, { transform: 'translate(4px,-3px)', offset: .55 }, { transform: 'translate(-2px,1px)', offset: .8 }, { transform: 'none' }], 160); }
  function bump(e) { if (!calm.matches) e.animate([{ transform: 'rotate(4deg) scale(1)' }, { transform: 'rotate(-3deg) scale(1.35)' }, { transform: 'rotate(4deg) scale(1)' }], 300); }
  const pop = (t, bg, i) => board.pop(t, bg, i);
  // 答對時，能量球從選項飛到 AP 欄，到了才把數字加上去。
  function charge(pick, n) {
    const from = optEl[pick], ap = $('.ap'), a = from && from.getBoundingClientRect(), b = ap.getBoundingClientRect();
    const land = () => { apLag = 0; paint(); if (!calm.matches) { $('span', ap).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.75)', offset: .3 }, { transform: 'scale(.86)', offset: .6 }, { transform: 'scale(1.12)', offset: .8 }, { transform: 'scale(1)' }], 460); ap.animate([{ backgroundColor: '#fff' }, { backgroundColor: '#FFE100' }], 460); } };
    if (calm.matches || !a || !a.width || !b.width) { pop('+' + n + ' AP', '#FFE100'); return; }
    apLag = n;
    const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 90, path = [];
    for (let k = 0; k <= 14; k++) { const u = k / 14, w = 1 - u; path.push([w * w * x0 + 2 * w * u * mx + u * u * x1, w * w * y0 + 2 * w * u * my + u * u * y1]); }
    for (let k = 5; k >= 0; k--) { // 後面跟著的小球形成飛線
      const o = el('div', 'orb', document.body), z = 1 - k * .14;
      if (!k) o.textContent = '+' + n;
      const m = o.animate(path.map(([x, y], j) => ({ transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(${z * (j ? 1 : .4)})`, opacity: k ? .75 - k * .1 : 1 })), { duration: 520, delay: k * 26, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' });
      m.onfinish = () => { o.remove(); if (!k && G && board) { land(); } };
    }
    setTimeout(() => { if (apLag) { apLag = 0; paint(); } }, 900); // 分頁在背景時動畫可能不會結束
  }

  const reach = (i) => board.tiles[i].near.some((n) => G.tiles[n][0] === G.you && G.tiles[n][4]);
  const walled = (p) => Math.ceil(Math.max(0, wallT[p] - (rp ? froze : clock())) / 1000); // 主堡被打破後還保護幾秒
  const warded = (p) => Math.ceil(Math.max(0, wardT[p] - (rp ? froze : clock())) / 1000); // 究級防護還剩幾秒
  const shut = (i) => { const o = G.tiles[i][0]; return o >= 0 && o !== G.you && warded(o) > 0; }; // 這格在對手的防護牆裡
  const locked = () => phone.matches && G.me.ph !== 'pick';
  // plan 說明目前選的格子能做什麼；格子狀態是 [擁有者, 強化, 在防護牆裡, 補給箱, 有補給, 地上的金幣]。
  function plan(i) {
    const [o, up, , box, linked, coin] = G.tiles[i], b = board.tiles[i].base, near = reach(i), pass = board.tiles[i].pass, peak = board.tiles[i].peak, hp = b >= 0 ? G.players[b].hp : 0;
    const name = o < 0 ? box ? '補給箱' : peak ? '中立山地' : pass ? '中立隘口' : '中立區' : own(o, b >= 0 ? '主堡' : peak ? '山地' : '領地');
    const gain = coin ? `打下得到 ${coin}${NB}金幣` : peak && (G.me.peaks || 0) < 100 ? `打下另得 20${NB}分` : '';
    const cheap = o >= 0 && o === G.sys.bounty ? 1 : 0, deal = cheap ? '懸賞中，少花 1 AP' : '';
    const wall = b >= 0 ? walled(b) : 0;
    if (o === G.you) return b >= 0 ? { v: '主堡', no: 1, t: name, tip: wall ? `保護中，剩 ${wall}${NB}秒` : `耐久 ${hp}/3` } : up > 1 && !box && !coin ? { v: '已滿級', no: 1, t: name, tip: '強化 2 級，已達上限' } : { v: up < 2 ? '強化' : box ? '開箱' : '撿金幣', cost: 1, t: name, tip: coin ? `撿起地上的 ${coin}${NB}金幣` : box ? box > 1 ? `打開寶箱，得 60${NB}金幣和道具` : '打開補給箱，得到道具' : linked ? '對手攻擊要多花 1 AP' : '補給已斷，接回主堡才會得分' };
    if (shut(i)) return { v: '防護中', no: 1, t: name, tip: `究級防護，剩 ${warded(o)}${NB}秒` };
    if (!near && b >= 0) return { v: '太遠了', no: 1, t: name, tip: '要和有補給的領地相鄰' };
    if (!near) return { v: '空降佔領', drop: 1, t: name, tip: box > 1 ? '寶箱裡有 60 金幣和道具' : gain || '不用相鄰，直接佔領' };
    if (o < 0) return { v: '擴張', cost: peak ? 2 : 1, t: name, tip: box > 1 ? '佔領後得到 60 金幣和道具' : box ? '佔領後隨機得到道具' : gain ? gain : pass ? '必經之路，佔領後每 10 秒得分' : '佔領後每 10 秒得分' };
    if (wall) return { v: '保護中', no: 1, t: name, tip: `${wall}${NB}秒後可攻打` };
    if (b >= 0) return { v: '攻打', cost: 3 - cheap, t: name, tip: deal || `耐久 ${hp}/3，打破得 300 分` };
    return { v: '攻擊', cost: Math.max(1, 2 + up + (peak ? 1 : 0) - (linked ? 0 : 1)) - cheap, t: name, tip: deal || gain || (linked ? up ? `強化 ${up} 級` : '沒有強化' : '補給已斷，少花 1 AP') };
  }

  // 十字爆破會炸到的格子：目標格和相鄰格裡，對手的非主堡領地。
  const blastAt = (i) => G.tiles[i][0] >= 0 && G.tiles[i][0] !== G.you && reach(i) && !shut(i) ? [i, ...board.tiles[i].near].filter((j) => G.tiles[j][0] >= 0 && G.tiles[j][0] !== G.you && board.tiles[j].base < 0 && !shut(j)) : [];
  const boxName = (b) => b > 1 ? '黃金寶箱' : '補給箱';

  function paint() {
    if (!G || !board) return;
    const me = G.me, lock = locked(), q = me.q, n = board.open, ask = me.ph === 'ask', over = q && q.ans !== undefined;
    $('#game').classList.toggle('answering', me.ph !== 'pick');
    $('#game').classList.toggle('picking', me.ph === 'pick');
    // 勢力、分數
    const cnt = G.players.map((_, i) => G.tiles.reduce((s, t) => s + (t[0] === i), 0));
    const alone = G.players.filter((p) => p.rank === 1).length < 2; // 總分、領地、答對率、金幣都相同時，沒有第一名
    G.players.forEach((p, i) => {
      board.tug[i].style.width = cnt[i] / n * 100 + '%'; setText($('span', board.tug[i]), '' + cnt[i]);
      const e = board.pl[i], first = p.rank === 1 && alone && p.score > 0;
      e.style.order = p.rank; e.classList.toggle('off', !p.on); setText($('small', e), p.out ? '已離開' : p.on ? p.score.toLocaleString() : '斷線中');
      const tags = [G.sys.bounty === i ? 'want' : first && 'crown', p.combo > 2 && 'fire', p.fog && 'fog', p.rush && 'rush'].filter(Boolean), k = tags.join() + p.combo;
      if (e.dataset.k !== k) {
        e.dataset.k = k;
        const html = tags.map((x) => `<i class="${x}">${sym(TAG[x])}${x === 'fire' ? `<s class="num">${p.combo}</s>` : x === 'crown' ? '<s>領先</s>' : x === 'want' ? '<s>懸賞</s>' : ''}</i>`).join('');
        $('em', e).innerHTML = html; $('em', board.tug[i]).innerHTML = html;
        e.title = tags.map((x) => ({ want: '被懸賞中，攻打他的領地少花 1 AP', crown: '目前第一名', fire: p.combo + ' 連擊中', fog: '被迷霧塗鴉干擾', rush: '下一題限時減半' })[x]).join('，');
      }
      e.classList.toggle('lead', first); e.classList.toggle('want', G.sys.bounty === i);
    });
    setText($('#tugn'), `佔領格數，共 ${n}${NB}格`);
    setText($('#score'), G.players[G.you].score.toLocaleString());
    setText($('.combo'), me.combo + NB + '連擊');
    // 地圖
    const T = board.tiles, boom = lock ? [] : blastAt(target), hit = blast && boom.length ? [target, ...boom] : [target];
    board.paint(G);
    T.forEach((t, i) => {
      if (!t.e) return;
      const [o, up, ward, box, linked, coin] = G.tiles[i], sel = !lock && hit.includes(i);
      const can = o !== G.you && reach(i) && !shut(i) && !(t.base >= 0 && walled(t.base));
      const cls = 'tile' + (o >= 0 ? ' t-own' : '') + (can && !sel && !lock ? ' t-reach' : '') + (sel ? ' t-sel' : '') + (sel && i === target ? ' t-main' : '') + (t.base >= 0 || box || coin || t.peak ? ' t-busy' : '');
      if (t.e.className !== cls) t.e.className = cls;
      setOff(t.e, lock);
      const s = $('.sy', t.e), d = o < 0 ? '' : SIDE[G.players[o].c][1];
      if (s.getAttribute('d') !== d) s.setAttribute('d', d);
      setAttr(t.e, 'aria-pressed', i === target);
      setAttr(t.e, 'aria-label', (o < 0 ? box ? boxName(box) : t.peak ? '中立山地' : t.pass ? '中立隘口' : '中立區' : own(o, t.base >= 0 ? '主堡' : t.peak ? '山地' : '領地')) + (coin ? `，地上有 ${coin} 金幣` : '') + (up ? `，強化 ${up} 級` : '') + (ward ? '，究級防護中' : '') + (t.base >= 0 && walled(t.base) ? '，保護中' : '') + (o >= 0 && !linked ? '，補給中斷' : ''));
    });
    const foe = !lock && G.tiles[target][0] !== G.you && !shut(target), home = T[G.players[G.you].base], far = (j) => Math.hypot(T[j].x - home.x, T[j].y - home.y);
    const src = T[target].near.filter((j) => G.tiles[j][0] === G.you && G.tiles[j][4]).sort((a, b) => far(a) - far(b))[0];
    if (foe && src === undefined && T[target].base < 0) board.aim(G.players[G.you].base, target, 'drop', tint(G.you));
    else if (foe && src !== undefined && G.tiles[target][0] >= 0 && !(T[target].base >= 0 && walled(T[target].base))) board.aim(src, target, 'hit', tint(G.you));
    else board.aim(-1);
    // 行動列
    const cold = stunned(), pl = plan(target), dr = me.bag.drop || 0, poor = pl.drop ? !dr && me.coin < ITEM.drop[2] : (pl.cost || 0) > me.ap, act = $('.act'), sm = phone.matches || innerHeight < 521;
    const price = (id) => me.bag[id] ? '持有' + NB + me.bag[id] : ITEM[id][2] + NB + '金幣', rich = (id) => me.bag[id] || me.coin >= ITEM[id][2];
    setText($('.ap span'), '' + Math.max(0, me.ap - apLag)); setText($('.tgt b'), pl.t.trim()); setText($('.tgt span'), pl.tip);
    const bl = $('.blast'), sig = target + pl.v + pl.cost + pl.no;
    if (sig !== board.sig && target === board.sigT) board.hold = clock() + 350; // 按鈕剛被別人的行動改掉時，先擋住連點
    board.sig = sig; board.sigT = target;
    if (!act.firstChild) { el('b', '', act); el('small', '', act); el('b', '', bl); el('small', '', bl); }
    setText(act.firstChild, pl.v); setText(act.lastChild, pl.drop ? price('drop') : pl.cost === undefined ? '' : pl.cost ? pl.cost + NB + 'AP' : '免費');
    act.className = 'act' + (pl.no || poor || cold ? ' no' : pl.drop ? ' aim' : ''); act.disabled = !!pl.no || cold;
    bl.disabled = cold; bl.hidden = !boom.length; bl.className = 'blast' + (rich('cross') ? '' : ' no'); if (!boom.length) blast = false;
    setText(bl.firstChild, sm ? '爆破' : '十字爆破'); setText(bl.lastChild, price('cross'));
    bl.setAttribute('aria-label', `十字爆破，${price('cross')}，會炸到 ${boom.length} 格`);
    // 題目
    lvEl.forEach((b, i) => { b.disabled = me.ph !== 'pick' || cold; b.classList.toggle('on', me.ph === 'pick' || i === me.lv); b.setAttribute('aria-pressed', me.ph !== 'pick' && i === me.lv); });
    // 雙倍懸賞：題目上方的橫條一直顯示到 2 題結束或答錯
    const twice = me.dbl > 0, last2 = me.ph === 'hold' && q && q.dbl && !twice; // 第 2 題剛答對時，再多顯示一下
    setHide($('.dbl'), !twice && !last2); $('.quiz').classList.toggle('dblon', twice || !!last2);
    setText($('.dbl span'), twice ? `剩 ${me.dbl}${NB}題` : '2' + NB + '題都答對');
    lvEl.forEach((b, i) => { const k = twice || last2 ? 2 : 1; setText(b.children[1], `+${LV[i][1] * k}${NB}AP，${LV[i][2]}${NB}秒`); setText(b.children[2], `+${LV[i][4] * k}${NB}金幣，答錯凍結${NB}${[2, 3, 5][i]}${NB}秒`); });
    const qe = $('.q'), done = over, rest = me.ph === 'pick';
    $('.opts').hidden = !q || rest; qe.classList.toggle('hint', !q || rest);
    if (!q || rest) { delete qe.dataset.id; setText(qe, me.ph === 'make' ? me.alone ? '等對手連回來出題' : '對手正在出題' : done ? `上一題：${q.base} ${q.zh}` : '答對就能充能 AP'); } else {
      if (qe.dataset.id !== q.id + '-' + done) {
        qe.dataset.id = q.id + '-' + done; qe.textContent = '';
        const s = el('span', '', qe); s.append(q.pre); el('u', '', s, done ? q.opts[q.ans] : NB); s.append(q.post);
      }
      const cut = q.cut || [];
      optEl.forEach((b, i) => {
        const right = done && i === q.ans, bad = done && i === q.pick && !right, c = cut.includes(i);
        b.className = 'opt press' + (right ? ' right' : bad ? ' wrong' : c ? ' cut' : done ? ' dim' : !ask && sentQ === q.id && sentI === i ? ' sent' : '');
        setText(b.firstChild, right ? '✓' : bad ? '✕' : 'ABCD'[i]); setText(b.lastChild, q.opts[i]); b.lang = 'en';
        b.disabled = !ask || c || foggy() || cold;
      });
    }
    if (foggy()) { if (fogQ !== q.id) { fogQ = q.id; drawFog(); } } else { const c = $('.opts canvas'); if (c) c.remove(); }
    // 戰術：金幣、究級防護、刪去
    setText($('.coin .num'), '' + me.coin);
    const cutOn = ask && !q.cut && !!rich('cut') && !cold;
    const wd = warded(G.you);
    guardB.disabled = wd > 0 || !rich('guard') || G.over || cold; guardB.classList.toggle('own', !!me.bag.guard && !guardB.disabled);
    setText($('small', guardB), wd ? `剩 ${wd}${NB}秒` : price('guard'));
    cutB.hidden = phone.matches && !ask; cutB.disabled = !cutOn; cutB.classList.toggle('lit', cutOn);
    setText($('small', cutB), q && !rest && q.cut ? '已使用' : price('cut'));
    cutB.setAttribute('aria-label', `刪掉兩個錯誤選項，${price('cut')}`);
    sprayB.hidden = !me.bag.spray; sprayB.disabled = G.over || cold; $('.items').classList.toggle('has', !sprayB.hidden);
    drawJam(clock()); paintAsk(); board.mine(me.mine);
  }

  // 每秒依照局勢更新背景景色
  function drawScene(now) {
    fights = fights.filter((t) => now - t < 15000);
    const s = G.players.map((_, i) => G.tiles.reduce((n, t) => n + (t[0] === i), 0));
    scene.update({ left: Math.max(0, endT - now), share: s, open: board.open, n: G.players.length, rank: G.players[G.you].rank - 1, heat: Math.min(3, fights.length), event: (G.sys.shock || []).length || now < boltT ? 'shock' : G.sys.bounty >= 0 ? 'bounty' : evT.kind === 'gold' && now - evT.at < 9000 ? 'gold' : '' });
  }
  // 戰況條右側的事件倒數
  function drawEvent(now, left) {
    const e = $('.evt'), who = G.sys.bounty, sm = innerWidth < 1100, sec = (t) => Math.max(0, Math.ceil((t - now) / 1000));
    let text, full = 45000, till = sys.next, kind = '';
    if (rp) { kind = 'reap'; till = now + full; text = '搶奪鐮刀'; } else if (now < sys.shock) { kind = 'shock'; till = sys.shock; full = 3000; text = (sm ? '雷擊 ' : '補給震盪，雷擊倒數 ') + sec(till); } else if (who >= 0 && now < sys.bounty) { kind = 'bounty'; till = sys.bounty; full = 20000; text = sm ? '懸賞 ' + sec(till) : `懸賞第一名，剩 ${sec(till)} 秒`; } else if (evT.kind === 'gold' && now - evT.at < 6000) { kind = 'gold'; till = evT.at + 6000; full = 6000; text = sm ? '空投' : '黃金空投，快搶寶箱'; } else if (sys.next >= endT - 5000) { kind = 'last'; till = endT; full = 20000; text = sm ? '衝刺 ' + sec(till) : `最後衝刺，剩 ${sec(till)} 秒`; } else { if (left <= 6e4) full = 20000; text = sm ? '事件 ' + sec(till) : `下一個事件，${sec(till)} 秒後`; }
    const c = 'evt' + (kind ? ' ' + kind : ''); if (e.className !== c) e.className = c;
    setText(e.lastChild, text); e.firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, (till - now) / full))})`;
  }
  // 選難度時，黃色提示條跟著事件換內容
  function hint(now) {
    const y = G.sys, mine = (y.shock || []).some((i) => G.tiles[i][0] === G.you);
    return G.me.rushNext ? '你被干擾了，下一題限時減半' : G.me.fogNext ? '你被干擾了，下一題會有塗鴉' : now < sys.shock && mine ? '雷擊快來了，用究級防護擋下' : y.bounty === G.you ? '你被懸賞了，守住邊境' : y.bounty >= 0 ? `攻打${own(y.bounty, '領地')}，少花 1 AP` : G.tiles.some((t) => t[3] > 1 && t[0] !== G.you) ? '黃金寶箱在地圖上，快去搶' : '選一種難度，繼續賺 AP';
  }
  // 免疫倒數每 0.1 秒更新，所以和其他按鈕分開
  function drawJam(now) {
    const me = G.me, d = JAM[me.jam], o = me.foe, p = G.players[o], cool = p ? Math.max(0, safeT[o] - now) : 0, sm = phone.matches || innerHeight < 521, k = me.bag.jam || 0;
    setText($('b', jamB), sm ? '干擾：' + d[1] : '一鍵干擾');
    setText($('small', jamB), !p ? '沒有對手' : cool ? `${sm ? '' : p.n + ' '}免疫 ${Math.ceil(cool / 1000)}${NB}秒` : (k ? '持有' + NB + k : ITEM.jam[2] + NB + '金幣') + (sm ? '' : '，鎖定 ' + p.n));
    const em = $('em', jamB); if (em.dataset.k !== me.jam) { em.dataset.k = me.jam; em.innerHTML = `<small>下一發</small>${sym(d[2])}<b>${d[0]}</b>`; $('svg path', jamB).setAttribute('d', sm ? d[2] : ITEM.jam[3]); }
    jamB.style.setProperty('--c', p ? tint(o) : '#fff');
    $('.cool', jamB).style.transform = `scaleX(${cool / 12000})`;
    const off = !p || cool > 0 || (!k && me.coin < ITEM.jam[2]) || G.over || busy > now || stunned(); if (jamB.disabled !== off) jamB.disabled = off;
    jamB.classList.toggle('own', k > 0 && !off); jamB.classList.toggle('immune', cool > 0);
    setAttr(jamB, 'aria-label', !p ? '一鍵干擾，沒有對手' : `一鍵干擾，下一發${d[0]}，鎖定 ${p.n}` + (cool ? '，對方免疫中' : ''));
  }

  const bl = $('.blast');
  bl.onpointerenter = (e) => { if (e.pointerType === 'mouse') { blast = true; paint(); } };
  bl.onpointerleave = () => { if (blast) { blast = false; paint(); } };
  bl.onclick = () => {
    if (busy > clock()) return;
    if (!G.me.bag.cross && G.me.coin < ITEM.cross[2]) { pop('金幣不足', '#FF5A4D', target); return; }
    busy = clock() + 700; blast = false; send({ t: 'item', item: 'cross', i: target });
  };
  $('.act').onclick = () => {
    const p = plan(target);
    if (p.no || busy > clock() || board.hold > clock()) return;
    if ((p.cost || 0) > G.me.ap) { pop('AP 不足', '#FF5A4D', target); return; }
    if (p.drop && !G.me.bag.drop && G.me.coin < ITEM.drop[2]) { pop('金幣不足', '#FF5A4D', target); return; }
    busy = clock() + 700;
    if (p.drop) send({ t: 'item', item: 'drop', i: target }); else send({ t: 'act', i: target, o: G.tiles[target][0], c: p.cost });
  };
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
    const real = clock(), now = rp ? froze : real, left = Math.max(0, endT - now), pre = wait - now, s = Math.ceil(Math.min(left, G.secs * 1000) / 1000), fin = left <= 6e4 && left > 0 && !rp, me = G.me, bar = $('.bar'), v = $('#veil');
    setText($('.time'), Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
    $('#game').classList.toggle('final', fin);
    $('#game').classList.toggle('alert', now < alertT);
    setText($('.news .tag'), fin ? innerWidth < 1100 ? '決戰' : '決戰時刻' : innerWidth < 1100 ? '戰況' : '即時戰況快報');
    if (!G.over && sys.shock > now && sys.shock - now <= 1050 && zapT !== sys.shock && (G.sys.shock || []).length) { if (sys.shock - zapT > 2000) sfx('charge'); zapT = sys.shock; }
    if (!G.over && s !== lastSec) { if (lastSec && s <= 10 && s > 0) { if (s > 3) sfx('tick'); else sfx('rapid', s); } lastSec = s; }
    if (fin && !saidFinal) { saidFinal = true; if (left > 58000) sfx('final'); news = []; newsT = 0; say('決戰時刻！最後 1 分鐘，守住你的領地', true, true); shake(); }
    if (news.length && real - newsT > (news[0].hot ? 500 : 1100)) nextNews();
    drawEvent(now, left); drawJam(now); drawGas(now); drawReap(real);
    const ws = G.players.map((_, i) => G.over ? [0, 0] : [walled(i), warded(i)]), wk = ws.join(); // 主堡的保護和究級防護的倒數
    if (board && wk !== wallK) { wallK = wk; ws.forEach(([x, w], i) => board.wall(G.players[i].base, w || x, w > 0, G.players[i].star)); board.ward(ws.map((x) => x[1] > 0)); paint(); }
    paintAsk();
    const ice = stunT > now, il = Math.ceil(Math.max(0, stunT - now) / 1000);
    if (ice !== stunOn) { stunOn = ice; paint(); paintGas(); }
    if (now - sceneT > 900) { sceneT = now; drawScene(now); }
    if (!G.over) countIn(pre); else $('#vs').hidden = $('#secret').hidden = true;
    drawQuest(now);
    // 開戰後就一路播到結束。對戰中每次更新都會重設 wait，所以不能只看它來決定要不要播。
    if (pre > 0) fighting = false; else if (!G.over) fighting = true;
    snd.music(tour ? 'lobby' : fighting && !G.over ? 'battle' : '', leftSec);
    const q = me.q, ql = Math.max(0, qEnd - Math.max(now, stunT)), hl = Math.ceil(Math.max(0, holdEnd - now) / 1000), ask = me.ph === 'ask';
    const bc = 'bar' + (ice && me.ph !== 'hold' ? ' bad' : ask ? ql <= 5000 ? ' hurry' : '' : me.ph === 'pick' || me.ph === 'make' ? ' pick' : me.ph === 'lock' ? '' : q.ok ? ' good' : ' bad'); if (bar.className !== bc) bar.className = bc;
    if (bar.dataset.lv !== '' + me.lv) { bar.dataset.lv = me.lv; bar.style.setProperty('--c', LV[me.lv][3]); }
    const bt = `scaleX(${ask ? (ql / q.limit).toFixed(4) : 0})`; if (bar.firstChild.style.transform !== bt) bar.firstChild.style.transform = bt;
    setText(bar.lastChild, ice && me.ph !== 'hold' ? `踩到地雷，凍結 ${il} 秒` : ask ? foggy() ? phone.matches ? '快把塗鴉擦開' : '選項被塗鴉遮住了，快擦開' : (q.rush ? '時間被壓縮，' : '') + `剩 ${Math.ceil(ql / 1000)} 秒`
      : me.ph === 'make' ? me.alone ? '等對手連回來出題' : '對手正在出題' : me.ph === 'lock' ? '正在核對答案'
      : me.ph === 'pick' ? hint(now)
        : q.ok ? `答對，+${LV[me.lv][1] * (q.dbl ? 2 : 1)} AP：${q.base} ${q.zh}` : `${q.pick === -2 ? '超時' : '答錯'}，凍結 ${hl} 秒：${q.base} ${q.zh}`);
  }
  setInterval(tick, 100);
  phone.addEventListener('change', paint);
  $('#menu').onclick = () => { $('#quit').textContent = '離開對戰'; $('#menud').showModal(); };
  $('#quit').onclick = (e) => { if (e.target.textContent !== '確定離開') e.target.textContent = '確定離開'; else { $('#menud').close(); send({ t: 'leave' }); } };

  /* ---------- 結算 ---------- */
  function onEnd(m) {
    END = m;
    const first = screen === 'game' && G && G.over;
    if (first) { $('#veil').hidden = false; setText($('#veil').firstChild, endT - clock() > 1500 ? '對戰結束' : '時間到'); }
    const fin = () => { if (END !== m) return; paintEnd(m); G = null; show('end'); const me = m.rank.find((r) => r.p === m.you); sfx(me && me.rank === 1 ? 'win' : 'lose'); if (me && me.rank === 1) party($('.swin'), 44); setTimeout(() => { if (screen === 'end') snd.music('lobby'); }, 3000); };
    if (first) setTimeout(() => { if (END === m) podium(m, fin); }, 1600); else fin();
  }
  // 頒獎台：2 人只請出第一名，3 人以上依序請出第三、第二、第一名。點一下可以跳過。
  function podium(m, done) {
    const o = $('#pod'), box = $('.pods'), duo = m.players.length < 3, top = m.rank.slice(0, 3).filter((r) => !duo || r.rank === 1), n = top.length;
    const end = duo ? 3600 : 5200; let over = false;
    const close = () => { if (over) return; over = true; o.onclick = null; done(); };
    box.textContent = ''; o.classList.toggle('duo', duo); setText($('.podh', o), n > 1 && top[n - 1].rank === 1 ? '並列第一' : duo ? '本局冠軍' : '頒獎台');
    (duo ? top : [top[1], top[0], top[2]]).forEach((r) => {
      const p = m.players[r.p], i = top.indexOf(r), e = el('div', 'pd r' + r.rank + (r.p === m.you ? ' me' : ''), box);
      e.style.setProperty('--c', SIDE[p.c][0]); e.style.setProperty('--at', (duo ? 700 : [1900, 1100, 300][i]) + 'ms');
      const w = el('div', 'pw', e); w.innerHTML = (r.rank === 1 ? '<svg class="crn" viewBox="0 0 48 30" aria-hidden="true"><path d="M4 27 1 6 14 15 24 2 34 15 47 6 44 27Z"/></svg>' : '') + face(p.c, SIDE[p.c][1], r.out ? 'off' : r.rank === 1 ? 'win' : 'ready');
      const b = el('b', 'pn', w); el('span', '', b, p.n); if (r.p === m.you) el('u', '', b, '(你)'); const s = el('div', 'ps', e); el('b', 'num', s, r.rank); el('span', 'num', s, r.score.toLocaleString() + NB + '分');
    });
    $('#veil').hidden = true; o.hidden = false; $('#game').inert = true; o.onclick = close; o.focus({ preventScroll: true });
    sfx('podium', duo ? 1 : 3); setTimeout(() => { if (!over && screen === 'game') party(o, 60); }, duo ? 900 : 2100); setTimeout(close, end);
  }
  function paintEnd(m) {
    const P = m.players, best = Math.max(1, m.rank[0].score), my = m.rank.find((r) => r.p === m.you), my0 = P[m.you], tie = m.rank.filter((r) => r.rank === my.rank).length > 1;
    const last = my.rank === Math.max(...m.rank.map((r) => r.rank)), rate = (r) => r.all ? Math.round(r.ok / r.all * 100) : 0;
    // 左邊是自己的成績
    $('.swin').style.setProperty('--c', SIDE[my0.c][0]); $('.wsym').innerHTML = face(my0.c, SIDE[my0.c][1], my.rank === 1 ? 'win' : 'idle');
    setText($('#wname'), my0.n); setText($('#wtxt'), (tie ? '並列第' : '第') + NB + my.rank + NB + '名'); $('.swin').classList.toggle('first', my.rank === 1);
    setText($('#wsub'), (my.rank === 1 ? tie ? '平分秋色' : '稱霸全場' : last && P.length > 2 ? '下局再戰' : my.rank === 2 ? '只差一步' : '繼續往上') + '，總分 ' + my.score.toLocaleString());
    const dl = $('#mine'); dl.textContent = '';
    [['佔領領地', my.tiles, '格'], ['答對率', rate(my), '%'], ['答對題數', `${my.ok}/${my.all}`, ''], ['最高連擊', my.best, '次'], ['搶下格數', my.took, '格'], ['攻破主堡', my.broke, '次']]
      .forEach(([k, v, u]) => { const d = el('div', '', dl); el('dt', '', d, k); const x = el('dd', 'num', d, '' + v); el('small', '', x, u); });
    // 每個人的秘密密令，現在才公布
    const ql = $('#qlist'); ql.textContent = '';
    m.rank.filter((r) => r.quest).forEach((r) => {
      const p = P[r.p], li = el('li', (r.star ? 'ok' : '') + (r.p === m.you ? ' me' : ''), ql); li.style.setProperty('--c', SIDE[p.c][0]);
      const b = el('b', '', li); b.innerHTML = sym(SIDE[p.c][1]); el('span', '', b, p.n); el('span', 'qt', li).innerHTML = QUEST[r.quest][0]; const e = el('em', '', li); if (r.star) e.innerHTML = sym(STAR); e.append(r.star ? '完成' : '未完成');
    });
    $('#quests').hidden = !ql.children.length;
    // 每一項只取最高的一位，沒有人做到的項目不顯示
    const bb = $('#best'); bb.textContent = '';
    [['答題王', 'ok', '題'], ['連擊王', 'best', '連擊'], ['搶地王', 'took', '格'], ['攻城王', 'broke', '次']].forEach(([t, k, u]) => {
      const r = m.rank.reduce((a, b) => b[k] > a[k] ? b : a); if (!r[k]) return;
      const p = P[r.p], d = el('div', 'bst' + (r.p === m.you ? ' me' : ''), bb); d.style.setProperty('--c', SIDE[p.c][0]); d.innerHTML = `<i>${sym(SIDE[p.c][1])}</i>`;
      const s = el('span', '', d); el('small', '', s, t); el('b', '', s, p.n); el('em', 'num', d, r[k] + NB + u);
    });
    $('#bests').hidden = !bb.children.length;
    const ol = $('#rank'); ol.textContent = '';
    m.rank.forEach((r) => {
      const li = el('li', r.p === m.you ? 'me' : '', ol), p = P[r.p]; el('span', 'rno num', li, r.rank);
      const b = el('span', 'rbar', li); b.style.setProperty('--c', SIDE[p.c][0]); b.style.setProperty('--w', r.score / best); b.innerHTML = '<i></i>' + sym(SIDE[p.c][1]);
      el('b', '', b, p.n + (r.p === m.you ? '（你）' : '')); el('span', 'num', b, r.score.toLocaleString());
      const t = el('span', 'rmeta', li); el('span', '', t, r.out ? '已離開' : r.tiles + NB + '格'); el('span', '', t, '答對' + NB + (r.all ? Math.round(r.ok / r.all * 100) : 0) + '%'); el('span', '', t, '金幣' + NB + r.coin);
    });
    const ws = [...new Map(m.wrong.map((x) => [x.w, x])).values()], me = m.rank.find((r) => r.p === m.you), box = $('#words'); box.textContent = '';
    setText($('#wh'), ws.length ? `這局答錯的 ${ws.length}${NB}個單字` : me.all ? '這局全部答對' : '這局沒有作答');
    ws.forEach((x) => { const d = el('div', 'wd', box), b = el('b', '', d, x.w); b.lang = 'en'; const i = el('i', '', d, `第${NB}${x.l}${NB}級`); i.style.setProperty('--c', x.l === 3 ? '#19C37D' : x.l === 6 ? '#FF5A4D' : '#FFD60A'); el('span', '', d, x.z); });
  }
  function party(box, n) { // 彩色紙片
    if (calm.matches) return;
    const w = box.clientWidth, h = box.clientHeight;
    for (let i = 0; i < n; i++) {
      const e = el('i', 'conf', box), x = Math.random() * w; e.style.background = ['#FFE100', '#FF2E2E', '#fff', '#111', '#19C37D', '#FF5FAE'][i % 6];
      e.animate([{ transform: `translate(${x}px,-30px) rotate(0)` }, { transform: `translate(${x + (Math.random() - .5) * 180}px,${h + 30}px) rotate(${Math.random() * 1400 - 700}deg)` }], { duration: 2200 + Math.random() * 2000, delay: Math.random() * 900, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'both' }).onfinish = () => e.remove();
    }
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
  Object.values(ITEM).forEach((d) => { const r = el('div', '', $('#itemdl')); r.innerHTML = sym(d[3]); const dt = el('dt', '', r, d[0]); el('small', '', dt, d[5] || (d[2] ? d[2] + NB + '金幣' : '第一名獎勵')); el('dd', '', r, d[4]); });
  $('#dblico').innerHTML = sym(DOUBLE); $('#peakico').innerHTML = sym(PEAK);
  Object.values(JAM).forEach((d) => { const r = el('div', '', $('#jamdl')); r.innerHTML = sym(d[2]); el('dt', '', r, d[0]); el('dd', '', r, d[3]); });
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
  if (sess) veil('重新連線中', '你的領地和分數都還在。', '離開房間'); else if (store.get(localStorage, 'tour') !== '1') ask.showModal(); // 第一次進大廳時，先問要不要看導覽
  document.fonts.forEach((f) => f.load().catch(() => {})); // 只有題庫用到的字放在第二個字型檔，先載入，第一題出現時才不會換字型
  net.start((m) => { if (on[m.t]) on[m.t](m); }, (k) => { key = k; }).then(() => {
    ready = true;
    for (const e of document.querySelectorAll('.ver')) setText(e, net.version);
    rooms = createRooms(net.version, paintRooms); rooms.look(screen === 'lobby');
    if (sess) back(sess); else if (pending) net.enter({ ...pending, seen: seenQ() });
    pending = null;
  }).catch((e) => { console.error(e); sess = null; veil(); on.err({ m: '載入失敗，請重新整理網頁' }); });
});
