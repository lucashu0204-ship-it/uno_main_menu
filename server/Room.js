// 一個房間 = 可連續多局的 UNO（打完可「回到房間」再戰）。與網路層無關：用 send(clientId, msg) 回傳訊息，方便測試。
import { UNOGame, UNO_GRACE_MS } from '../js/game/UNOGame.js';
import { snapshotFor } from '../js/game/view.js';

const COLORS = ['red', 'yellow', 'green', 'blue'];
const BOT_DELAY = 900;               // 電腦出牌間隔（毫秒）
const UNO_GRACE = UNO_GRACE_MS;      // 兩秒規則：剩一張牌後 2 秒內出牌者可先喊，期間不能被抓
const TURN_LIMIT = 30000;            // 真人每回合時限
const MAX_TIMEOUTS = 2;              // 連續超時幾次後由電腦接手
const IDLE_AFTER_END = 10 * 60000;   // 結束後沒人操作多久關閉房間

export class Room {
  constructor(code, send, { botDelay = BOT_DELAY, unoGrace = UNO_GRACE, turnLimit = TURN_LIMIT, botReact = null } = {}) {
    this.code = code; this.send = send;
    this.botDelay = botDelay; this.unoGrace = unoGrace; this.botReact = botReact;
    this.settings = { turnLimit, fillBots: true };   // 房主可調：回合秒數（0 = 不限）、是否補電腦
    this.seats = Array.from({ length: 4 }, () => null); // { name, clientId, bot }
    this.hostId = null; this.game = null; this.timers = new Set();
    this.seq = 0; this.lastSeen = null; this.evId = 0; this.ev = null;
    this.turn = null; this.turnTimer = null; this.timeouts = [0, 0, 0, 0];
  }

