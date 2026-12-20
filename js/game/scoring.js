// 累計賽計分：標準 UNO 計分，贏家拿到所有對手剩牌的點數
export const MATCH_TARGETS = [0, 100, 200, 500];   // 0 = 單局（不累計）

export function cardPoints(card) {
  if (card.isWild()) return 50;
  if (card.value === "Skip" || card.value === "Reverse" || card.value === "+2") return 20;
  return parseInt(card.value, 10) || 0;
}

// 一局結束後的結算：每位玩家剩幾張、值多少分；贏家本局得分 = 其他人剩牌點數總和
export function scoreRound(game) {
  const per = game.hands.map((h, seat) => ({ seat, cards: h.length, pts: h.reduce((s, c) => s + cardPoints(c), 0) }));
  const points = per.reduce((s, p) => (p.seat === game.winner ? s : s + p.pts), 0);
  return { winner: game.winner, per, points };
}

// 累計賽是否結束：有人達到目標分數；同分時以本局贏家優先，其次分數最高者
export function matchWinner(scores, target, lastWinner = -1) {
  if (!target) return -1;
  const max = Math.max(...scores);
  if (max < target) return -1;
  return scores[lastWinner] === max ? lastWinner : scores.indexOf(max);
}
