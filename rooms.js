// 大廳的公開房間列表：房主透過公共中繼站定時公告，大廳的人收聽。只傳房號、房主暱稱和人數。
import { createEvent, createSigner, topicToKind } from './vendor/nostr/protocol.mjs';
import { defaultRelayUrls } from './vendor/nostr/index.mjs';
import { getRelays, makeSocket } from './vendor/core/index.mjs';

const TOPIC = 'the-battle-game-1-rooms';
const EVERY = 15000, STALE = 40000, REST = 2500, MOST = 40; // 公告間隔、多久沒消息就移除、最短公告間隔、最多列出幾間

export function createRooms(version, onList) {
  const rooms = new Map();
  let clients = [], signer = null, looking = false, mine = null, sentAt = 0, timer = 0, idle = 0, ready = false, readyT = 0;
  const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
  const list = () => [...rooms.values()].sort((a, b) => (a.n >= a.m) - (b.n >= b.m) || a.at - b.at);
  const tell = () => { if (looking) onList(list(), ready); };

  async function post(m) {
    const live = clients.filter((c) => c.live);
    if (!live.length) return;
    signer ??= createSigner();
    const e = await createEvent(TOPIC, JSON.stringify({ v: version, ...m }), signer);
    live.forEach((c) => c.s.send(e));
  }
  const announce = () => { clearTimeout(timer); timer = 0; if (mine) { sentAt = Date.now(); post({ t: 'room', ...mine }); timer = setTimeout(announce, EVERY); } };
  const soon = (wait) => { clearTimeout(timer); timer = setTimeout(announce, Math.max(wait, sentAt + REST - Date.now())); };

  // 別人傳來的內容一律檢查過才使用。
  function got(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'who') { if (mine) soon(Math.random() * 700); return; }
    if (!looking || m.v !== version || typeof m.c !== 'string' || !/^[A-Z0-9]{4}$/.test(m.c)) return;
    if (m.t === 'gone') { if (rooms.delete(m.c)) tell(); return; }
    const n = m.n | 0, cap = m.m | 0, h = typeof m.h === 'string' ? [...m.h.replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, 8).join('') : '';
    if (m.t !== 'room' || !h || cap < 2 || cap > 6 || n < 1 || n > cap) return;
    const old = rooms.get(m.c);
    if (!old && rooms.size >= MOST) return;
    rooms.set(m.c, { c: m.c, h, n, m: cap, at: old ? old.at : Date.now(), seen: Date.now() });
    if (!old || old.n !== n || old.h !== h || old.m !== cap) tell();
  }

  function connect() {
    if (clients.length) return;
    ready = false; clearTimeout(readyT); readyT = setTimeout(() => { ready = true; tell(); }, 6000);
    clients = getRelays({ appId: 'the-battle-game-1' }, defaultRelayUrls, 5, true).map((url) => {
      const c = { live: false, fresh: false }, sub = 'b' + Math.random().toString(36).slice(2);
      const start = () => {
        c.live = true; c.fresh = false;
        c.s.send(JSON.stringify(['REQ', sub, { kinds: [topicToKind(TOPIC)], since: Math.floor(Date.now() / 1000) - 600, '#x': [TOPIC] }]));
        setTimeout(() => { c.fresh = true; }, 3000);
        if (looking) post({ t: 'who' });
        if (mine) soon(300);
      };
      c.s = makeSocket(url, (data) => {
        const m = json(data);
        if (!Array.isArray(m) || m[1] !== sub) return;
        if (m[0] === 'EOSE') { c.fresh = true; clearTimeout(readyT); readyT = setTimeout(() => { ready = true; tell(); }, 2500); } // 等房主回覆
        if (m[0] === 'EVENT' && c.fresh && m[2] && typeof m[2].content === 'string' && m[2].content.length < 400) got(json(m[2].content));
      }, start);
      c.s.ready.then(start, () => {});
      return c;
    });
  }
  const settle = () => { // 沒有人需要時才斷線，留一點時間讓最後的公告送出
    clearTimeout(idle);
    if (looking || mine) connect(); else idle = setTimeout(() => { clients.forEach((c) => c.s.close()); clients = []; }, 1500);
  };
  setInterval(() => { let ch = false; for (const [k, r] of rooms) if (Date.now() - r.seen > STALE) { rooms.delete(k); ch = true; } if (ch) tell(); }, 2000);

  return {
    look(v) {
      if (v === looking) return;
      looking = v; rooms.clear();
      const had = clients.length > 0;
      settle();
      if (v) { tell(); if (had) { ready = false; readyT = setTimeout(() => { ready = true; tell(); }, 2500); post({ t: 'who' }); } }
    },
    host(r) { // r 是 {c 房號, h 房主暱稱, n 目前人數, m 人數上限}，不公告時是 null
      if (JSON.stringify(r) === JSON.stringify(mine)) return;
      const was = mine; mine = r;
      if (was && (!r || r.c !== was.c)) post({ t: 'gone', c: was.c });
      if (r) soon(100); else clearTimeout(timer);
      settle();
    }
  };
}
