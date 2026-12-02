// 規則層煙霧測試：四種難度各跑多局，檢查牌數守恆與必定結束（不需瀏覽器）
import { UNOGame } from '../js/game/UNOGame.js';

const COLORS = ['red', 'yellow', 'green', 'blue'];
function step(g) {
  if (g.currentPlayer !== 0) return g.aiPlay(g.currentPlayer);
  const i = g.hands[0].findIndex(c => g.canPlay(c));
  if (i >= 0) g.playCard(0, i, g.hands[0][i].isWild() ? COLORS[g.hands[0].length % 4] : null);
  else g.playerDraw();
}
let fails = 0;
for (const diff of ['easy', 'normal', 'hard']) {
  let done = 0, wins = 0;
  for (let n = 0; n < 200; n++) {
    const g = new UNOGame(4, diff); g.start();
    let steps = 0;
    while (!g.gameOver && steps++ < 5000) {
      step(g);
      const total = g.hands.reduce((s, h) => s + h.length, 0) + g.drawPile.length + g.discardPile.length;
      if (total !== 108) { console.error(`${diff}: 牌數不守恆 ${total}`); fails++; break; }
    }
    if (g.gameOver) { done++; if (g.winner === 0) wins++; } else { console.error(`${diff}: 未結束`); fails++; }
  }
  console.log(`${diff}: 200 局完成 ${done} 局，玩家勝 ${wins}`);
}
process.exit(fails ? 1 : 0);
