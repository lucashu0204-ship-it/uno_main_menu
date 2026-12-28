// 無伺服器多人整合測試：真正的客戶端 UI（房主）+ P2PClient（朋友）+ 假的 PeerJS + 真正的 Room
// 流程：主選單 → 多人連線 → 建房 → 朋友以代碼加入 → 開始 → 語錄 → 打完整局 → 結算 → 房主離開（朋友收到斷線）
import { EMOTES } from '../js/config/constants.js';

// ---- 假的 PeerJS（同一個行程內互連）----
const peers = new Map();
class Emitter {
  constructor() { this.h = {}; }
  on(ev, fn) { (this.h[ev] ||= []).push(fn); }
  emit(ev, ...a) { (this.h[ev] || []).forEach((f) => f(...a)); }
}
class FakeConn extends Emitter {
  send(d) { setTimeout(() => this.remote.emit('data', d), 0); }
  close() { if (this.dead) return; this.dead = this.remote.dead = true; setTimeout(() => { this.emit('close'); this.remote.emit('close'); }, 0); }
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
    setTimeout(() => { target.emit('connection', b); a.emit('open'); b.emit('open'); }, 0);
    return a;
  }
  destroy() { peers.delete(this.id); this.conns.forEach((c) => c.close()); }
  reconnect() {}
}

const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
Object.assign(globalThis, {
  window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {},
  requestAnimationFrame: (f) => { frame = f; }, location: { protocol: 'https:', host: 'test', href: 'https://test/' }, Peer: FakePeer, __UNO_ROOM_OPTS: { botDelay: 5 }, __askText: async () => '測試員',
});
// 假的剪貼簿 / 分享 / 後備視窗，用來檢查複製與分享的行為
const calls = { copied: null, shared: null, shareCount: 0, sheet: null };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate() {},
  clipboard: { writeText: async (t) => { calls.copied = t; } }, share: async (d) => { calls.shared = d; calls.shareCount++; } } });
globalThis.__showCode = (c) => { calls.sheet = c; };
const { P2PClient } = await import('../js/net/p2p.js');
const { NetGame } = await import('../js/net/NetGame.js');
await import('../js/main.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const click = async (x, y) => { await sleep(320); handlers.pointerdown({ preventDefault() {}, isPrimary: true, clientX: x, clientY: y }); };
const until = async (fn, ms = 3000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(10); return fn(); };
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };

await click(680, 532); await click(1127, 264);            // 進入茶室 → 開始遊戲
await click(680, 365);                                    // 多人連線
check(app.modal === 'online', '應開啟多人連線選單');
await click(460, 335);                                    // 建立房間（房主）
check(await until(() => app.modal === 'lobby'), '房主應進入大廳');
check(/^[A-Z]{4}$/.test(app.roomCode) && peers.has('uno-washi-' + app.roomCode), '房間代碼應等於 peer id');

// 朋友：先試不存在的代碼，再用正確代碼加入，之後自動出牌
let bad = null; try { await new P2PClient(() => {}, () => {}, { host: false, code: 'ZZZZ' }).connect(); } catch (e) { bad = e.message; }
check(bad === '找不到房間', '不存在的房間應回報找不到：' + bad);
const gmsgs = []; let guestClosed = false; const gg = new NetGame();
let guestState = null;
const guestAct = () => {                                                  // 朋友自動出牌（依最新狀態）
  const m = guestState; if (!m || m.gameOver || m.currentPlayer !== m.seat) return;
  gg.apply(m); const i = gg.hands[0].findIndex((c) => gg.canPlay(c));
  guest.send(i >= 0 ? { t: 'play', idx: gg.serverHand.findIndex((c) => c.color === gg.hands[0][i].color && c.value === gg.hands[0][i].value), color: 'blue' } : { t: 'draw' });
};
const guest = new P2PClient((m) => {
  gmsgs.push(m);
  if (m.t === 'state') { guestState = m; setTimeout(guestAct, 5); }
  if (m.t === 'error') setTimeout(guestAct, 30);                          // 被拒絕（狀態過期）→ 用最新狀態重試
}, () => { guestClosed = true; }, { host: false, code: app.roomCode });
await guest.connect(); guest.send({ t: 'join', code: app.roomCode, name: '朋友' });
check(await until(() => app.lobby && app.lobby.filter(Boolean).length === 2), '大廳應顯示 2 位玩家');
check(gmsgs.some((m) => m.t === 'joined' && m.seat === 1), '朋友應取得 1 號座位');

