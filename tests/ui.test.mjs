// UI 煙霧測試：用假的 DOM/Canvas 跑完 主選單→難度→對戰→設定→語錄，確認沒有 ReferenceError 等錯誤
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) }, innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: f => { frame = f; } });
await import('../js/main.js');
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const click = async (x, y) => { await sleep(320); handlers.pointerdown({ preventDefault() {}, isPrimary: true, clientX: x, clientY: y }); };
await click(680, 532);            // 進入茶室
await click(1127, 264);            // 開始遊戲
await click(350, 365);            // 單機遊戲
await click(930, 320);            // 困難模式
await sleep(1800);
await click(112, 454); await click(100, 240);   // 語錄
await click(1198, 31); await click(515, 468); await click(680, 565); // 設定→換主題→確定
for (let i = 0; i < 4; i++) { await click(500 + i * 90, 560); await click(500 + i * 90, 560); }
await click(112, 644);            // 抽牌
await click(1248, 632);           // UNO!
await sleep(6000);
console.log(errors.length ? errors.map(e => e.stack).join('\n') : 'UI smoke OK');
process.exit(errors.length ? 1 : 0);
