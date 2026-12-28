// 新手教學：模式選擇 → 4 頁說明 → 教學局（固定手牌 + 教練提示）→ 結算 → 完成；以及隨時離開
import { Card } from '../js/game/Card.js';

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
const click = async (x, y) => { await sleep(320); handlers.pointerdown({ preventDefault() {}, isPrimary: true, clientX: x, clientY: y }); await sleep(30); };
const until = async (fn, ms = 4000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(15); return fn(); };
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };

await click(680, 532); await click(1127, 264);               // 進入茶室 → 開始遊戲
await click(1010, 365);                                      // 新手教學
check(app.screen === 'tutorial' && app.tutPage === 0, '應進入教學說明第 1 頁');
await click(950, 650); check(app.tutPage === 1, '下一頁 → 第 2 頁');
await click(950, 650); await click(950, 650);
check(app.tutPage === 3 && app.btns[2].text === '進入教學局', '第 4 頁的按鈕應為「進入教學局」');
await click(430, 650); check(app.tutPage === 2, '上一頁 → 第 3 頁');
await click(950, 650);
await click(950, 650);                                       // 進入教學局
check(app.screen === 'game' && app.game.difficulty === 'tutorial', '應進入教學局');
const g = app.game, keys = g.hands[0].map((c) => c.color[0] + c.value).join(' ');
check(keys === 'r8 b5 rSkip r+2 yReverse bWild g3', '教學局手牌固定：' + keys);
check(g.topCard().color === 'red' && g.topCard().value === '5' && g.hands.slice(1).every((h) => h.length === 4), '棄牌堆紅 5、電腦各 4 張');
check(app.coachInfo().title === '輪到你了！', '第一手的教練提示：' + app.coachInfo().title);
check(app.btns.find((b) => b.id === 'menu').text === '離開教學', '右上角應為「離開教學」');

await until(() => !app.busy && g.currentPlayer === 0);
app.humanPlay(0, null);                                      // 出紅 8
check(await until(() => g.currentPlayer === 0 && !app.busy, 25000), '電腦出完後應再輪到我');
const seen = new Set();
const t0 = Date.now(); while (Date.now() - t0 < 600) { seen.add(app.coachInfo().title); await sleep(50); }
check(seen.size >= 1 && [...seen].every((t) => t && t.length > 1), '教練提示不應為空：' + [...seen]);
// 加速收尾：只留一張可出的牌 → 出完 → 結算
g.pendingDraw = 0; g.mustDraw = false;                       // 避免剛好被電腦罰抽而打不出去
g.hands[0] = [new Card(g.currentColor, '9')];
check(app.coachInfo().title !== undefined, '手牌剩 1 張時教練提示仍可運作');
app.humanPlay(0, null);
check(await until(() => app.modal === 'result', 8000), '應顯示教學結算');
check(app.ovBtns.map((b) => b.text).join() === '再練一局,完成教學', '教學結算按鈕：' + app.ovBtns.map((b) => b.text));
app.skipFinale(); await sleep(300); await click(815, 664);                                       // 完成教學
check(app.screen === 'mode' && !app.modal, '完成教學後回到模式選擇');

// 隨時離開：說明頁
await click(1010, 365); check(app.screen === 'tutorial', '再次進入教學');
await click(1262, 31); check(app.screen === 'mode', '說明頁「離開教學」回到模式選擇');
// 隨時離開：教學局中
await click(1010, 365); for (let i = 0; i < 4; i++) await click(950, 650);
check(app.screen === 'game', '再次進入教學局');
await click(1262, 92); check(app.modal === 'confirmQuit', '教學局中按「離開教學」應先確認');
await click(805, 452); check(app.screen === 'mode', '確定後回到模式選擇（不是主選單）');
check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`tutorial test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
