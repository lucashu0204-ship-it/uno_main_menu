// 成就與解鎖（4.4）：判定規則、舊戰績補發、匯出匯入、介面分頁、裝備外觀、實際對局解鎖
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
store.uno_stats_v1 = JSON.stringify({ rounds: { easy: { g: 4, w: 2 }, normal: { g: 8, w: 3 }, hard: { g: 1, w: 0 } }, matches: {}, streak: 0, best: 3 });   // 舊版本留下的戰績
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const canvas = { getContext: () => deep(), addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
let frame = null; const errors = [];
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; } });
const { Card } = await import('../js/game/Card.js');
await import('../js/main.js');
const P = await import('../js/config/progress.js');
const { ACHIEVEMENTS, BACKS, TITLES, BONUS_EMOTES } = await import('../js/config/achievements.js');
const { BACK_STYLE } = await import('../js/render/cards.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 4000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(10); return fn(); };
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const C = (c, v) => new Card(c, v);
const has = (id) => !!P.PROGRESS.done[id];
const info = (o) => ({ won: true, diff: 'normal', std: true, used7: false, hit4: 0, drew: 3, maxHand: 7, finisher: '5', taunted: false, points: 0, ...o });

// ---- 資料完整性 ----
const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
check(ids.size === ACHIEVEMENTS.length && ACHIEVEMENTS.length === 45, `45 個不重複的成就（${ACHIEVEMENTS.length}）`);
check([...BACKS, ...TITLES, ...BONUS_EMOTES].every((r) => !r.need || ids.has(r.need)), '每個獎勵的條件都是存在的成就');

// ---- 舊戰績補發 ----
check(['first_win', 'all_diff', 'r10', 'streak3'].every(has), '舊戰績可推算的成就應直接補發');
check(!has('all_win') && !has('hard1') && app.banners.length === 0, '沒達成的不發，補發不跳橫幅');

// ---- 判定規則 ----
P.noteRound(info({ diff: 'hard', std: false, hit4: 3, drew: 0 }));
check(!has('hard1') && !has('hit4') && !has('clean'), '開了房規：挑戰類成就不計');
P.noteRound(info({ diff: 'hard', std: true, hit4: 3, drew: 0 }));
check(has('hard1') && has('hit4') && has('clean') && !has('hard3'), '預設房規下解鎖');
P.noteRound(info({ diff: 'hard' })); P.noteRound(info({ diff: 'hard' }));
check(has('hard3'), '困難三連勝');
P.noteRound(info({ won: false, used7: true, maxHand: 20, finisher: 'Wild+4', taunted: true, points: 300 }));
check(!has('seven') && !has('comeback') && !has('plus4end') && !has('revenge') && !has('score150'), '輸了不解鎖勝利類');
P.noteRound(info({ used7: true, maxHand: 15, finisher: 'Wild+4', taunted: true, points: 150 }));
check(['seven', 'comeback', 'wildend', 'plus4end', 'revenge', 'score150'].every(has), '勝利類成就');
P.noteStack(6); check(!has('stack8'), '+6 不算'); P.noteStack(8); check(has('stack8'), '+8 解鎖');
for (let i = 0; i < 9; i++) P.noteJump();
check(has('jump1') && !has('jump10'), '搶出 9 次'); P.noteJump(); check(has('jump10'), '搶出 10 次');
P.noteMatch({ won: true, target: 500, std: false }); check(has('match1') && !has('match500'), '非預設房規的 500 分不算長征');
P.noteMatch({ won: true, target: 500, std: true }); check(has('match500'), '長征');
P.takeFresh();

// ---- 匯出 / 匯入 ----
const code = P.exportCode();
check(code.startsWith('UNO1.'), '匯出代碼');
const count = P.doneCount();
for (const k of Object.keys(P.PROGRESS.done)) delete P.PROGRESS.done[k];
check(P.importCode(code) && P.doneCount() === count, `匯入後恢復（${P.doneCount()} / ${count}）`);
check(!P.importCode('亂打') && !P.importCode('UNO1.!!!') && !P.importCode('UNO1.' + btoa('{"v":9}')) && P.doneCount() === count, '格式不對不會弄壞資料');
P.PROGRESS.done = P.PROGRESS.done; delete P.PROGRESS.done.dragon;

// ---- 介面：分頁、裝備 ----
app.showMainMenu(); app.modal = null;
const btn = (t) => app.btns.find((b) => b.text === t || b.id === t);
btn('成就').cmd(); await sleep(100);
check(app.screen === 'ach' && btn('傳說'), '成就是獨立頁面');
btn('傳說').cmd(); await sleep(60); check(app.achCat === 3, '切換分類');
btn('返回').cmd(); await sleep(60); btn('收藏').cmd(); await sleep(100);
check(app.screen === 'col' && app.btns.filter((b) => /^item-/.test(b.id || '')).length === 12, '收藏頁有 12 款牌背');
btn('item-sakura').cmd(); await sleep(60);
check(BACK_STYLE.id === 'sakura' && JSON.parse(store.uno_ach_v1).equip.back === 'sakura', '裝備牌背並記住');
btn('稱號').cmd(); await sleep(60); app.btns.find((b) => /^item-/.test(b.id || '') && b.id !== 'item-none' && !b.disabled).cmd();
check(app.myTitle() !== '', '可裝備稱號');
btn('牌桌主題').cmd(); await sleep(60);
check(btn('item-藍染').disabled, '未解鎖的主題不能選');
P.unlock('all_win'); app.buildPageButtons(); btn('item-藍染').cmd(); await sleep(60);
check(app.themeName === '藍染' && P.equipped().theme === '藍染', '解鎖後可使用新主題');
// 滑動：拖曳會捲動且不誤觸，輕點才套用
btn('牌背').cmd(); await sleep(60);
const before_ = BACK_STYLE.id, first = btn('item-classic');
check(app.scrollMax() > 0 && app.startDrag(first.cx, first.cy + 200), '內容超出時可滑動');
app.moveDrag(first.cy - 100); app.endDrag(false);
check(app.scrollY > 0 && BACK_STYLE.id === before_, '滑動不會誤套用');
app.resetScroll(); app.startDrag(first.cx, first.cy); app.endDrag(false);
check(BACK_STYLE.id === 'classic', '輕點會套用');
btn('返回').cmd();
check(app.myEmotes().length === 11 + BONUS_EMOTES.filter(P.rewardOpen).length, `解鎖的語錄加進選單（11 + N，實際 ${app.myEmotes().length}）`);

// ---- 實際對局：喊 UNO、贏局、橫幅與結算 ----
for (const k of Object.keys(P.PROGRESS.done)) delete P.PROGRESS.done[k];
app.matchTarget = 0; app.soloRules = {}; app.startNewGame('normal'); await sleep(900);
const g = app.game;
const setup = (hands) => { app.clearGameTimers(); app.anims = []; app.modal = null; g.discardPile.push(C('red', '5')); g.currentColor = 'red'; g.currentPlayer = 0; g.pendingDraw = 0; g.mustDraw = false; g.unoPending = null; g.hands = hands; app.busy = false; };
setup([[C('red', '7'), C('black', 'Wild')], [C('blue', '1'), C('black', 'Wild+4'), C('black', 'Wild+4'), C('black', 'Wild')], [C('blue', '2')], [C('blue', '3')]]);
app.humanPlay(0, null); await until(() => g.unoPending === 0);
app.onCallUno();
check(has('uno_first') && app.banners.some((b) => b.name === '一聲 UNO'), '喊 UNO 立即解鎖並跳橫幅');
await sleep(400);
g.currentPlayer = 0; app.busy = false; app.modal = null; app.clearGameTimers(); app.anims = [];
app.humanPlay(0, 'blue');
check(await until(() => app.modal === 'result'), '出完最後一張');
check(has('wildend') && has('score150') && has('clean'), `贏局解鎖：${Object.keys(P.PROGRESS.done).join()}`);
check(app.roundUnlocks.length >= 3, '結算畫面列出本局解鎖');
app.startNewGame('normal'); check(app.roundUnlocks.length === 0, '新的一局清空本局解鎖');
await sleep(800);
app.startNewGame('tutorial'); await sleep(300);
const before = P.doneCount(); app.trackRound(); check(P.doneCount() === before, '教學不計成就');

check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`achievements test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
