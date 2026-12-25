// THE BATTLE 連線測試：只確認玩家之間能不能直接連線，不含遊戲內容。
import { joinRoom, getRelaySockets } from './vendor/nostr/index.mjs';

const VERSION = '0.1.0', APP = 'the-battle-connection-test', CHECKS = 20, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const $ = (s) => document.querySelector(s);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* 無痕模式可能不能保存 */ } } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secs = (ms) => (ms / 1000).toFixed(1) + ' 秒';

// ---- 畫面 ----
const setMode = (night) => { document.documentElement.classList.toggle('night', night); $('#mode').textContent = night ? '日間模式' : '夜間模式'; store.set('mode', night ? 'night' : 'day'); };
setMode(store.get('mode') === 'night');
$('#mode').onclick = () => setMode(!document.documentElement.classList.contains('night'));
$('#help').onclick = () => $('#dlg').showModal();
$('#close').onclick = () => $('#dlg').close();
for (const d of document.querySelectorAll('[data-lic]')) d.ontoggle = async () => {
  const p = d.querySelector('pre');
  if (d.open && !p.textContent) p.textContent = await fetch('licenses/' + d.dataset.lic).then((r) => r.text()).catch(() => '讀取失敗，請看 licenses 資料夾。');
};
$('#ver').textContent = VERSION;
const say = (el, text) => { el.textContent = text; el.hidden = !text; };

const clean = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
const fromHash = () => clean(decodeURIComponent(location.hash.slice(1)));
$('#code').value = fromHash() || Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => LETTERS[b % 32]).join('');
addEventListener('hashchange', () => { if (!T) $('#code').value = fromHash() || $('#code').value; });
$('#nick').value = store.get('nick') || '';

// ---- 測試 ----
let T = null; // 目前的測試；離開後是 null

const device = () => {
  const u = navigator.userAgent;
  const os = /iPhone|iPad/.test(u) ? 'iPhone 或 iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : '其他系統';
  const br = /Line\//.test(u) ? 'LINE 內建瀏覽器' : /Edg/.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung 瀏覽器' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : '其他瀏覽器';
  return os + '，' + br;
};

// 看實際使用的連線路徑，只取類型，不記錄位址。
const route = async (pc) => {
  if (!pc) return null;
  const st = await pc.getStats();
  let pair = null;
  for (const s of st.values()) if (s.type === 'transport' && s.selectedCandidatePairId) pair = st.get(s.selectedCandidatePairId);
  if (!pair) for (const s of st.values()) if (s.type === 'candidate-pair' && s.state === 'succeeded' && (s.nominated || s.selected)) pair = s;
  const a = pair && st.get(pair.localCandidateId), b = pair && st.get(pair.remoteCandidateId);
  if (!a || !b) return null;
  const ip = (a.address || a.ip || b.address || b.ip || '').includes(':') ? 'IPv6' : (a.address || a.ip || b.address || b.ip) ? 'IPv4' : '';
  return { relay: a.candidateType === 'relay' || b.candidateType === 'relay', kind: [a.candidateType, b.candidateType, a.protocol, ip].filter(Boolean).join('／') };
};

