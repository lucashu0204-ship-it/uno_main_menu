// 多人模式：把遊戲狀態轉成「某個座位看得到的視角」（只含自己的手牌，對手只有張數）
const pub = (c) => ({ color: c.color, value: c.value });

const act = (a) => (a && (a.kind === 'play' ? { kind: 'play', player: a.player, card: pub(a.card), jump: !!a.jump, swap: a.swap || null, rotate: a.rotate || 0 } : { kind: a.kind, player: a.player, count: a.count, pen: !!a.pen }));

export function snapshotFor(game, seat) {
  return {
    lastAction: act(game.lastAction),
    seat,
    hand: game.hands[seat].map(pub),
    counts: game.hands.map((h) => h.length),
    names: game.names,
    top: pub(game.topCard()),
    currentColor: game.currentColor,
    direction: game.direction,
    currentPlayer: game.currentPlayer,
    pendingDraw: game.mustDraw ? game.pendingDraw : 0,
    drawCount: game.drawPile.length,
    message: game.message,
    unoPending: game.unoPending,
    rules: game.rules,
    pendingSkip: game.pendingSkip,
    drawn: seat === game.currentPlayer && game.drawnCard ? pub(game.drawnCard) : null,
    gameOver: game.gameOver,
    reveal: game.gameOver ? game.hands.map((h) => h.map(pub)) : undefined,   // 結束後才攤牌
    winner: game.winner,
  };
}
