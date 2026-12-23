// +2 / +4 演出：
//   打出時只顯示「+N（累計 +M）」，不能有牌撞進手牌（因為對方還可能疊加）
//   真正抽牌（吃下罰抽）時，才由抽牌動畫的牌背撞進手牌：落地有撞擊、震動；4 張以上另有畫面變暗與墨色暈染
import { Card } from '../js/game/Card.js';
import { UNOGame } from '../js/game/UNOGame.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };

// ---- 引擎：只有「吃下 +2 / +4」的抽牌才標成 pen ----
{
  const g = new UNOGame(4, 'normal', { humans: [0] }); g.start();
  g.pendingDraw = 4; g.mustDraw = true; g.currentPlayer = 0; g.drawFromPile(0, 4);
  check(g.lastAction.kind === 'draw' && g.lastAction.pen === true, '吃下罰抽的 lastAction.pen 應為 true');
  g.pendingDraw = 0; g.mustDraw = false; g.drawFromPile(0, 1);
  check(g.lastAction.pen === false, '一般抽牌不是 pen');
  g.drawFromPile(0, 2);
  check(g.lastAction.pen === false, '忘喊 UNO 的罰抽 2 張不是 pen（沒有 +2 在場）');
}

const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; } });
await import('../js/main.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 3000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(8); return fn(); };

app.startNewGame('normal'); await sleep(750);
const g = app.game;
const kinds = () => (app.fx || []).map((e) => e.kind);
const IMPACT = ['land', 'ring', 'ink', 'dim'];
const setup = ({ human, top, pending = 0, seat = 0, others, seat3 }) => {
  app.clearGameTimers();
  g.discardPile.push(top); g.currentColor = top.color === 'black' ? 'red' : top.color;
  g.pendingDraw = pending; g.mustDraw = pending > 0; g.gameOver = false; g.direction = 1; g.currentPlayer = seat; app.busy = seat !== 0; app.modal = null;
  g.hands[0] = human; g.hands[1] = others?.[0] || [new Card('blue', '3')]; g.hands[2] = [new Card('blue', '4')]; g.hands[3] = seat3 || [new Card('green', '5')];
  app.fx = []; app.popups = []; app.shake = null; app.seatShake = {};
};
const watch = async (ms, probe) => { const t0 = Date.now(); let hit = false; while (Date.now() - t0 < ms) { if (probe()) hit = true; await sleep(8); } return hit; };
const filler = () => [new Card('blue', '3'), new Card('green', '4'), new Card('yellow', '6')];

// ---- A. 你打出 +2：只有提示，不能有牌撞進電腦的手牌；電腦吃下後才有撞擊 ----
setup({ human: [new Card('red', '+2'), ...filler()], top: new Card('red', '5') });
app.humanPlay(0, null);
await until(() => app.popups.some((p) => p.text === '+2'), 1500);
check(app.popups.some((p) => p.text === '+2' && p.pos && !p.sub), '+2：應在受罰者旁邊顯示「+2」');
const early = await watch(450, () => kinds().some((k) => IMPACT.includes(k)) || !!app.shake);
check(!early, '打出 +2 時還在疊加階段，不應有牌撞進手牌 / 震動：' + kinds());
check(await until(() => g.lastAction && g.lastAction.kind === 'draw' && g.lastAction.pen, 3000), '電腦吃下罰抽後 lastAction 應是 pen 抽牌');
check(await until(() => kinds().filter((k) => k === 'land').length === 2, 1000), '電腦吃下 +2：應有 2 張牌落地的撞擊點');
let sawShake = false, sawRing = false;
await watch(700, () => { if (app.shake) sawShake = true; if (kinds().includes('ring')) sawRing = true; return false; });
check(sawShake && sawRing, `落地時才震動並出現衝擊環（shake=${sawShake} ring=${sawRing}）`);
check(!kinds().includes('dim'), '+2 不應有畫面變暗');

// ---- B. 你打出 +4：同樣先只有提示；電腦吃下 4 張時才變暗 + 墨暈 ----
await sleep(1200);
setup({ human: [new Card('black', 'Wild+4'), ...filler()], top: new Card('red', '5') });
app.humanPlay(0, 'blue');
await until(() => app.popups.some((p) => p.text === '+4'), 1500);
const early4 = await watch(450, () => kinds().some((k) => IMPACT.includes(k)) || !!app.shake);
check(!early4, '打出 +4 時不應提前變暗 / 撞擊：' + kinds());
check(await until(() => kinds().filter((k) => k === 'land').length === 4, 3500), '電腦吃下 +4：應有 4 張牌落地的撞擊點');
let sawDim = kinds().includes('dim'), sawInk = false;
await watch(900, () => { if (kinds().includes('dim')) sawDim = true; if (kinds().includes('ink')) sawInk = true; return false; });
check(sawDim && sawInk, `吃下 +4 時才變暗並有墨色暈染（dim=${sawDim} ink=${sawInk}）`);

// ---- C. 疊加：顯示累計，但仍然不撞擊 ----
await sleep(1500);
setup({ human: [new Card('red', '+2'), ...filler()], top: new Card('red', '+2'), pending: 2 });
app.humanPlay(0, null);
await until(() => app.popups.some((p) => p.sub === '累計 +4'), 1500);
check(app.popups.some((p) => p.text === '+2' && p.sub === '累計 +4'), '疊加 +2 應顯示「累計 +4」：' + JSON.stringify(app.popups.map((p) => [p.text, p.sub])));
check(g.pendingDraw === 4, '疊加後累計 4 張');
const earlyC = await watch(450, () => kinds().some((k) => IMPACT.includes(k)) || !!app.shake);
check(!earlyC, '疊加中不應有撞擊：' + kinds());

// ---- D. 電腦（座位 3）打出 +2 打你：只有提示；你按抽牌才撞進你的手牌（落在你的手牌位置） ----
await sleep(1800);
setup({ human: filler(), top: new Card('red', '5'), seat: 3, seat3: [new Card('red', '+2'), new Card('blue', '3')] });   // 座位 3 的下家就是你
app.aiStep();
await until(() => g.pendingDraw === 2 && g.currentPlayer === 0, 2000);
await sleep(450);
check(app.popups.some((p) => p.text === '+2' && p.pos && p.pos[0] === 680), '電腦打出 +2：提示出現在你的位置');
check(!kinds().some((k) => IMPACT.includes(k)), '你還沒抽牌，不應有牌撞進手牌：' + kinds());
check(app.canAct(), '輪到你處理罰抽');
app.onPlayerDraw();
check(await until(() => kinds().filter((k) => k === 'land').length === 2, 800), '你按抽牌後，牌才撞進你的手牌（2 個撞擊點）');
check((app.fx || []).filter((e) => e.kind === 'land').every((e) => e.victim === 0 && e.to[1] > 560), '撞擊落在你的手牌位置');
let shaken = false; await watch(700, () => { if (app.shake || (app.seatShake && app.seatShake[0])) shaken = true; return false; });
check(shaken, '你吃下罰抽時手牌區應震動');

await sleep(1500);
check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`penalty fx test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