const start = (code, nick, net) => {
  const t = T = { code, nick, net, id: crypto.randomUUID(), t0: performance.now(), peers: new Map(), byPeer: new Map(), errors: new Set(), relays: 0, relayAt: 0, away: 0, backs: [] };
  const room = t.room = joinRoom({
    appId: APP, password: APP + ':' + code, identity: 'none', maxUsers: 6, relayConfig: { warnOnRelayFailure: false },
  }, code);
  const hello = room.makeAction('hello'), echo = room.makeAction('echo', { kind: 'request' });
  const greet = (target) => hello.send({ id: t.id, nick, net }, target ? { target } : {}).catch(() => {});
  echo.onRequest((d) => d);

  room.onPeerJoin(({ peerId }) => {
    if (T !== t) return;
    greet(peerId);
  });
  hello.onMessage((d, { peerId }) => {
    if (T !== t || typeof d?.id !== 'string') return;
    let p = t.peers.get(d.id);
    if (!p) for (const [id, o] of t.peers) if (!o.live && o.nick === String(d.nick || '').slice(0, 8)) { t.peers.delete(id); t.peers.set(d.id, p = o); break; } // 對方重新整理後回來
    if (!p) t.peers.set(d.id, p = { nick: String(d.nick || '').slice(0, 8), net: String(d.net || '').slice(0, 6), at: performance.now(), ok: 0, sent: 0, rtt: [], drops: 0, route: null, live: true });
    p.live = true;
    p.peer = peerId;
    t.byPeer.set(peerId, p);
    if (!p.busy) check(t, p, echo);
    draw();
  });
  room.onPeerLeave(({ peerId }) => {
    const p = t.byPeer.get(peerId);
    t.byPeer.delete(peerId);
    if (p && p.peer === peerId) { p.live = false; p.drops++; }
    draw();
  });
  room.onError((e) => { t.errors.add(e.code); draw(); });

  t.timer = setInterval(() => {
    let up = 0;
    for (const s of Object.values(getRelaySockets())) if (s?.readyState === 1) up++;
    t.relays = up;
    if (up) t.relayAt ||= performance.now();
    draw();
  }, 500);
};

// 先連續來回 20 次，之後每 2 秒確認一次，斷線重連後接著測。
const check = async (t, p, echo) => {
  p.busy = true;
  const pad = 'x'.repeat(1500); // 大小接近遊戲的一次更新
  while (T === t) {
    if (!p.live || document.hidden) { await sleep(300); continue; }
    const peer = p.peer, n = p.sent, at = performance.now();
    let ok = false;
    try { ok = (await echo.request({ n, pad }, { target: peer, timeoutMs: 4000 }))?.n === n; } catch { /* 沒有收到回覆 */ }
    if (T !== t) return;
    if (!p.live || peer !== p.peer || document.hidden) continue; // 斷線或切換畫面期間不列入成功率
    p.sent++;
    if (ok) {
      p.ok++;
      p.rtt.push(performance.now() - at);
      if (p.rtt.length > 60) p.rtt.shift();
      if (t.waiting) { t.backs.push(performance.now() - t.waiting); t.waiting = 0; }
    }
    if (p.sent % 5 === 1) p.route = await route(t.room.getPeers()[peer]?.connection).catch(() => null) || p.route;
    draw();
    await sleep(p.sent < CHECKS ? 100 : 2000);
  }
};

document.addEventListener('visibilitychange', () => {
  if (!T) return;
  if (document.hidden) T.hid = performance.now();
  else if (T.hid) { T.away++; T.awayMs = performance.now() - T.hid; T.hid = 0; if (T.peers.size) T.waiting = performance.now(); }
});

const mid = (a) => (a.length ? Math.round([...a].sort((x, y) => x - y)[a.length >> 1]) : null);
const errText = { 'relay-failed': '有配對伺服器連不上', 'peer-connect-failed': '找到對方，但無法直接連線', 'room-full': '房間已滿', 'handshake-failed': '身分確認失敗', 'decrypt-failed': '配對資料無法解密', 'peer-error': '連線中斷', 'identity-failed': '瀏覽器無法建立身分' };

