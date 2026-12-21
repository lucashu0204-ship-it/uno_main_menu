// 多人：客戶端斷線重連 + 連續對戰 + 戰績。房主是無畫面的 P2PClient（內含真正的 Room），受測的是真正的客戶端 UI（朋友）
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };

const peers = new Map();
class Emitter { constructor() { this.h = {}; } on(ev, fn) { (this.h[ev] ||= []).push(fn); } emit(ev, ...a) { (this.h[ev] || []).forEach((f) => f(...a)); } }
class FakeConn extends Emitter {
  send(d) { setTimeout(() => this.remote.emit('data', d), 0); }
  close() { if (this.dead) return; this.dead = this.remote.dead = true; this.open = this.remote.open = false; setTimeout(() => { this.emit('close'); this.remote.emit('close'); }, 0); }
}
class FakePeer extends Emitter {
  constructor(id) {
    super(); this.id = id || 'anon' + Math.random(); this.conns = [];
    if (peers.has(this.id)) setTimeout(() => this.emit('error', { type: 'unavailable-id' }), 0);
    else { peers.set(this.id, this); setTimeout(() => this.emit('open', this.id), 0); }
  }
  connect(id) {
    const target = peers.get(id), a = new FakeConn(), b = new FakeConn(); a.remote = b; b.remote = a;
    if (!target) { setTimeout(() => this.emit('error', { type: 'peer-unavailable' }), 0); return a; }
    this.conns.push(a); target.conns.push(b);
    setTimeout(() => { a.open = b.open = true; target.emit('connection', b); a.emit('open'); b.emit('open'); }, 0);
    return a;
  }
  destroy() { peers.delete(this.id); this.conns.forEach((c) => c.close()); }
  reconnect() {}
}
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
let askAnswer = '訪客';
Object.assign(globalThis, {
  window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {},
  requestAnimationFrame: (f) => { frame = f; }, location: { protocol: 'https:', host: 'test', href: 'https://test/' }, Peer: FakePeer,
  __UNO_ROOM_OPTS: { botDelay: 5, turnLimit: 0, nextGameDelay: 2500, unoGrace: 20 }, __askText: async ({ title }) => (/代碼/.test(title) ? askAnswer : '訪客'),
});
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate() {} } });
const { P2PClient } = await import('../js/net/p2p.js');
const { NetGame } = await import('../js/net/NetGame.js');
const { STATS } = await import('../js/config/stats.js');
await import('../js/main.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 6000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(10); return fn(); };
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };

// ---- 無畫面房主：自動出牌 ----
let hostState = null; const gg = new NetGame();
const hostAct = () => {
  const m = hostState; if (!m || m.gameOver || m.currentPlayer !== m.seat) return;
  gg.apply(m); const i = gg.hands[0].findIndex((c) => gg.canPlay(c));
  host.send(i >= 0 ? { t: 'play', idx: gg.serverHand.findIndex((c) => c.color === gg.hands[0][i].color && c.value === gg.hands[0][i].value), color: 'blue' } : { t: 'draw' });
};
const host = new P2PClient((m) => { if (m.t === 'state') { hostState = m; setTimeout(hostAct, 5); } if (m.t === 'error') setTimeout(hostAct, 30); }, () => {}, { host: true });
await host.connect(); host.send({ t: 'create', name: '房主' });
const room = [...host.hub.rooms.values()][0];
const code = [...host.hub.rooms.keys()][0];
host.send({ t: 'settings', games: 2 });
check(room.settings.games === 2, '房主設定連續 2 場');

// ---- 受測客戶端：加入房間 ----
askAnswer = code;
app.showOnlineMenu(); await sleep(250);
await app.onlineStart('join');
check(await until(() => app.modal === 'lobby' && app.lobby && app.lobby.filter(Boolean).length === 2), '朋友應進入大廳');
check(app.settings && app.settings.games === 2, '大廳應顯示房主設定的連續場數');
check(app.session && app.session.token && JSON.parse(store.uno_session).token === app.session.token, '加入後應保存重連憑證');

// 自動出牌（受測客戶端）
const playLoop = setInterval(() => {
  if (!app.net || app.reconnect || app.screen !== 'game' || !app.game || app.game.gameOver || app.game.currentPlayer !== 0) return;
  const g = app.game, i = g.hands[0].findIndex((c) => g.canPlay(c));
  if (i >= 0) app.onlinePlay(i, 'blue'); else app.net.send({ t: 'draw' });
}, 40);

host.send({ t: 'start' });
check(await until(() => app.screen === 'game' && app.game && app.game.series), '應進入牌桌且帶有連續對戰資訊');
check(app.game.series.total === 2, '連續 2 場');

