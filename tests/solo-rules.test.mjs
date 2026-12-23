// 單機房規（含換牌、搶出、快速模式、整局不卡住）與配樂選曲
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; } });
const { Card } = await import('../js/game/Card.js');
await import('../js/main.js');
const { sfx } = await import('../js/audio/sfx.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 3000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(10); return fn(); };
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const C = (c, v) => new Card(c, v);
const btn = (re) => app.ovBtns.find((b) => re.test(b.text));

// ---- 房規頁面 ----
app.showMainMenu(); app.showModeSelect(); app.showDifficultySelect(); app.toggleAdvanced();
check(!!btn(/^房規設定$/), '進階選項裡應有「房規設定」');
btn(/^房規設定/).cmd(); await sleep(100);
check(app.modal === 'solorules' && app.ovBtns.length >= 9, '房規頁面');
for (const label of ['連 ban', '7 換牌', '搶出', '快速模式']) app.ovBtns.find((b) => b.text.startsWith(label)).cmd();
check(app.soloRules.skipStack && app.soloRules.sevenSwap && app.soloRules.jumpIn && app.soloRules.fast, '可開啟房規');
check(JSON.parse(store.uno_solo_rules).jumpIn === true, '房規要記住');
btn(/^完成$/).cmd();
check(app.modal === 'difficulty' && !!btn(/^房規設定（已改 4 項）/), '完成後回到難度畫面並顯示項數');
app.toggleAdvanced();
check(btn(/^進階選項/).text.includes('房規 4 項'), '收合時也看得到');

// ---- 進入對局 ----
app.startNewGame('normal'); await sleep(900);
const g = app.game;
check(g.rules.skipStack && g.rules.sevenSwap && g.rules.jumpIn && g.rules.fast, '單機對局帶入房規');
check(app.pace() === 0.5, '快速模式：節奏加快');
check(sfx.scene === 'game', '對局中切到對局配樂');
const setup = (hands, current = 0, top = C('red', '5')) => {
  app.clearGameTimers(); app.anims = []; app.modal = null;
  g.discardPile.push(top); g.currentColor = top.color; g.currentPlayer = current; g.pendingDraw = 0; g.pendingSkip = 0; g.mustDraw = false; g.gameOver = false; g.drawnCard = null; g.unoPending = null; g.banned = [0, 0, 0, 0];
  g.hands = hands; app.busy = current !== 0; app.jumpTop = g.topCard();           // 測試中不要讓電腦自己搶
};
const filler = () => [C('blue', '3'), C('green', '4'), C('yellow', '6')];

// 7 換牌
setup([[C('red', '7'), C('green', '1'), C('green', '2')], [C('blue', '1')], filler(), filler()]);
await sleep(100);
app.onCardTap(0); await sleep(220); app.onCardTap(0);
check(app.modal === 'swap' && app.ovBtns.length === 4, `單機出 7 也要選人（modal=${app.modal}）`);
app.ovBtns[0].cmd();
check(g.hands[0].length === 1 && g.hands[1].length === 2, '和對手 1 交換手牌');
app.clearGameTimers(); await sleep(900);

// 搶出
setup([[C('red', '5'), C('green', '1'), C('green', '2')], filler(), filler(), filler()], 1);
app.busy = true; await sleep(100);
const p = app.handPos[0];
handlers.pointerdown({ preventDefault() {}, isPrimary: true, clientX: p[0] + 30, clientY: p[1] + 40 });
check(g.lastAction && g.lastAction.jump && g.lastAction.player === 0 && g.hands[0].length === 2, '電腦回合時點一下可搶的牌就搶出');
app.clearGameTimers(); await sleep(900);

// 電腦搶出
setup([[C('red', '5'), C('green', '1'), C('green', '2')], filler(), [C('red', '5'), C('blue', '9'), C('blue', '8')], filler()], 0);
app.jumpTop = null; const orig = Math.random; Math.random = () => 0.1;
app.scheduleSoloJump(50); Math.random = orig;
check(await until(() => g.lastAction && g.lastAction.jump && g.lastAction.player === 2, 800), '電腦也會搶出');
app.clearGameTimers(); await sleep(900);

// ---- 所有房規全開，用介面流程打完整局（快速模式）----
app.soloRules = { skipStack: true, playDrawn: true, stack: true, drawUntil: false, sevenSwap: true, zeroRotate: true, jumpIn: true, fast: true };
for (const diff of ['normal', 'hard']) {
  app.startNewGame(diff); await sleep(500);
  const gg = app.game;
  const bot = setInterval(() => {
    if (app.game !== gg || gg.gameOver) return;
    if (app.modal === 'swap') return app.ovBtns[0].cmd();
    if (!app.canAct()) return;
    const i = gg.hands[0].findIndex((c) => gg.canPlay(c));
    if (i < 0) return app.onPlayerDraw();
    const card = gg.hands[0][i];
    app.humanPlay(i, card.isWild() ? 'blue' : null);
  }, 30);
  const done = await until(() => gg.gameOver, 120000);
  clearInterval(bot);
  check(done, `${diff}：全房規整局應能打完（目前輪到 ${gg.currentPlayer}，手牌 ${gg.hands.map((h) => h.length)}，訊息 ${gg.message}）`);
  check(await until(() => app.modal === 'result', 4000), `${diff}：結束後出現結算`);
}

// ---- 選曲 ----
app.showMainMenu(); await sleep(100);
check(sfx.scene === 'menu', '回到選單用選單配樂');
app.openSettings(); await sleep(100);
btn(/^選曲$/).cmd(); await sleep(100);
check(app.modal === 'tracks', '設定裡可開啟選曲');
btn(/^流水$/).cmd(); await sleep(100);
check(sfx.gameTrack === '流水' && store.uno_track_game === '流水' && sfx.scene === 'game', '選對局曲：記住並試聽');
btn(/^夜桜$/).cmd(); await sleep(100);
check(sfx.menuTrack === '夜桜' && sfx.scene === 'menu', '選主選單曲');
btn(/^完成$/).cmd(); await sleep(100);
check(app.modal === 'settings' && app.previewScene === null, '完成後回到設定');

check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`solo-rules test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