const step = (id, state, text) => { const li = $(id); li.className = state; const s = li.querySelector('span'); if (s.textContent !== text) s.textContent = text; };
const draw = () => {
  const t = T;
  if (!t) return;
  const now = performance.now(), age = now - t.t0, ps = [...t.peers.values()], live = ps.filter((p) => p.live), done = live.filter((p) => p.ok >= CHECKS);
  step('#s1', t.relays ? 'ok' : age > 15000 ? 'bad' : '', t.relays ? `已連上 ${t.relays} 個，用了 ${secs(t.relayAt - t.t0)}` : age > 15000 ? '連不上，請換一個網路再試' : '連線中…');
  const blocked = t.errors.has('peer-connect-failed') && !live.length;
  step('#s2', live.length ? 'ok' : blocked || ps.length || age > 60000 ? 'bad' : '', live.length ? `已連上 ${live.length} 人` : ps.length ? '對方斷線，等待重新連線…' : blocked ? '找到對方，但這兩個網路無法直接連線' : age > 60000 ? '還沒找到，請確認對方的房號相同' : '等待對方加入…');
  step('#s3', live.length && done.length === live.length ? 'ok' : '', !live.length ? '尚未開始' : done.length === live.length ? '正常' : `${Math.min(...live.map((p) => p.ok))} / ${CHECKS}`);

  const box = $('#peers');
  while (box.children.length > ps.length) box.lastChild.remove();
  ps.forEach((p, i) => {
    let el = box.children[i];
    if (!el) {
      el = document.createElement('section');
      el.innerHTML = '<h3><span></span><i class="tag"></i></h3><dl><div><dt>來回時間</dt><dd></dd></div><div><dt>成功率</dt><dd></dd></div><div><dt>連線方式</dt><dd></dd></div><div><dt>斷線次數</dt><dd></dd></div></dl>';
      box.append(el);
    }
    el.className = 'card peer' + (p.live ? '' : ' off');
    const [name, tag, ...dd] = el.querySelectorAll('h3 span,.tag,dd');
    name.textContent = `${p.nick}（${p.net}）`; tag.textContent = p.live ? '已連線' : '已斷線';
    const m = mid(p.rtt);
    [m === null ? '－' : m + ' 毫秒', p.sent ? Math.floor(p.ok / p.sent * 100) + '%' : '－', !p.route ? '－' : p.route.relay ? '經過中繼' : '直接連線', p.drops + ' 次'].forEach((v, k) => { dd[k].textContent = v; });
  });

  const text = [
    `THE BATTLE 連線測試 ${VERSION}`, `房號 ${t.code}，${t.nick}，${t.net}`, device(), `已測 ${secs(age)}`,
    `配對網路：${t.relayAt ? `目前 ${t.relays} 個，${secs(t.relayAt - t.t0)}連上` : '沒有連上'}`,
    ...(ps.length ? ps.map((p) => `${p.nick}（${p.net}）：${p.live ? '已連線' : '已斷線'}，開始後 ${secs(p.at - t.t0)}連上，成功 ${p.ok}/${p.sent}，來回 ${mid(p.rtt) ?? '－'} 毫秒，斷線 ${p.drops} 次${p.route ? `，${p.route.kind}` : ''}`) : ['還沒有連上任何人']),
    `切換 App：${t.away} 次${t.backs.length ? `，回來後 ${t.backs.map(secs).join('、')}恢復` : ''}`,
    ...(t.errors.size ? ['其他狀況：' + [...t.errors].map((c) => errText[c] || c).join('、')] : []),
  ].join('\n');
  if (!String(getSelection())) $('#report').textContent = t.report = text; else t.report = text;
};

const leave = () => { const t = T; T = null; clearInterval(t.timer); return t.room.leave().catch(() => {}); };
$('#join').onsubmit = (e) => {
  e.preventDefault();
  const code = clean($('#code').value), nick = $('#nick').value.trim(), net = $('[name=net]:checked')?.value;
  const bad = !nick ? '請先輸入暱稱。' : code.length < 4 ? '房號要有 4 個英文字母或數字。' : !net ? '請選擇現在用的網路。' : '';
  say($('#jerr'), bad);
  if (bad) return;
  store.set('nick', nick);
  history.replaceState(null, '', '#' + code);
  $('#rcode').textContent = code;
  $('#peers').textContent = '';
  try { start(code, nick, net); } catch (err) { T = null; say($('#jerr'), '無法開始：' + err.message); return; }
  $('#join').hidden = true; $('#run').hidden = false; scrollTo(0, 0); draw();
};
$('#leave').onclick = async () => { $('#leave').disabled = true; await leave(); $('#leave').disabled = false; $('#run').hidden = true; $('#join').hidden = false; };
const copy = async (b, text) => {
  const old = b.dataset.t ||= b.textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = '已複製'; } catch { b.textContent = '請長按文字複製'; }
  setTimeout(() => { b.textContent = old; }, 1600);
};
$('#link').onclick = (e) => copy(e.currentTarget, location.href);
$('#copy').onclick = (e) => copy(e.currentTarget, T.report);

if (!window.RTCPeerConnection || !crypto.subtle) { say($('#fatal'), '這個瀏覽器不能測試，請改用 Chrome、Safari 或 Edge，並確認網址是 https 開頭。'); $('#go').disabled = true; }