  get turnLimit() { return this.settings.turnLimit; }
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
    if (!this.game || this.game.gameOver) {          // 大廳中或一局已結束：直接離座
      this.seats[seat] = null;
      if (this.hostId === clientId) this.hostId = this.seats.find((s) => s && s.clientId)?.clientId ?? null;
      if (!this.hostId) return this.close();
      if (!this.game) this.broadcastLobby();
    } else {                                           // 對局中離線：由電腦接手
      this.seats[seat] = { ...this.seats[seat], clientId: null, bot: true };
      this.game.humans.delete(seat);
      if (this.hostId === clientId) this.hostId = this.seats.find((s) => s && s.clientId)?.clientId ?? null;
      if (!this.hostId) return this.close();
      this.game.message = `${this.game.names[seat]} 離線，由電腦接手`;
      this.advance();
    }
  }

  start(clientId) {
    if (clientId !== this.hostId) return this.err(clientId, '只有房主能開始');
    if (this.started) return;
    if (this.settings.fillBots) this.seats.forEach((s, i) => { if (!s) this.seats[i] = { name: `電腦${i + 1}`, clientId: null, bot: true }; });
    else this.seats = this.seats.filter(Boolean);                        // 不補電腦：只有真人，座位依序排好（2～4 人）
    if (this.seats.length < 2) { this.seats = this.seats.concat(Array(4 - this.seats.length).fill(null)); return this.err(clientId, '至少需要 2 位玩家，或開啟「電腦補位」'); }
    const humans = this.seats.flatMap((s, i) => (s.bot ? [] : [i]));
    this.game = new UNOGame(this.seats.length, 'normal', { humans, names: this.seats.map((s) => s.name) });
    this.game.unoGraceMs = this.unoGrace;                              // 規則層與房間用同一個緩衝時間
    this.seq = 0; this.lastSeen = null; this.ev = null; this.timeouts = [0, 0, 0, 0];
    this.game.start();
    this.advance();
  }

  // 一局結束後「回到房間」：電腦與離線者離座，留下仍連線的玩家，房主可再開一局
  back(clientId) {
    if (this.seatOf(clientId) < 0) return;
    if (this.game && !this.game.gameOver) return this.err(clientId, '對局進行中');
    if (this.game) {
      this.timers.forEach(clearTimeout); this.timers.clear();
      this.game = null; this.ev = null; this.turn = null; this.turnTimer = null;
      this.seats = this.seats.map((s) => (s && s.clientId ? { name: s.name, clientId: s.clientId, bot: false } : null));
      while (this.seats.length < 4) this.seats.push(null);
      if (!this.seats.some((s) => s && s.clientId === this.hostId)) this.hostId = this.seats.find(Boolean)?.clientId ?? null;
      if (!this.hostId) return this.close();
    }
    this.broadcastLobby();
  }

  // ---- 玩家指令 ----
  play(clientId, idx, color) {
    const g = this.checkTurn(clientId); if (!g) return;
    const seat = this.seatOf(clientId), card = g.hands[seat][idx];
    if (!card) return this.err(clientId, '無效的牌');
    if (card.isWild() && !COLORS.includes(color)) return this.err(clientId, '請指定顏色');
    if (!g.playCard(seat, idx, card.isWild() ? color : null)) return this.advance();
    this.timeouts[seat] = 0;
    if (!g.gameOver && g.hands[seat].length === 1) {
      g.unoPending = seat; g.unoSince = Date.now();
      this.scheduleBotCatch(seat);
    }
    this.advance();
  }

  draw(clientId) {
    const g = this.checkTurn(clientId); if (!g) return;
    this.timeouts[this.seatOf(clientId)] = 0;
    g.playerDraw(this.seatOf(clientId));
    this.advance();
  }

  uno(clientId) {
    const g = this.game, seat = this.seatOf(clientId);
    if (!g || g.gameOver || seat < 0) return;
    const p = g.unoPending;
    if (p === null || p === undefined) return this.err(clientId, '現在不需要喊 UNO');
    g.unoPending = null;
    if (p === seat) { g.message = `${g.nameOf(seat)} 喊了 UNO！`; this.setEv('uno', seat); }
    else if (Date.now() < g.unoUntil()) {                                 // 兩秒規則：緩衝期內不能抓
      g.unoPending = p;
      return this.err(clientId, `還不能抓！${g.nameOf(p)} 有 ${this.unoGrace / 1000} 秒可以先喊`);
    }
    else { g.drawFromPile(p, 2); g.message = `${g.nameOf(seat)} 抓到 ${g.nameOf(p)} 忘喊 UNO！罰抽 2 張`; this.setEv('caught', seat); }
    this.advance();
  }

  // 有電腦在場時：超過 2 秒仍沒喊，電腦會（稍有反應時間後）抓人；全是真人時只有真人能抓
  scheduleBotCatch(seat) {
    const g = this.game, bots = this.seats.flatMap((s, i) => (s && s.bot && i !== seat ? [i] : []));
    if (!bots.length) return;
    const react = this.botReact ?? 300 + Math.random() * 900;
    this.later(this.unoGrace + react, () => {
      if (this.game !== g || g.unoPending !== seat || g.gameOver) return;
      const c = bots[Math.floor(Math.random() * bots.length)];
      g.unoPending = null; g.drawFromPile(seat, 2);
      g.message = `${g.nameOf(c)} 抓到 ${g.nameOf(seat)} 忘喊 UNO！罰抽 2 張`;
      this.setEv('caught', c);
      this.advance();
    });
  }

  emote(clientId, id) {
    const seat = this.seatOf(clientId);
    if (seat >= 0) this.seats.forEach((s) => s?.clientId && this.send(s.clientId, { t: 'emote', seat, id: String(id).slice(0, 16) }));
  }

  // ---- 內部 ----
  checkTurn(clientId) {
    const g = this.game, seat = this.seatOf(clientId);
    if (!g || g.gameOver) return null;
    if (seat >= 0 && this.seats[seat].bot) { this.err(clientId, '你已被電腦接手'); return null; }
    if (seat < 0 || g.currentPlayer !== seat) { this.err(clientId, '還沒輪到你'); return null; }
    return g;
  }

  setEv(type, seat) { this.ev = { id: ++this.evId, type, seat }; }

  advance() {
    const g = this.game;
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.timers.delete(this.turnTimer); this.turnTimer = null; }
    this.turn = null;
    if (!g.gameOver && g.isHuman(g.currentPlayer) && this.turnLimit > 0) {   // 真人回合：開始倒數（0 = 不限時）
      const turn = (this.turn = { seat: g.currentPlayer, deadline: Date.now() + this.turnLimit });
      this.turnTimer = this.later(this.turnLimit, () => this.onTurnTimeout(turn));
    }
    this.broadcastState();
    if (g.gameOver) return void this.later(IDLE_AFTER_END, () => this.close());
    if (!g.isHuman(g.currentPlayer)) {
      const seat = g.currentPlayer;
      this.later(this.botDelay, () => {
        if (g.gameOver || g.currentPlayer !== seat || g.isHuman(seat)) return;
        g.aiPlay(seat);
        this.advance();
      });
    }
  }

  onTurnTimeout(turn) {
    const g = this.game;
    if (!g || this.turn !== turn || g.gameOver || g.currentPlayer !== turn.seat) return;
    const seat = turn.seat, name = g.nameOf(seat);
    if (++this.timeouts[seat] >= MAX_TIMEOUTS) {        // 連續超時：電腦接手（人仍可觀戰）
      this.seats[seat].bot = true; g.humans.delete(seat);
      g.message = `${name} 連續超時，由電腦接手`;
    } else { g.playerDraw(seat); g.message = `${name} 超時，自動抽牌`; }
    this.advance();
  }

  // 房主調整設定（只能在大廳 / 一局結束後）
  setSettings(clientId, m) {
    if (clientId !== this.hostId) return this.err(clientId, '只有房主能調整設定');
    if (this.game && !this.game.gameOver) return this.err(clientId, '對局進行中不能調整');
    if ([0, 15000, 30000, 60000].includes(m.turnLimit)) this.settings.turnLimit = m.turnLimit;
    if (typeof m.fillBots === 'boolean') this.settings.fillBots = m.fillBots;
    if (this.game) return;                         // 結束畫面：等回到房間後再廣播
    this.broadcastLobby();
  }

  // 房主踢人（只能在大廳）
  kick(clientId, seat) {
    if (clientId !== this.hostId) return this.err(clientId, '只有房主能踢人');
    if (this.game) return this.err(clientId, '對局進行中不能踢人');
    const s = this.seats[seat];
    if (!s || !s.clientId || s.clientId === this.hostId) return;
    this.send(s.clientId, { t: 'kicked' });
    this.seats[seat] = null;
    this.broadcastLobby();
  }

  broadcastLobby() {
    const seats = this.seats.concat(Array(Math.max(0, 4 - this.seats.length)).fill(null));
    const players = seats.map((s, seat) => s && { seat, name: s.name, host: s.clientId === this.hostId });
    seats.forEach((s, seat) => s?.clientId && this.send(s.clientId, { t: 'lobby', code: this.code, players, you: seat, settings: { ...this.settings } }));
  }
  broadcastState() {
    const g = this.game;
    if (g.lastAction !== this.lastSeen) { this.lastSeen = g.lastAction; this.seq++; }   // 有新動作 → 客戶端播動畫
    const turnMs = this.turn ? Math.max(0, this.turn.deadline - Date.now()) : null;
    const unoLeft = g.unoPending != null ? Math.max(0, g.unoUntil() - Date.now()) : null;    // 剩 1 張者的緩衝剩餘毫秒
    this.seats.forEach((s, seat) => s?.clientId && this.send(s.clientId,
      { t: 'state', ...snapshotFor(g, seat), seq: this.seq, ev: this.ev, turnMs, unoLeft }));
  }
  err(clientId, msg) { this.send(clientId, { t: 'error', msg }); }
  later(ms, fn) { const h = setTimeout(() => { this.timers.delete(h); fn(); }, ms); this.timers.add(h); return h; }
  close() { this.timers.forEach(clearTimeout); this.timers.clear(); this.closed = true; this.onClose?.(); }
}