// 複製代碼：按下當下不執行，放開才執行（iOS 等瀏覽器只承認放開才算有效的使用者操作）
await click(580, 230);
check(calls.copied === null, '按下當下不應執行複製（要等放開）');
handlers.pointerup({}); await sleep(30);
check(calls.copied === app.roomCode, '放開後應複製房間代碼：' + calls.copied);
check(app.toast && /已複製代碼/.test(app.toast.text), '成功時應顯示「已複製代碼」');
// 分享：內容要含代碼，而且不能帶 url 欄位
await click(780, 230); handlers.pointerup({}); await sleep(30);
check(calls.shared && calls.shared.text.includes(app.roomCode), '分享內容應含房間代碼：' + JSON.stringify(calls.shared));
check(calls.shared && calls.shared.url === undefined, '分享時不應帶 url 欄位');
handlers.click({}); handlers.pointerup({}); await sleep(30);
check(calls.shareCount === 1, '同一次按下只應分享一次');
// 複製被擋時：不能假裝成功，要開後備視窗
navigator.clipboard.writeText = async () => { throw new Error('blocked'); };
await click(580, 230); handlers.pointerup({}); await sleep(30);
check(calls.sheet === app.roomCode && /無法自動複製/.test(app.toast.text), '複製失敗應誠實提示並開後備視窗：' + (app.toast && app.toast.text));
navigator.clipboard.writeText = async (t) => { calls.copied = t; };
// 房主設定與踢人（透過大廳按鈕）
await click(425, 536);                                    // 回合時限：30 → 60 秒
check(await until(() => app.settings && app.settings.turnLimit === 60000), '房主按「回合時限」應切到 60 秒');
check(await until(() => gmsgs.some((m) => m.t === 'lobby' && m.settings && m.settings.turnLimit === 60000)), '朋友應收到新設定');
await click(680, 536);                                    // 電腦補位：開 → 關
check(await until(() => app.settings && app.settings.fillBots === false), '房主按「電腦補位」應切成關');
await click(680, 536);                                    // 再切回開
check(await until(() => app.settings && app.settings.fillBots === true), '再按一次應切回開');
await click(425, 536); await click(425, 536); await click(425, 536);   // 60 → 不限 → 15 → 30，回到預設
// 進階選項（房規）面板
await click(1230, 62); await sleep(100);
check(app.rulesOpen === true && app.ovBtns.some((b) => /^連 ban：關/.test(b.text)), '房主可開啟「進階選項」面板');
await click(405, 156); await sleep(150);
check(app.settings.rules.skipStack === true && app.ovBtns.some((b) => /^連 ban：開/.test(b.text)), '點一下開啟「連 ban」');
await click(405, 156); await sleep(150);
check(app.settings.rules.skipStack === false, '再點一下關閉');
await click(680, 600); await sleep(100);
check(app.rulesOpen === false && app.ovBtns.some((b) => b.text === '開始遊戲'), '按「完成」回到大廳');
check(await until(() => app.settings.turnLimit === 30000), '循環後回到 30 秒');
const kickedMsgs = []; let g2Closed = false;
const guest2 = new P2PClient((m) => kickedMsgs.push(m), () => { g2Closed = true; }, { host: false, code: app.roomCode });
await guest2.connect(); guest2.send({ t: 'join', code: app.roomCode, name: '路人' });
check(await until(() => app.lobby && app.lobby.filter(Boolean).length === 3), '第三位玩家加入');
await click(895, 302);                                    // 踢出座位 3（座位卡右上角）
check(await until(() => kickedMsgs.some((m) => m.t === 'kicked')), '被踢的人應收到 kicked');
check(await until(() => app.lobby && app.lobby.filter(Boolean).length === 2), '踢出後大廳剩 2 人');
guest2.close();
// 回歸測試：從別的 App 切回來時會連續觸發重排版面，不能因此鎖住輸入、害「開始遊戲」按了沒反應
app.inputLockUntil = 0; app.recalcLayout(); app.recalcLayout(); app.recalcLayout();
check(performance.now() >= app.inputLockUntil, '重排版面不應鎖住輸入');
const kinds = new Set(); const origAnim = app.triggerActionAnim.bind(app);       // 監看動畫是否被觸發
app.triggerActionAnim = (act, ...r) => { if (act) kinds.add(act.kind); return origAnim(act, ...r); };
app.recalcLayout();
handlers.pointerdown({ preventDefault() {}, isPrimary: true, clientX: 530, clientY: 668 });   // 緊接在重排之後立刻按「開始遊戲」
check(await until(() => app.screen === 'game' && app.game), '房主應進入牌桌');
check(await until(() => gmsgs.some((m) => m.t === 'state')), '朋友應收到狀態');
check(app.game.hands.every((h) => h.length === 7), '四家各 7 張');
check(!gmsgs.filter((m) => m.t === 'state').some((m) => 'hands' in m), '朋友的視角不應含他人手牌');
// 理牌後出牌：送出的索引必須對應伺服器端的同一張牌
app.onSortHand();
const origSend = app.net.send.bind(app.net); let sentPlays = 0, mismatches = 0;
let drewSincePlay = false, afterDrawPlays = 0, serverWrong = 0;
const room0 = () => [...app.net.hub.rooms.values()][0];
app.net.send = (m) => {
  if (m.t === 'draw') drewSincePlay = true;
  if (m.t === 'play') {
    sentPlays++; if (drewSincePlay) { afterDrawPlays++; drewSincePlay = false; }
    const c = app.__expect, sc = app.game.serverHand[m.idx]; if (!sc || sc.color !== c.color || sc.value !== c.value) mismatches++;
    const prev = room0().game.lastAction;
    origSend(m);                                                   // 房主走本機通道：伺服器同步處理
    const top = room0().game.topCard();                            // 檢查伺服器棄牌堆頂真的是畫面上點的那張
    if (room0().game.lastAction !== prev && !(top.color === c.color && top.value === c.value)) serverWrong++;
    return;
  }
  origSend(m);
};
app.sendEmote(0, EMOTES[0]);
check(await until(() => app.emotes.length > 0), '語錄應顯示');
check(await until(() => gmsgs.some((m) => m.t === 'emote')), '朋友應收到語錄');

