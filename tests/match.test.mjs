// 累計賽與戰績：計分、跨局累計、結算畫面、賽制結束、戰績存取與重設
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const { Card } = await import('../js/game/Card.js');
const { cardPoints, scoreRound, matchWinner } = await import('../js/game/scoring.js');

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };

// ---- 計分規則 ----
check(cardPoints(new Card('red', '7')) === 7 && cardPoints(new Card('blue', '0')) === 0, '數字牌 = 面值');
check(['Skip', 'Reverse', '+2'].every((v) => cardPoints(new Card('green', v)) === 20), '跳過 / 迴轉 / +2 = 20');
check(cardPoints(new Card('black', 'Wild')) === 50 && cardPoints(new Card('black', 'Wild+4')) === 50, '變色牌 = 50');
const fake = { winner: 2, hands: [[new Card('red', '9')], [new Card('black', 'Wild'), new Card('red', '+2')], [], [new Card('blue', '3'), new Card('blue', '4')]] };
const r = scoreRound(fake);
check(r.points === 9 + 70 + 7 && r.per[2].cards === 0, `本局得分應為 86，實際 ${r.points}`);
check(matchWinner([99, 50, 0, 0], 100) === -1, '未達標不結束');
check(matchWinner([120, 130, 0, 0], 100, 0) === 1, '分數最高者勝');
check(matchWinner([130, 130, 0, 0], 100, 1) === 1, '同分以本局贏家優先');
check(matchWinner([500, 0, 0, 0], 0) === -1, '單局沒有累計賽');

// ---- 整合流程 ----
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; } });
await import('../js/main.js');
const { STATS } = await import('../js/config/stats.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 賽制選擇會記住
app.showDifficultySelect();
check(!app.ovBtns.some((b) => b.text === '200 分'), '進階選項預設收合，不顯示賽制按鈕');
check(app.ovBtns.some((b) => /^進階選項/.test(b.text)), '難度介面應有「進階選項」按鈕');
app.toggleAdvanced();
check(app.advOpen && app.ovBtns.some((b) => b.text === '200 分'), '展開進階選項後才出現賽制按鈕');
app.setMatchTarget(200);
check(app.matchTarget === 200 && store.uno_match_target === '200', '賽制應記在 localStorage');
check(app.ovBtns.filter((b) => b.style === 'solid').some((b) => b.text === '200 分'), '賽制按鈕應標示目前選擇');
app.toggleAdvanced();
check(app.ovBtns.find((b) => /^進階選項/.test(b.text)).text.includes('累計賽 200 分'), '收合時按鈕上應顯示目前的累計賽設定');

const setup = (g, human, others, top = new Card('red', '5'), seat = 0) => {
  app.clearGameTimers();                                  // 開局若剛好翻到 Skip，電腦會先動：固定成指定座位先出牌
  g.discardPile.push(top); g.currentColor = top.color; g.pendingDraw = 0; g.mustDraw = false; g.gameOver = false; g.currentPlayer = seat; app.busy = seat !== 0;
  g.hands[0] = human; g.hands[1] = others[0]; g.hands[2] = others[1]; g.hands[3] = others[2];
};
const others = () => [[new Card('black', 'Wild'), new Card('red', '+2'), new Card('blue', '3')], [new Card('green', '9')], [new Card('yellow', 'Skip')]];   // 73 + 9 + 20 = 102

// 第 1 局：你贏 → 102 分（未達 200）
app.startNewGame('normal'); await sleep(750);
check(app.match && app.match.target === 200 && app.match.round === 1, '應建立累計賽');
setup(app.game, [new Card('red', '7')], others());
app.humanPlay(0, null); await sleep(1500);
check(app.modal === 'result' && app.match.scores[0] === 102 && !app.match.over, `第 1 局應得 102 分：${JSON.stringify(app.match.scores)}`);
check(app.ovBtns[0].text === '下一局', '未結束應顯示「下一局」');
check(STATS.rounds.normal.g === 1 && STATS.rounds.normal.w === 1 && STATS.streak === 1 && STATS.points === 102, '戰績應記錄第 1 局');
await sleep(300);

// 第 2 局：電腦 1 贏 → 你不得分、連勝中斷
app.ovBtns[0].cmd(); await sleep(750);
check(app.match.round === 2 && app.match.scores[0] === 102, '第 2 局應保留累計分數');
const g2 = app.game;
setup(g2, [new Card('red', '9')], [[new Card('red', '3')], [new Card('black', 'Wild')], [new Card('blue', '+2')]], new Card('red', '5'), 1);
app.aiStep(); await sleep(1600);
check(app.modal === 'result' && app.match.scores[1] === 79 && app.match.scores[0] === 102, `電腦 1 應得 79 分：${JSON.stringify(app.match.scores)}`);
check(STATS.rounds.normal.g === 2 && STATS.streak === 0 && STATS.best === 1, '連勝應中斷、最高連勝保留');

// 第 3 局：你再贏 → 累計 204 ≥ 200，整場結束
app.ovBtns[0].cmd(); await sleep(750);
setup(app.game, [new Card('red', '7')], others());
app.humanPlay(0, null); await sleep(1500);
check(app.match.over && app.match.champion === 0 && app.match.scores[0] === 204, `應奪冠：${JSON.stringify(app.match)}`);
check(app.ovBtns[0].text === '再來一場', '結束後應顯示「再來一場」');
check(STATS.matches.normal.g === 1 && STATS.matches.normal.w === 1, '戰績應記錄累計賽冠軍');
await sleep(300);

// 重新來一場：分數歸零
app.ovBtns[0].cmd(); await sleep(300);
check(app.match.round === 1 && app.match.scores.every((x) => x === 0) && !app.match.over, '再來一場應重置分數');

// 戰績存取與重設
const saved = JSON.parse(store.uno_stats_v1);
check(saved.rounds.normal.g === 3 && saved.matches.normal.w === 1, '戰績應寫入 localStorage');
app.showMainMenu(); app.showModeSelect(); app.openStats(); await sleep(300);
check(app.modal === 'stats', '應開啟戰績畫面');
app.ovBtns.find((b) => b.text === '重設戰績').cmd(); check(app.statsArm === true, '重設需要二次確認');
app.ovBtns.find((b) => b.text === '再按一次確認重設').cmd();
check(STATS.rounds.normal.g === 0 && JSON.parse(store.uno_stats_v1).rounds.normal.g === 0, '重設後戰績歸零');

// 單局模式：沒有累計賽，仍記戰績
app.modal = null; app.matchTarget = 0; app.startNewGame('hard'); await sleep(750);
check(app.match === null, '單局不應有累計賽');
setup(app.game, [new Card('red', '7')], others());
app.humanPlay(0, null); await sleep(1500);
check(app.modal === 'result' && STATS.rounds.hard.w === 1, '單局也應記戰績');

// 教學不計入
app.showMainMenu(); const before = JSON.stringify(STATS);
app.startNewGame('tutorial'); await sleep(300);
check(app.match === null && JSON.stringify(STATS) === before, '教學不應計入戰績');

check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`match test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
