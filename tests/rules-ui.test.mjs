// 真正的客戶端操作：7 換牌選對象、搶出點一下、大手牌（房主 = 受測客戶端，朋友 = 無畫面連線）
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const peers = new Map();
class Emitter { constructor() { this.h = {}; } on(ev, fn) { (this.h[ev] ||= []).push(fn); } emit(ev, ...a) { (this.h[ev] || []).forEach((f) => f(...a)); } }
class FakeConn extends Emitter { send(d) { setTimeout(() => this.remote.emit('data', d), 0); } close() { if (this.dead) return; this.dead = this.remote.dead = true; setTimeout(() => { this.emit('close'); this.remote.emit('close'); }, 0); } }
class FakePeer extends Emitter {
  constructor(id) { super(); this.id = id || 'anon' + Math.random(); this.conns = []; if (peers.has(this.id)) setTimeout(() => this.emit('error', { type: 'unavailable-id' }), 0); else { peers.set(this.id, this); setTimeout(() => this.emit('open', this.id), 0); } }
  connect(id) { const t = peers.get(id), a = new FakeConn(), b = new FakeConn(); a.remote = b; b.remote = a; if (!t) { setTimeout(() => this.emit('error', { type: 'peer-unavailable' }), 0); return a; } this.conns.push(a); setTimeout(() => { a.open = b.open = true; t.emit('connection', b); a.emit('open'); b.emit('open'); }, 0); return a; }
  destroy() { peers.delete(this.id); this.conns.forEach((c) => c.close()); } reconnect() {}
}
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; },
  location: { protocol: 'https:', host: 'test', href: 'https://test/' }, Peer: FakePeer, __UNO_ROOM_OPTS: { botDelay: 100000, turnLimit: 0, unoGrace: 20 }, __askText: async () => '房主' });
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate() {} } });
const { P2PClient } = await import('../js/net/p2p.js');
const { Card } = await import('../js/game/Card.js');
const { CW } = await import('../js/config/constants.js');
await import('../js/main.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 5000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(10); return fn(); };
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const C = (c, v) => new Card(c, v);
const tap = (x, y) => handlers.pointerdown({ preventDefault() {}, isPrimary: true, clientX: x, clientY: y });

app.showOnlineMenu(); await sleep(250);
await app.onlineStart('create');
await until(() => app.modal === 'lobby');
const guest = new P2PClient(() => {}, () => {}, { host: false, code: app.roomCode });
await guest.connect(); guest.send({ t: 'join', code: app.roomCode, name: '朋友' });
await until(() => app.lobby && app.lobby.filter(Boolean).length === 2);
app.net.send({ t: 'settings', rules: { sevenSwap: true, jumpIn: true, zeroRotate: true } });
await until(() => app.settings.rules.jumpIn);
app.net.send({ t: 'start' });
check(await until(() => app.screen === 'game' && app.game), '應開局');
const room = [...app.net.hub.rooms.values()][0];
const sg = () => room.game;
const scene = async (mine, current, theirs = [C('yellow', '3')]) => {
  const g = sg(); g.discardPile.push(C('red', '5')); g.currentColor = 'red'; g.currentPlayer = current; g.pendingDraw = 0; g.mustDraw = false; g.direction = 1;
  g.hands = [mine, theirs, [C('blue', '2'), C('blue', '4')], [C('blue', '6'), C('blue', '8'), C('blue', '9')]];
  g.unoPending = null; g.message = 'scene' + Math.random(); room.advance(); await sleep(900);
  g.hands[0] = mine; g.unoPending = null;
};

// ---- 7 換牌 ----
await scene([C('red', '7'), C('green', '1'), C('green', '2')], 0);
const idx7 = app.game.hands[0].findIndex((c) => c.value === '7');
app.onCardTap(idx7); await sleep(200); app.onCardTap(idx7); await sleep(100);
check(app.modal === 'swap' && app.ovBtns.length === 4, `出 7 應跳出選人視窗（modal=${app.modal}, 按鈕 ${app.ovBtns.length}）`);
check(app.ovBtns[0].text.includes('朋友') && app.ovBtns[0].text.includes('1張'), '按鈕應顯示名字與張數：' + app.ovBtns[0].text);
app.ovBtns[0].cmd();
check(await until(() => sg().hands[0].length === 1 && sg().hands[1].length === 2), '選朋友後應和他交換手牌');
check(await until(() => app.game.hands[0].length === 1 && app.game.hands[0][0].value === '3'), '畫面上是換來的手牌');

// ---- 搶出：輪到朋友時，點一下就出 ----
await sleep(900);
await scene([C('red', '5'), C('green', '1'), C('green', '2')], 1, [C('yellow', '3'), C('yellow', '4')]);
const g = app.game, j = g.hands[0].findIndex((c) => c.color === 'red' && c.value === '5');
check(g.currentPlayer !== 0 && g.canJumpIn(0, g.hands[0][j]), '客戶端應判斷出可以搶');
let p = app.handPos[j];
tap(p[0] + 20, p[1] + 40);
check(await until(() => sg().lastAction && sg().lastAction.jump && sg().lastAction.player === 0), '點一下可搶的牌就搶出');
check(sg().currentPlayer === 1 && sg().hands[0].length === 2, '搶出後由你的下家接著 cur=' + sg().currentPlayer + ' n=' + sg().hands[0].length + ' msg=' + sg().message);

// ---- 大手牌 ----
await sleep(900);
app.openSettings(); await sleep(250);
app.ovBtns.find((b) => b.text === '畫面').cmd(); await sleep(60);
const big = app.ovBtns.find((b) => b.id === 'hand-big');
check(big && app.ovBtns.find((b) => b.id === 'hand-normal').style === 'solid', '設定「畫面」分頁有手牌大小（預設正常）');
big.cmd(); await sleep(60);
check(app.ovBtns.find((b) => b.id === 'hand-big').style === 'solid' && store.uno_bighand === '1', '切成大並記住');
app.modal = null; await sleep(100);
check(app.handLayout && app.handLayout[3] === Math.round(CW * 1.3), `手牌應放大（寬 ${app.handLayout && app.handLayout[3]}）`);
check(app.handLayout[4] + app.handLayout[5] <= 720, '放大後手牌不超出畫面');
await scene([C('red', '5'), C('green', '1'), C('green', '2')], 1, [C('yellow', '3'), C('yellow', '4')]);
const j2 = app.game.hands[0].findIndex((c) => c.color === 'red' && c.value === '5'); p = app.handPos[j2];
const before = sg().hands[0].length; tap(p[0] + app.handLayout[3] - 8 - (app.handLayout[1] < app.handLayout[3] ? app.handLayout[3] - app.handLayout[1] : 0), p[1] + app.handLayout[5] - 10);
check(await until(() => sg().hands[0].length === before - 1), '大手牌的點擊範圍跟著放大（點到牌的下緣也能出）');

await sleep(500);
check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`rules-ui test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
