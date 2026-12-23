// 困難 AI：1) 只用桌面上的公開資訊，不偷看真人手牌  2) 規則合法、牌數守恆  3) 真人（亂出牌的模擬玩家）勝率明顯低於 25%
import { UNOGame } from '../js/game/UNOGame.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };

// 1) 偷看偵測：把真人的每張手牌換成「一碰就丟錯」的物件，電腦只能讀張數
let peeked = 0;
for (let n = 0; n < 300; n++) {
  const g = new UNOGame(4, 'hard'); g.start();
  g.hands[0] = Array.from({ length: g.hands[0].length }, () => new Proxy({}, { get() { throw new Error('peek'); } }));
  g.currentPlayer = 1;
  try { for (let i = 0; i < 40 && !g.gameOver && g.currentPlayer !== 0; i++) g.aiPlay(g.currentPlayer); }
  catch (e) { if (e.message === 'peek') peeked++; else throw e; }
}
check(peeked === 0, `困難 AI 不應偷看真人手牌（${peeked} 局偷看）`);

// 2) 合法 + 守恆 + 一定結束
const COLORS = ['red', 'yellow', 'green', 'blue'];
const human = (g) => {
  const h = g.hands[0], i = h.findIndex((c) => g.canPlay(c));
  if (i >= 0) g.playCard(0, i, h[i].isWild() ? COLORS[h.length % 4] : null); else g.playerDraw();
};
const GAMES = 1500; let wins = 0, done = 0;
for (let n = 0; n < GAMES; n++) {
  const g = new UNOGame(4, 'hard'); g.start();
  let steps = 0;
  while (!g.gameOver && steps++ < 5000) {
    if (g.currentPlayer === 0) human(g); else g.aiPlay(g.currentPlayer);
    const total = g.hands.reduce((s, h) => s + h.length, 0) + g.drawPile.length + g.discardPile.length;
    if (total !== 108) { check(false, `牌數不守恆 ${total}`); break; }
  }
  if (g.gameOver) { done++; if (g.winner === 0) wins++; }
}
check(done === GAMES, `應全部打完（${done}/${GAMES}）`);

// 3) 難度：4 人局公平勝率是 25%；困難模式要比它難，但不能難到打不贏（實測約 20%）
const rate = wins / GAMES;
check(rate < 0.24 && rate > 0.14, `模擬玩家勝率應在 14%～24%，實際 ${(rate * 100).toFixed(1)}%`);
// 4) 電腦抽完牌要下一輪才能出：抽牌的那一手不會同時出牌
{
  const g = new UNOGame(4, 'hard'); g.start(); const { Card } = await import('../js/game/Card.js');
  for (const d of ['easy', 'normal', 'hard']) {
    g.difficulty = d; g.currentPlayer = 1; g.gameOver = false; g.pendingDraw = 0; g.mustDraw = false;
    g.discardPile.push(new Card('red', '5')); g.currentColor = 'red';
    g.hands[1] = [new Card('blue', '3'), new Card('blue', '4')]; g.drawPile.push(new Card('red', '9'));
    g.aiPlay(1);
    check(g.hands[1].length === 3 && g.lastAction.kind === 'draw' && g.currentPlayer !== 1, `${d}：電腦抽到能出的牌也要下一輪才出`);
  }
}
console.log(`hard-ai: 模擬玩家勝率 ${(rate * 100).toFixed(1)}%`);
console.log(`hard-ai test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
