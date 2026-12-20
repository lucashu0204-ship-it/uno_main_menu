// +2 / +4 特效：牌從棄牌堆飛向受罰者、撞擊時震動、+4 有畫面變暗與墨色暈染、疊加時顯示「累計」，且不產生例外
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
const click = async (x, y) => { await sleep(320); handlers.pointerdown({ preventDefault() {}, isPrimary: true, clientX: x, clientY: y }); };
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };

await click(680, 532); await click(408, 452); await click(350, 365); await click(930, 320);   // 進入茶室 → 開始 → 單機 → 困難
await sleep(800);
const g = app.game;
check(app.screen === 'game' && g.difficulty === 'hard', '應進入困難對局');

const setup = (hand, top, pending = 0) => {
  g.discardPile.push(top); g.currentColor = top.color === 'black' ? 'red' : top.color;
  g.hands[0] = hand; g.pendingDraw = pending; g.mustDraw = pending > 0; g.currentPlayer = 0; g.gameOver = false; app.busy = false; app.modal = null;
  app.fx = []; app.popups = []; app.shake = null; app.seatShake = {};
  app.clearGameTimers();
};
const filler = () => [new Card('blue', '3'), new Card('green', '4'), new Card('yellow', '6')];
const kinds = () => (app.fx || []).map((e) => e.kind);

// ---- +2 ----
setup([new Card('red', '+2'), ...filler()], new Card('red', '5'));
app.humanPlay(0, null);
await sleep(450);
check(kinds().filter((k) => k === 'fly').length === 2, '+2 應有 2 張飛牌：' + kinds());
check(app.popups.some((p) => p.text === '+2' && p.pos), '+2 彈出文字應出現在受罰者旁邊');
let sawShake = false, sawRing = false;
for (let i = 0; i < 60; i++) { await sleep(25); if (app.shake) sawShake = true; if (kinds().includes('ring')) sawRing = true; }
check(sawShake, '+2 撞擊時應有畫面震動');
check(sawRing, '+2 撞擊時應有衝擊環');

// ---- +4 ----
app.clearGameTimers();
setup([new Card('black', 'Wild+4'), ...filler()], new Card('red', '5'));
app.humanPlay(0, 'blue');
await sleep(450);
check(kinds().filter((k) => k === 'fly').length === 4, '+4 應有 4 張飛牌：' + kinds());
check(kinds().includes('dim'), '+4 應有畫面變暗');
let sawInk = false;
for (let i = 0; i < 80; i++) { await sleep(25); if (kinds().includes('ink')) sawInk = true; }
check(sawInk, '+4 撞擊時應有墨色暈染');

// ---- 疊加：顯示累計 ----
app.clearGameTimers();
setup([new Card('red', '+2'), ...filler()], new Card('red', '+2'), 2);
app.humanPlay(0, null);
await sleep(450);
check(app.popups.some((p) => p.text === '+2' && p.sub === '累計 +4'), '疊加 +2 應顯示「累計 +4」：' + JSON.stringify(app.popups.map((p) => [p.text, p.sub])));

await sleep(1500);
check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`penalty fx test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