let sawDeadline = false, forcedDraws = 3; const t0 = Date.now();
while (Date.now() - t0 < 60000 && app.modal !== 'result') {
  const g = app.game;
  if (g.currentPlayer === 0 && !g.gameOver && !app.modal) {
    if (app.turnDeadline > 0) sawDeadline = true;
    const i = g.hands[0].findIndex((c) => g.canPlay(c));
    if (forcedDraws > 0 && !g.mustDraw) { forcedDraws--; app.onPlayerDraw(); await sleep(60); continue; }
    if (i >= 0) { app.__expect = g.hands[0][i]; app.humanPlay(i, 'red'); } else app.onPlayerDraw();
    if (Math.random() < 0.3 && g.unoPending !== null) app.onCallUno();
  }
  await sleep(15);
}
check(app.modal === 'result', '應顯示結算');
check(await until(() => gmsgs.filter((m) => m.t === 'state').at(-1)?.gameOver), '朋友也應收到結束狀態');
check(kinds.has('play') && kinds.has('draw'), '出牌與抽牌動畫都應被觸發：' + [...kinds]);
check(afterDrawPlays > 0 && serverWrong === 0, `理牌→抽牌→出牌：伺服器應出對的牌（抽牌後出牌 ${afterDrawPlays} 次，伺服器出錯 ${serverWrong} 次）`);
check(sentPlays > 0 && mismatches === 0, `理牌後送出的出牌索引應對應同一張牌（出牌 ${sentPlays} 次，錯位 ${mismatches} 次）`);
check(sawDeadline, '輪到自己時應顯示倒數');
check(gmsgs.some((m) => m.t === 'state' && m.turnMs > 0), '朋友的狀態應含回合倒數');
check(app.ovBtns.map((b) => b.text).join() === '排行榜,回到房間,回主畫面', '結算應有「回到房間」與「回主畫面」：' + app.ovBtns.map((b) => b.text));
// 回到房間 → 再開一局
app.skipFinale(); await sleep(300); await click(545, 664);
check(await until(() => app.modal === 'lobby' && app.screen === 'mode'), '房主應回到大廳');
guest.send({ t: 'back' });
check(await until(() => app.lobby && app.lobby.filter(Boolean).length === 2), '大廳只剩兩位真人（電腦已離座）');
const before = gmsgs.length;
await click(530, 668);
check(await until(() => app.screen === 'game' && app.game && !app.game.gameOver && app.game.hands[0].length >= 7 && app.modal === null), '第二局應重新進入牌桌');
check(await until(() => gmsgs.slice(before).some((m) => m.t === 'state' && !m.gameOver && m.counts.every((n) => n === 7))), '朋友也應收到第二局');
app.showMainMenu();                                       // 回主畫面
check(app.screen === 'menu' && !app.online, '房主應回到主選單');
check(await until(() => guestClosed), '房主離開後朋友應收到斷線');
check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`P2P online test ${fails ? 'FAILED' : 'OK'}（朋友收到 ${gmsgs.length} 則訊息）`);
process.exit(fails ? 1 : 0);
