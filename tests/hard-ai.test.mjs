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

// 3) 難度：亂出牌的模擬玩家在 4 人局本來約 25% 勝率；困難模式應該壓到 15% 以下（實測約 8%）
const rate = wins / GAMES;
check(rate < 0.15, `模擬玩家勝率應低於 15%，實際 ${(rate * 100).toFixed(1)}%`);
console.log(`hard-ai: 模擬玩家勝率 ${(rate * 100).toFixed(1)}%`);
console.log(`hard-ai test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
