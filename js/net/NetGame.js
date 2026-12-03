// 把伺服器快照轉成「本機視角」的 UNOGame：自己永遠是 0 號，其餘依座位順序旋轉
// 繼承 UNOGame 是為了直接重用 canPlay / sortHand / nameOf，讓既有畫面程式不用改
import { UNOGame } from '../game/UNOGame.js';
import { Card } from '../game/Card.js';

export class NetGame extends UNOGame {
  constructor() { super(4, 'normal', { humans: [0] }); this.difficulty = 'online'; this.seat = 0; }

  apply(s) {
    const at = (l) => (l + s.seat) % 4;
    const rot = (i) => (i == null ? null : (i - s.seat + 4) % 4);
    this.seat = s.seat;
    this.hands = [0, 1, 2, 3].map((l) => (l === 0
      ? s.hand.map((c) => new Card(c.color, c.value))
      : Array.from({ length: s.counts[at(l)] }, () => new Card('black', 'Wild'))));
    this.names = [0, 1, 2, 3].map((l) => s.names[at(l)]);
    const prev = this.discardPile[this.discardPile.length - 1], top = new Card(s.top.color, s.top.value);
    this.discardPile = prev ? [prev, top] : [top];   // 保留上一張，動畫期間牌堆才不會空掉
    const a = s.lastAction;
    this.lastAction = a ? { kind: a.kind, player: rot(a.player), card: a.card ? new Card(a.card.color, a.card.value) : null, count: a.count } : null;
    this.drawPile = new Array(s.drawCount).fill(null);
    this.currentColor = s.currentColor; this.direction = s.direction;
    this.currentPlayer = rot(s.currentPlayer);
    this.pendingDraw = s.pendingDraw; this.mustDraw = s.pendingDraw > 0;
    this.message = s.message; this.unoPending = rot(s.unoPending);
    this.gameOver = s.gameOver; this.winner = rot(s.winner);
  }
}
