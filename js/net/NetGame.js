// 把伺服器快照轉成「本機視角」的 UNOGame：自己永遠是 0 號，其餘依座位順序旋轉
// 繼承 UNOGame 是為了直接重用 canPlay / sortHand / nameOf，讓既有畫面程式不用改
import { UNOGame } from '../game/UNOGame.js';
import { Card } from '../game/Card.js';

const SLOTS = { 2: [0, 2], 3: [0, 1, 3], 4: [0, 1, 2, 3] };

export class NetGame extends UNOGame {
  constructor() { super(4, 'normal', { humans: [0] }); this.difficulty = 'online'; this.seat = 0; }

  apply(s) {
    const prevKeys = this.hands && this.hands[0] ? this.hands[0].map((c) => `${c.color}|${c.value}`) : [];
    const n = s.counts.length, slots = SLOTS[n] || SLOTS[4];                       // 2 人：自己在下、對手在上；3 人：下 / 左 / 右
    const slotOf = (i) => (i == null ? null : slots[(i - s.seat + n) % n]);        // 伺服器座位 → 畫面位置
    const idxOf = (l) => { const j = slots.indexOf(l); return j < 0 ? -1 : (j + s.seat) % n; };   // 畫面位置 → 伺服器座位
    this.seat = s.seat; this.n = n; this.slotOf = slotOf; this.serverIdx = idxOf;
    this.absent = [0, 1, 2, 3].map((l) => slots.indexOf(l) < 0);
    this.serverHand = s.hand.map((c) => ({ color: c.color, value: c.value }));   // 伺服器端的手牌順序（本機理牌後索引會不同）
    this.hands = [0, 1, 2, 3].map((l) => {
      const j = idxOf(l);
      if (j < 0) return [];
      if (l === 0) return this.keepOrder(s.hand.map((c) => new Card(c.color, c.value)), prevKeys);
      if (s.reveal) return s.reveal[j].map((c) => new Card(c.color, c.value));      // 結算攤牌
      return Array.from({ length: s.counts[j] }, () => new Card('black', 'Wild'));
    });
    this.names = [0, 1, 2, 3].map((l) => (idxOf(l) < 0 ? '' : s.names[idxOf(l)]));
    const prev = this.discardPile[this.discardPile.length - 1], top = new Card(s.top.color, s.top.value);
    this.discardPile = prev ? [prev, top] : [top];   // 保留上一張，動畫期間牌堆才不會空掉
    const a = s.lastAction;
    this.lastAction = a ? { kind: a.kind, player: slotOf(a.player), card: a.card ? new Card(a.card.color, a.card.value) : null, count: a.count, pen: !!a.pen, jump: !!a.jump, swap: a.swap ? a.swap.map(slotOf) : null, rotate: a.rotate || 0 } : null;
    this.drawPile = new Array(s.drawCount).fill(null);
    this.currentColor = s.currentColor; this.direction = s.direction;
    this.currentPlayer = slotOf(s.currentPlayer);
    this.pendingDraw = s.pendingDraw; this.mustDraw = s.pendingDraw > 0;
    this.message = s.message; this.unoPending = slotOf(s.unoPending);
    this.rules = { ...this.rules, ...(s.rules || {}) };
    this.pendingSkip = s.pendingSkip || 0;
    this.drawnCard = s.drawn ? this.hands[0].find((c) => c.color === s.drawn.color && c.value === s.drawn.value) || null : null;
    this._unoUntil = s.unoLeft != null ? Date.now() + s.unoLeft : 0;
    this.gameOver = s.gameOver; this.winner = slotOf(s.winner);
    // 多人連續對戰：把伺服器座位順序的資料轉成畫面位置（slot）
    const bySlot = (arr, d = 0) => [0, 1, 2, 3].map((l) => (idxOf(l) < 0 || !arr ? d : arr[idxOf(l)]));
    this.away = bySlot(s.away, false);
    const sr = s.series;
    this.series = sr ? { total: sr.total, played: sr.played, over: sr.over, champion: sr.champion >= 0 ? slotOf(sr.champion) : -1, wins: bySlot(sr.wins), points: bySlot(sr.points) } : null;
    const rd = s.round;
    this.round = rd ? { winner: slotOf(rd.winner), points: rd.points, per: [0, 1, 2, 3].map((l) => (idxOf(l) < 0 ? null : rd.per[idxOf(l)])) } : null;
    this.nextMs = s.nextMs == null ? null : s.nextMs;
    this.isHost = !!s.isHost;
    this.titles = bySlot(s.titles, '');
    this.avatars = bySlot(s.avatars, '');
    this.frames = bySlot(s.frames, '');
  }

  unoUntil() { return this._unoUntil || 0; }

  // 保持本機手牌的顯示順序（理牌後不被伺服器順序打亂）；新抽到的牌放最後面，抽牌動畫才會隱藏對的牌
  keepOrder(cards, prevKeys) {
    const out = [];
    for (const key of prevKeys) {
      const i = cards.findIndex((c) => `${c.color}|${c.value}` === key);
      if (i >= 0) out.push(cards.splice(i, 1)[0]);
    }
    return out.concat(cards);
  }
}
