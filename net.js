// 連線層：載入規則程式，並把玩家的瀏覽器直接連在一起。畫面只需要 send() 和收到的訊息。
import { joinRoom, createUserIdentity, importUserIdentity, exportUserIdentity } from './vendor/nostr/index.mjs';

const APP = 'the-battle-game-1';
// clock 是遊戲用的時間：裝置在對戰中自動校時，倒數也不會跳。差超過 5 秒時（例如手機休眠後）才重新對準。
let base = Date.now() - performance.now();
export const clock = () => {
  const d = Date.now() - performance.now() - base;
  if (Math.abs(d) > 5000) base += d;
  return Math.floor(base + performance.now());
};
let core = null, link = null, closing = Promise.resolve(), show = () => {}, saveKey = () => {};

const loadCore = async () => {
  const ready = new Promise((ok) => { globalThis.battleReady = ok; });
  const go = new globalThis.Go();
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r; };
  const [mod, bank] = await Promise.all([
    get('rules.wasm').then((r) => r.arrayBuffer()).then((b) => WebAssembly.instantiate(b, go.importObject)),
    get('questions.dat').then((r) => r.arrayBuffer())
  ]);
  go.run(mod.instance);
  const c = await ready;
  return [c, c.bank(new Uint8Array(bank))];
};

// 每個事件都交給規則程式，再把結果送出去。
const run = (name, ...a) => {
  if (!core) return;
  const s = core[name](clock(), ...a);
  if (!s) return;
  const o = JSON.parse(s);
  for (const [to, m] of o.send || []) if (link) link.send(to, m);
  if (o.net === 'close') close();
  if (o.net === 'open') open(o.code);
  for (const m of o.ui || []) show(m);
};

const close = () => {
  const l = link;
  link = null;
  if (l) closing = l.end();
};

let who = null;
const open = (code) => {
  close();
  const l = link = { tails: new Map(), room: null, act: null };
  // 照順序送出，前一則送完才送下一則。
  l.send = (to, m) => { const t = l.tails.get(to); if (t) l.tails.set(to, t.then(() => l.act.send(m, { target: to })).catch(() => {})); };
  l.end = async () => {
    await Promise.race([Promise.all(l.tails.values()), new Promise((r) => setTimeout(r, 1000))]);
    await new Promise((r) => setTimeout(r, 300));
    if (l.room) await l.room.leave().catch(() => {});
  };
  const id = who;
  closing.then(() => {
    if (link !== l) return;
    const room = l.room = joinRoom({ appId: APP, password: APP + ':' + code, identity: id, maxUsers: 12, relayConfig: { warnOnRelayFailure: false } }, code);
    l.act = room.makeAction('m');
    l.act.onMessage((m, { peerId }) => { if (link === l) run('recv', peerId, m); });
    room.onPeerJoin(({ peerId, userId }) => { l.tails.set(peerId, Promise.resolve()); if (link === l) run('join', peerId, userId); });
    room.onPeerLeave(({ peerId }) => { l.tails.delete(peerId); if (link === l) run('gone', peerId); });
    room.onError((e) => console.warn(e.code));
  });
};

const identify = async (key) => {
  who = key ? await importUserIdentity(key).catch(() => null) : null;
  if (!who) who = await createUserIdentity();
  core.init(who.userId);
  saveKey(exportUserIdentity(who));
};

export const net = {
  version: '',
  ids: ['', '', ''], // 每種難度的題目識別碼，照題號接在一起，每題 5 個字
  async start(onMessage, onKey) {
    show = onMessage; saveKey = onKey;
    const [c, b] = await loadCore();
    if (!b.ok) throw new Error(b.bad.join('\n'));
    core = c; this.version = c.version; this.ids = b.ids;
    setInterval(() => run('tick'), 50);
    document.addEventListener('visibilitychange', () => run('tick'));
  },
  async enter(m) { await identify(null); run('ui', JSON.stringify(m)); },
  async resume(s, snap) { await identify(s.key); run('resume', s.nick, s.code, snap || 'null'); },
  send(m) { run('ui', JSON.stringify(m)); },
  save: () => core ? core.save() : '',
  // 測試與除錯用：看目前的連線狀態。
  peers: () => link && link.room ? link.room.getPeers() : {}
};
