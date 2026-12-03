// 一個房間 = 一局多人 UNO。與網路層無關：用 send(clientId, msg) 回傳訊息，方便測試。
import { UNOGame } from '../js/game/UNOGame.js';
import { snapshotFor } from '../js/game/view.js';

const COLORS = ['red', 'yellow', 'green', 'blue'];
const BOT_DELAY = 900;       // 電腦出牌間隔（毫秒）
const UNO_GRACE = 3000;      // 剩一張牌後的喊 UNO 寬限時間

export class Room {
  constructor(code, send, { botDelay = BOT_DELAY, unoGrace = UNO_GRACE } = {}) {
    this.code = code; this.send = send;
    this.botDelay = botDelay; this.unoGrace = unoGrace;
    this.seats = Array.from({ length: 4 }, () => null); // { name, clientId, bot }
    this.hostId = null; this.game = null; this.timers = new Set();
  }

  get started() { return !!this.game; }
  seatOf(clientId) { return this.seats.findIndex((s) => s && s.clientId === clientId); }
  humanCount() { return this.seats.filter((s) => s && !s.bot).length; }

  join(clientId, name) {
    if (this.started) return this.err(clientId, '遊戲已開始');
    const seat = this.seats.findIndex((s) => !s);
    if (seat < 0) return this.err(clientId, '房間已滿');
    this.seats[seat] = { name: String(name || `玩家${seat + 1}`).slice(0, 12), clientId, bot: false };
    if (!this.hostId) this.hostId = clientId;
    this.send(clientId, { t: 'joined', code: this.code, seat });
    this.broadcastLobby();
  }

  leave(clientId) {
    const seat = this.seatOf(clientId);
    if (seat < 0) return;
    if (!this.started) {
      this.seats[seat] = null;
      if (this.hostId === clientId) this.hostId = this.seats.find((s) => s && !s.bot)?.clientId ?? null;
      if (this.humanCount() === 0) return this.close();
      this.broadcastLobby();
    } else {                                   // 對局中離線：由 AI 接手
      this.seats[seat] = { ...this.seats[seat], clientId: null, bot: true };
      this.game.humans.delete(seat);
      if (this.humanCount() === 0) return this.close();
      this.game.message = `${this.game.names[seat]} 離線，由電腦接手`;
      this.advance();
    }
  }

  start(clientId) {
    if (clientId !== this.hostId) return this.err(clientId, '只有房主能開始');
    if (this.started) return;
    this.seats.forEach((s, i) => { if (!s) this.seats[i] = { name: `電腦${i + 1}`, clientId: null, bot: true }; });
    const humans = this.seats.flatMap((s, i) => (s.bot ? [] : [i]));
    this.game = new UNOGame(4, 'normal', { humans, names: this.seats.map((s) => s.name) });
    this.game.start();
    this.advance();
  }

  // ---- 玩家指令 ----
  play(clientId, idx, color) {
    const g = this.checkTurn(clientId); if (!g) return;
    const seat = this.seatOf(clientId), card = g.hands[seat][idx];
    if (!card) return this.err(clientId, '無效的牌');
    if (card.isWild() && !COLORS.includes(color)) return this.err(clientId, '請指定顏色');
    if (!g.playCard(seat, idx, card.isWild() ? color : null)) return this.advance();
    if (!g.gameOver && g.hands[seat].length === 1) {
      g.unoPending = seat;
      this.later(this.unoGrace, () => {
        if (g.unoPending !== seat || g.gameOver) return;
        g.unoPending = null; g.drawFromPile(seat, 2);
        g.message = `${g.nameOf(seat)} 忘了喊 UNO！罰抽 2 張`;
        this.advance();
      });
    }
    this.advance();
  }

  draw(clientId) {
    const g = this.checkTurn(clientId); if (!g) return;
    g.playerDraw(this.seatOf(clientId));
    this.advance();
  }

  uno(clientId) {
    const g = this.game, seat = this.seatOf(clientId);
    if (!g || g.gameOver || seat < 0) return;
    const p = g.unoPending;
    if (p === null || p === undefined) return this.err(clientId, '現在不需要喊 UNO');
    g.unoPending = null;
    if (p === seat) g.message = `${g.nameOf(seat)} 喊了 UNO！`;
    else { g.drawFromPile(p, 2); g.message = `${g.nameOf(seat)} 抓到 ${g.nameOf(p)} 忘喊 UNO！罰抽 2 張`; }
    this.advance();
  }

  emote(clientId, id) {
    const seat = this.seatOf(clientId);
    if (seat >= 0) this.seats.forEach((s) => s?.clientId && this.send(s.clientId, { t: 'emote', seat, id: String(id).slice(0, 16) }));
  }

  // ---- 內部 ----
  checkTurn(clientId) {
    const g = this.game, seat = this.seatOf(clientId);
    if (!g || g.gameOver) return null;
    if (seat < 0 || g.currentPlayer !== seat) { this.err(clientId, '還沒輪到你'); return null; }
    return g;
  }

  advance() {
    this.broadcastState();
    const g = this.game;
    if (g.gameOver) return this.later(60000, () => this.close());
    if (!g.isHuman(g.currentPlayer)) {
      const seat = g.currentPlayer;
      this.later(this.botDelay, () => {
        if (g.gameOver || g.currentPlayer !== seat || g.isHuman(seat)) return;
        g.aiPlay(seat);
        this.advance();
      });
    }
  }

  broadcastLobby() {
    const players = this.seats.map((s, seat) => s && { seat, name: s.name, host: s.clientId === this.hostId });
    this.seats.forEach((s) => s?.clientId && this.send(s.clientId, { t: 'lobby', code: this.code, players }));
  }
  broadcastState() {
    this.seats.forEach((s, seat) => s?.clientId && this.send(s.clientId, { t: 'state', ...snapshotFor(this.game, seat) }));
  }
  err(clientId, msg) { this.send(clientId, { t: 'error', msg }); }
  later(ms, fn) { const h = setTimeout(() => { this.timers.delete(h); fn(); }, ms); this.timers.add(h); }
  close() { this.timers.forEach(clearTimeout); this.timers.clear(); this.closed = true; this.onClose?.(); }
}