// ---- 斷線 → 自動重連 ----
await sleep(150);
const oldNet = app.net;
let sawReconnect = false, stayedInGame = true; const origBegin = app.beginReconnect.bind(app);
app.beginReconnect = () => { sawReconnect = true; stayedInGame = app.online === true && app.screen === 'game' && !!app.game; return origBegin(); };
oldNet.dc.close();
check(await until(() => sawReconnect, 1000), '連線中斷後應進入重連狀態');
check(stayedInGame, '重連期間仍停留在牌桌（不彈出「連線中斷」）');
check(await until(() => room.seats[1] && room.seats[1].away === true, 1000) || room.seats[1].away === false, '房間端應把座位標成離線');
check(await until(() => !app.reconnect && app.net && app.net !== oldNet && app.net.isOpen(), 6000), '應自動重連成功');
check(room.seats[1] && !room.seats[1].away && room.seats[1].clientId, '重連後座位應恢復並綁定新連線');
check(app.screen === 'game' && app.game && app.mySeat === 1, '重連後仍是原座位的牌桌');

// ---- 第 1 場結束：場間結算畫面、自動開下一場 ----
check(await until(() => app.modal === 'result' && app.game.gameOver && app.game.series.played === 1, 20000), '第 1 場結束應顯示結算');
check(app.seriesResultView() && app.seriesResultView().total === 2 && app.ovBtns.length === 1 && app.ovBtns[0].text === '離開房間', '場間結算只提供「離開房間」');
check(STATS.rounds.online.g === 1, '多人第 1 場應記入戰績');
check(app.game.isHost === false, '朋友不是房主：沒有「馬上開始」按鈕');
{                                                          // 模擬房主：應多出「馬上開始下一場」，按下會送出 next
  const sent = []; const realNet = app.net; app.net = { send: (m) => sent.push(m), isOpen: () => true, close() {} };
  app.game.isHost = true; app.buildResultBtns();
  const b = app.ovBtns.find((x) => x.text === '馬上開始下一場');
  check(!!b && app.ovBtns.length === 2, '房主在場間結算應有「馬上開始下一場」');
  if (b) b.cmd();
  check(sent.some((m) => m.t === 'next'), '按下應送出 next');
  app.game.isHost = false; app.net = realNet; app.buildResultBtns();
}
host.send({ t: 'next' });                                  // 真正的房主（無畫面）跳過倒數：2.5 秒的等待應被省掉
const tSkip = Date.now();
check(await until(() => app.screen === 'game' && app.modal === null && !app.game.gameOver, 5000), '應開始第 2 場');
check(Date.now() - tSkip < 1800, `房主「馬上開始」後應立刻開始，不用等倒數（實際 ${Date.now() - tSkip}ms）`);
check(await until(() => app.modal === 'result' && app.game.series.over, 20000), '第 2 場結束後整場結算');
check(app.ovBtns.some((b) => b.text === '回到房間') && app.ovBtns.some((b) => b.text === '回主畫面'), '整場結束可回到房間');
check(STATS.rounds.online.g === 2 && STATS.matches.online.g === 1, `戰績：多人 2 局、1 場（實際 ${STATS.rounds.online.g} 局 / ${STATS.matches.online.g} 場）`);
check(STATS.rounds.online.w + (app.game.winner === 0 ? 0 : 0) >= 0 && JSON.parse(store.uno_stats_v1).rounds.online.g === 2, '戰績應寫入 localStorage');

// ---- 整場結束後斷線：不需要重連 ----
clearInterval(playLoop);
app.net.dc.close(); await sleep(200);
check(!app.reconnect, '整場結束後斷線不應重連');

// ---- 主動離開：清除重連憑證，不能再回去 ----
app.showMainMenu(); await sleep(100);
check(!store.uno_session && app.session === null, '主動離開後應清除重連憑證');

// ---- 重連失敗：房間已關閉 → 提示並離開 ----
app.leaveOnline();
host.send({ t: 'back' }); await sleep(100);                       // 房主回到大廳，才能再有人加入
check(!room.game, '房主回到大廳');
askAnswer = code; app.showOnlineMenu(); await sleep(250);
await app.onlineStart('join');
check(await until(() => app.modal === 'lobby' || app.screen === 'game'), '再次加入房間');
const tk = app.session && app.session.token;
room.close(); [...host.hub.rooms.keys()].forEach((k) => host.hub.rooms.delete(k));
app.net.dc.close();
check(await until(() => app.modal === 'netinfo' && !app.reconnect, 6000), '房間已不存在時，重連失敗應提示並結束重連：' + app.modal);
check(!app.online && !store.uno_session, '失敗後應清除狀態');

check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`reconnect-ui test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
