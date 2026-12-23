// 其他特效：迴轉（箭頭 + 桌邊方向流動）、變色牌（顏色暈開）、UNO 時刻（心跳 + 蓋章）、按鈕按下回饋
import { Card } from '../js/game/Card.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; } });
await import('../js/main.js');
const { sfx } = await import('../js/audio/sfx.js');
const { COLOR_HEX } = await import('../js/config/constants.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 3000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(8); return fn(); };
const played = []; const realPlay = sfx.play.bind(sfx); sfx.play = (n) => { played.push(n); return realPlay(n); };
const kinds = () => (app.fx || []).map((e) => e.kind);

// ---- 按鈕按下回饋（主選單的「開始遊戲」）----
await sleep(400);
app.modal = null; app.showMainMenu(); await sleep(400);
const startBtn = app.btns.find((b) => b.text === '開始遊戲');
handlers.pointerdown({ preventDefault() {}, isPrimary: true, clientX: startBtn.cx, clientY: startBtn.cy });
check((app.tapFx || []).some((e) => e.kind === 'tap'), '點擊處應有漣漪');
check((app.tapFx || []).every((e) => e.kind === 'tap'), '只有圓形漣漪，不應有按鈕形狀的特效：' + JSON.stringify((app.tapFx || []).map((e) => e.kind)));
check(app.pressed && app.pressed.geo && app.pressed.geo.cx === startBtn.cx, '按下狀態記錄的是位置大小（畫面重建後仍有效）');
check(app.screen === 'mode', '按下後仍照常切換畫面');
const sameSpot = { cx: startBtn.cx, cy: startBtn.cy, w: startBtn.w, h: startBtn.h };
check(app.isPressed({ ...sameSpot }), '畫面換掉按鈕物件後，同位置的按鈕仍顯示按下回饋');
check(!app.isPressed({ ...sameSpot, cx: sameSpot.cx + 50 }), '不同位置的按鈕不受影響');
// ---- 切換畫面：淡入 ----
await sleep(60);
const fa = app.fadeAlpha(performance.now());
check(fa > 0.05 && fa < 0.95, `切換畫面後應從暗處淡入（目前透明度 ${fa.toFixed(2)}）`);
await sleep(700);
check(app.fadeAlpha(performance.now()) === 0, '淡入結束後完全透明');
await sleep(150);
check((app.tapFx || []).length === 0, '回饋結束後應清掉');

// ---- 進入對局 ----
app.startNewGame('normal'); await sleep(80);
check(app.fadeAlpha(performance.now()) > 0.05, '開新的一局時也會淡入');
await sleep(670);
const g = app.game;
const setup = ({ human, top, seat = 0, hands = {} }) => {
  app.clearGameTimers();
  g.discardPile.push(top); g.currentColor = top.color; g.pendingDraw = 0; g.mustDraw = false; g.gameOver = false; g.currentPlayer = seat; app.busy = seat !== 0; app.modal = null;
  g.hands[0] = human; g.hands[1] = hands[1] || [new Card('blue', '3'), new Card('blue', '8'), new Card('blue', '9'), new Card('blue', '1')];
  g.hands[2] = hands[2] || [new Card('blue', '4'), new Card('green', '2'), new Card('green', '7')]; g.hands[3] = hands[3] || [new Card('green', '5'), new Card('green', '1'), new Card('green', '3')];
  g.unoPending = null; app.fx = []; app.popups = []; played.length = 0;
};
const filler = () => [new Card('blue', '3'), new Card('green', '4'), new Card('yellow', '6')];

// ---- 迴轉 ----
g.direction = 1;
setup({ human: [new Card('red', 'Reverse'), ...filler()], top: new Card('red', '5') });
app.humanPlay(0, null);
check(await until(() => kinds().includes('rev'), 1500), '迴轉：應有繞桌箭頭');
const rev = (app.fx || []).find((e) => e.kind === 'rev');
check(rev && rev.dir === (g.direction === 1 ? 1 : -1) && g.direction === -1, `箭頭方向應等於新的出牌方向（direction=${g.direction}, dir=${rev && rev.dir}）`);
check(played.includes('rev') && app.popups.some((p) => p.text === '迴轉！'), '迴轉：音效與文字提示');
const a0 = app.flowA; await sleep(300);
check(g.direction === -1 && app.flowA < a0, '桌邊方向流動應跟著反向（逆時針）');
app.clearGameTimers(); await sleep(1100);

// ---- 變色牌 / +4：顏色暈開 ----
setup({ human: [new Card('black', 'Wild'), ...filler()], top: new Card('red', '5') });
app.humanPlay(0, 'blue');
check(await until(() => kinds().includes('bloom'), 1500), '變色牌：應有顏色暈開');
check((app.fx || []).find((e) => e.kind === 'bloom').col === COLOR_HEX.blue && played.includes('wild'), '暈開的是被指定的顏色，並有音效');
app.clearGameTimers(); await sleep(1100);
setup({ human: [new Card('black', 'Wild+4'), ...filler()], top: new Card('red', '5') });
app.humanPlay(0, 'green');
check(await until(() => kinds().includes('bloom'), 1500) && (app.fx || []).find((e) => e.kind === 'bloom').col === COLOR_HEX.green, '+4 指定顏色時也會暈開');
app.clearGameTimers(); await sleep(1300);

// ---- UNO 時刻：剩 2 張 → 心跳；剩 1 張且有喊 → 蓋章 ----
setup({ human: filler(), top: new Card('red', '5'), seat: 1, hands: { 1: [new Card('red', '3'), new Card('red', '8'), new Card('blue', '9')] } });
app.aiStep();
check(await until(() => played.includes('heart'), 1500), 'AI 剩 2 張：心跳音效');
check(!kinds().includes('uno'), '剩 2 張還不是 UNO');
app.clearGameTimers(); await sleep(400);
g.difficulty = 'hard';                                  // 困難模式的 AI 一定會喊 UNO
setup({ human: filler(), top: new Card('red', '5'), seat: 2, hands: { 2: [new Card('red', '4'), new Card('blue', '2')] } });
app.aiStep();
check(await until(() => kinds().includes('uno'), 1500), 'AI 剩 1 張並喊 UNO：蓋章');
check((app.fx || []).find((e) => e.kind === 'uno').seat === 2 && played.includes('uno'), '印章出現在該玩家身上並有音效');
let sawTension = false; for (let i = 0; i < 20; i++) { await sleep(10); if (g.hands.some((h) => h.length === 1)) sawTension = true; }
check(sawTension, '有人剩 1 張：緊張氣氛的條件成立（畫面不應出錯）');
app.clearGameTimers(); g.difficulty = 'normal'; await sleep(1200);

// ---- 你自己喊 UNO ----
setup({ human: [new Card('red', '7'), new Card('blue', '3')], top: new Card('red', '5') });
app.humanPlay(0, null);
await until(() => g.unoPending === 0, 1500);
check(g.unoPending === 0, '你剩 1 張後進入喊 UNO 階段');
app.onCallUno();
check(kinds().includes('uno') && (app.fx || []).find((e) => e.kind === 'uno').seat === 0, '你喊 UNO：蓋章');
await sleep(1300);

check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`fx-extra test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
