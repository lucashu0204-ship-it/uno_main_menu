// 一個房間 = 可連續多局的 UNO（打完可「回到房間」再戰）。與網路層無關：用 send(clientId, msg) 回傳訊息，方便測試。
import { DEFAULT_RULES, UNOGame, UNO_GRACE_MS } from '../js/game/UNOGame.js';
import { snapshotFor } from '../js/game/view.js';
import { scoreRound } from '../js/game/scoring.js';
import { ruleSummary } from '../js/config/rules.js';
import { avatarId } from '../js/config/profile.js';
import { frameId } from '../js/config/achievements.js';

const COLORS = ['red', 'yellow', 'green', 'blue'];
const BOT_DELAY = 900;               // 電腦出牌間隔（毫秒）
const UNO_GRACE = UNO_GRACE_MS;      // 兩秒規則：剩一張牌後 2 秒內出牌者可先喊，期間不能被抓
const TURN_LIMIT = 30000;            // 真人每回合時限
const MAX_TIMEOUTS = 2;              // 連續超時幾次後由電腦接手
const IDLE_AFTER_END = 10 * 60000;   // 結束後沒人操作多久關閉房間
const AWAY_GRACE = 60000;            // 大廳中斷線：座位保留多久
const EMPTY_CLOSE = 120000;          // 所有真人都斷線後，房間保留多久（期間仍可重連）
const NEXT_GAME_DELAY = 8000;        // 連續對戰：一場結束後幾毫秒自動開下一場
const newToken = () => Array.from({ length: 12 }, () => Math.floor(Math.random() * 36).toString(36)).join('');

export class Room {
  constructor(code, send, { botDelay = BOT_DELAY, unoGrace = UNO_GRACE, turnLimit = TURN_LIMIT, botReact = null, awayGrace = AWAY_GRACE, emptyClose = EMPTY_CLOSE, nextGameDelay = NEXT_GAME_DELAY, jumpDelay = 1100 } = {}) {
    this.code = code; this.send = send;
    this.botDelay = botDelay; this.unoGrace = unoGrace; this.botReact = botReact;
    this.awayGrace = awayGrace; this.emptyClose = emptyClose; this.nextGameDelay = nextGameDelay; this.jumpDelay = jumpDelay; this.jumpTop = null;
    this.settings = { turnLimit, fillBots: true, games: 1, rules: { ...DEFAULT_RULES } };   // 房主可調：回合秒數（0 = 不限）、是否補電腦、連續幾場（1～5）
    this.seats = Array.from({ length: 4 }, () => null); // { name, clientId, bot }
    this.hostId = null; this.game = null; this.timers = new Set();
    this.seq = 0; this.lastSeen = null; this.evId = 0; this.ev = null;
    this.turn = null; this.turnTimer = null; this.timeouts = [0, 0, 0, 0];
    this.series = null; this.round = null; this.nextAt = 0; this.nextTimer = null; this.idleTimer = null; this.emptyTimer = null;
    this.board = new Map(); this.threwAt = [];        // 房間排行榜（房間關閉就清空）
  }

  get turnLimit() { return this.settings.turnLimit; }
  get started() { return !!this.game; }
  seatOf(clientId) { return this.seats.findIndex((s) => s && s.clientId === clientId); }
  humanCount() { return this.seats.filter((s) => s && !s.bot).length; }

  join(clientId, name, title, avatar, frame) {
    if (this.started) return this.err(clientId, '遊戲已開始');
    const seat = this.seats.findIndex((s) => !s);
    if (seat < 0) return this.err(clientId, '房間已滿');
    this.seats[seat] = { name: String(name || `玩家${seat + 1}`).slice(0, 12), clientId, bot: false, token: newToken(), title: String(title || '').slice(0, 8), avatar: avatarId(avatar), frame: frameId(frame) };
    if (!this.hostId) this.hostId = clientId;
    this.send(clientId, { t: 'joined', code: this.code, seat, token: this.seats[seat].token });
    this.checkEmpty();
    this.broadcastLobby();
  }

  // 玩家「主動離開」（按離開房間）：座位交給電腦或釋出，不能再重連
  leave(clientId) {
    const seat = this.seatOf(clientId);
    if (seat < 0) return;
    const inSeries = this.series && !this.series.over;
    if (!this.game || (this.game.gameOver && !inSeries)) {   // 大廳中或整場已結束：直接離座
      this.seats[seat] = null;
      this.reassignHost(clientId);
      if (!this.hostId) return this.afterEmpty();
      if (!this.game) this.broadcastLobby();
    } else {                                           // 對局中（或連續對戰的場間）離開：由電腦接手
      this.seats[seat] = { name: this.seats[seat].name, clientId: null, bot: true };
      this.game.humans.delete(seat);
      this.reassignHost(clientId);
      if (!this.hostId) return this.afterEmpty();
      if (!this.game.gameOver) { this.game.message = `${this.game.names[seat]} 離線，由電腦接手`; this.advance(); }
      else this.broadcastState();
    }
    this.checkEmpty();
  }

  reassignHost(leftId) {
    if (this.hostId === leftId) this.hostId = this.seats.find((s) => s && s.clientId)?.clientId ?? null;
  }

  // 沒有任何連線中的真人：還有人斷線（可能重連）就先留著一段時間，否則立刻關閉
  afterEmpty() {
    if (this.seats.some((s) => s && s.away)) this.checkEmpty(); else this.close();
  }
  checkEmpty() {
    const connected = this.seats.some((s) => s && s.clientId && !s.bot) || this.seats.some((s) => s && s.clientId);
    if (connected) { if (this.emptyTimer) { clearTimeout(this.emptyTimer); this.timers.delete(this.emptyTimer); this.emptyTimer = null; } return; }
    if (!this.emptyTimer) this.emptyTimer = this.later(this.emptyClose, () => this.close());
  }

  // 連線中斷（不是主動離開）：座位和遊戲進度都保留，期間由電腦代打；憑 token 可重連回原座位
  disconnect(clientId) {
    const seat = this.seatOf(clientId);
    if (seat < 0) return;
    const s = this.seats[seat], g = this.game;
    if (s.bot) { s.clientId = null; this.reassignHost(clientId); return this.afterEmpty(); }   // 已被電腦接手的座位：不必保留
    s.clientId = null; s.away = true;
    this.reassignHost(clientId);
    if (!g) {                                            // 大廳：保留座位一段時間
      s.awayTimer = this.later(this.awayGrace, () => {
        if (!this.game && this.seats[seat] === s && s.away) { this.seats[seat] = null; if (!this.game) this.broadcastLobby(); this.afterEmptyCheck(); }
      });
      this.broadcastLobby();
    } else {
      g.humans.delete(seat);
      if (!g.gameOver) { g.message = `${g.names[seat]} 連線中斷，電腦暫時代打`; this.advance(); }
      else this.broadcastState();
    }
    if (!this.hostId) this.afterEmpty(); else this.checkEmpty();
  }
  afterEmptyCheck() { if (!this.seats.some((s) => s)) this.close(); else this.checkEmpty(); }

  // 重連：用 join 時拿到的 token 取回原座位
  rejoin(clientId, token) {
    if (this.closed) return this.send(clientId, { t: 'error', code: 'rejoin', msg: '無法重連：房間已關閉' });
    const seat = token ? this.seats.findIndex((s) => s && s.token && s.token === token) : -1;
    if (seat < 0) return this.send(clientId, { t: 'error', code: 'rejoin', msg: '無法重連：座位已釋出或房間已結束' });
    const s = this.seats[seat], old = s.clientId, g = this.game;
    if (s.awayTimer) { clearTimeout(s.awayTimer); this.timers.delete(s.awayTimer); s.awayTimer = null; }
    if (old && old !== clientId) this.send(old, { t: 'replaced' });        // 舊連線其實還在（例如半斷線）：通知它被取代
    s.clientId = clientId; s.away = false;
    if (!this.hostId) this.hostId = clientId;
    this.send(clientId, { t: 'joined', code: this.code, seat, token: s.token, resumed: true });
    this.checkEmpty();
    if (g) {
      s.bot = false; this.timeouts[seat] = 0;
      if (!g.gameOver || (this.series && !this.series.over)) g.humans.add(seat);
      g.message = `${g.names[seat]} 已重新連線`;
      if (!g.gameOver) this.advance(); else this.broadcastState();
    } else this.broadcastLobby();
  }

  start(clientId) {
    if (clientId !== this.hostId) return this.err(clientId, '只有房主能開始');
    if (this.started) return;
    if (this.settings.fillBots) this.seats.forEach((s, i) => { if (!s) this.seats[i] = { name: `電腦${i + 1}`, clientId: null, bot: true }; });
    else this.seats = this.seats.filter(Boolean);                        // 不補電腦：只有真人，座位依序排好（2～4 人）
    if (this.seats.length < 2) { this.seats = this.seats.concat(Array(4 - this.seats.length).fill(null)); return this.err(clientId, '至少需要 2 位玩家，或開啟「電腦補位」'); }
    this.seats.forEach((s) => { if (s && s.awayTimer) { clearTimeout(s.awayTimer); this.timers.delete(s.awayTimer); s.awayTimer = null; } });   // 開局後座位保留到重連為止
    const humans = this.seats.flatMap((s, i) => (s.bot || s.away ? [] : [i]));                 // 離線者先由電腦代打，重連後再換回真人
    this.game = new UNOGame(this.seats.length, 'normal', { humans, names: this.seats.map((s) => s.name), rules: { ...this.settings.rules } });
    this.game.unoGraceMs = this.unoGrace;                              // 規則層與房間用同一個緩衝時間
    this.seq = 0; this.lastSeen = null; this.ev = null; this.timeouts = [0, 0, 0, 0];
    this.series = { total: this.settings.games, played: 0, wins: this.seats.map(() => 0), points: this.seats.map(() => 0), over: false, champion: -1 };
    this.round = null; this.clearSeriesTimers();
    this.game.start();
    if (ruleSummary(this.settings.rules)) this.game.message = `遊戲開始！房規：${ruleSummary(this.settings.rules)}`;
    this.advance();
  }

  clearSeriesTimers() {
    for (const k of ['nextTimer', 'idleTimer']) if (this[k]) { clearTimeout(this[k]); this.timers.delete(this[k]); this[k] = null; }
    this.nextAt = 0;
  }

  // 一場結束：結算（贏家拿到其他人剩牌的點數）、累計勝場與分數；還有下一場就倒數後自動開始
  onGameOver() {
    const g = this.game;
    if (g._settled) return;
    g._settled = true;
    this.round = scoreRound(g);
    this.seats.forEach((s, i) => {
      if (!s) return;
      const key = s.bot ? `bot:${s.name}` : s.token;
      const e = this.board.get(key) || { name: s.name, bot: !!s.bot, games: 0, wins: 0, points: 0 };
      e.games++;
      if (i === g.winner) { e.wins++; e.points += this.round.points; }
      this.board.set(key, e);
    });
    const sr = this.series;
    if (sr) {
      sr.played++; sr.wins[g.winner]++; sr.points[g.winner] += this.round.points;
      if (sr.played >= sr.total) {
        sr.over = true;
        const order = sr.wins.map((w, i) => i).sort((a, b) => (sr.wins[b] - sr.wins[a]) || (sr.points[b] - sr.points[a]) || (a === g.winner ? -1 : b === g.winner ? 1 : a - b));
        sr.champion = order[0];
      }
    }
    if (!sr || sr.over) { this.idleTimer = this.later(IDLE_AFTER_END, () => this.close()); return; }
    const wait = Math.round(this.nextGameDelay * (this.settings.rules.fast ? 0.5 : 1));
    this.nextAt = Date.now() + wait;
    this.nextTimer = this.later(wait, () => this.startNext());
  }

  // 房主按「馬上開始」：不用等倒數，立刻開下一場（只有房主能按）
  skipWait(clientId) {
    if (clientId !== this.hostId) return this.err(clientId, '只有房主可以立刻開始下一場');
    const sr = this.series;
    if (!this.game || !this.game.gameOver || !sr || sr.over || !this.nextTimer) return;
    clearTimeout(this.nextTimer); this.timers.delete(this.nextTimer);
    this.startNext();
  }

  startNext() {
    const sr = this.series;
    this.nextTimer = null; this.nextAt = 0;
    if (!this.game || !this.game.gameOver || !sr || sr.over || this.closed) return;
    if (!this.seats.some((s) => s && s.clientId)) return this.afterEmpty();
    const humans = this.seats.flatMap((s, i) => (s && !s.bot && !s.away && s.clientId ? [i] : []));
    this.game = new UNOGame(this.seats.length, 'normal', { humans, names: this.seats.map((s) => s.name), rules: { ...this.settings.rules } });
    this.game.unoGraceMs = this.unoGrace;
    this.lastSeen = null; this.ev = null; this.round = null;
    this.seats.forEach((s, i) => { if (s && !s.bot) this.timeouts[i] = 0; });
    this.game.start();
    if (ruleSummary(this.settings.rules)) this.game.message = `遊戲開始！房規：${ruleSummary(this.settings.rules)}`;
    this.advance();
  }

  // 一局結束後「回到房間」：電腦與離線者離座，留下仍連線的玩家，房主可再開一局
  back(clientId) {
    if (this.seatOf(clientId) < 0) return;
    if (this.game && !this.game.gameOver) return this.err(clientId, '對局進行中');
    if (this.series && !this.series.over) return this.err(clientId, '連續對戰進行中');
    if (this.game) {
      this.timers.forEach(clearTimeout); this.timers.clear();
      this.series = null; this.round = null; this.nextAt = 0; this.nextTimer = null; this.idleTimer = null; this.emptyTimer = null;
      this.game = null; this.ev = null; this.turn = null; this.turnTimer = null;
      this.seats = this.seats.map((s) => (s && s.clientId ? { name: s.name, clientId: s.clientId, bot: false, token: s.token || newToken(), title: s.title || '', avatar: s.avatar || '', frame: s.frame || '' } : null));
      while (this.seats.length < 4) this.seats.push(null);
      if (!this.seats.some((s) => s && s.clientId === this.hostId)) this.hostId = this.seats.find(Boolean)?.clientId ?? null;
      if (!this.hostId) return this.afterEmpty();
    }
    this.checkEmpty();
    this.broadcastLobby();
  }

  // ---- 玩家指令 ----
  play(clientId, idx, color, target) {
    const g = this.checkTurn(clientId); if (!g) return;
    const seat = this.seatOf(clientId), card = g.hands[seat][idx];
    if (!card) return this.err(clientId, '無效的牌');
    if (card.isWild() && !COLORS.includes(color)) return this.err(clientId, '請指定顏色');
    if (!g.playCard(seat, idx, card.isWild() ? color : null, target)) return this.advance();
    this.afterPlay(seat);
  }

  // 出牌（含搶出）之後的共同處理
  afterPlay(seat) {
    const g = this.game;
    this.timeouts[seat] = 0;
    if (!g.gameOver && g.hands[seat].length === 1) {
      g.unoPending = seat; g.unoSince = Date.now();
      this.scheduleBotCatch(seat);
    }
    this.advance();
  }

  // 搶出：不用等輪到自己；先送到伺服器的人搶到
  jump(clientId, idx, target) {
    const g = this.game, seat = this.seatOf(clientId);
    if (!g || g.gameOver || seat < 0 || !g.humans.has(seat)) return;
    if (!g.jumpIn(seat, idx, target)) return this.err(clientId, '慢了一步，搶不到了');
    this.afterPlay(seat);
  }

  // 電腦也會搶出，但故意慢一點，讓真人有機會先搶
  scheduleBotJump() {
    const g = this.game;
    if (!g || !g.rules.jumpIn || g.gameOver) return;
    const top = g.topCard();
    if (this.jumpTop === top) return;
    this.jumpTop = top;
    for (let seat = 0; seat < this.seats.length; seat++) {
      if (g.isHuman(seat) || seat === g.currentPlayer || !g.hands[seat].some((c) => g.canJumpIn(seat, c)) || Math.random() > 0.6) continue;
      this.later(this.jumpDelay + Math.random() * this.jumpDelay, () => {
        if (g !== this.game || g.gameOver || g.topCard() !== top || g.isHuman(seat)) return;
        const i = g.hands[seat].findIndex((c) => g.canJumpIn(seat, c));
        if (i >= 0 && g.jumpIn(seat, i)) this.afterPlay(seat);
      });
      break;
    }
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

  boardFor(token) {
    return [...this.board].map(([key, e]) => ({ ...e, me: key === token })).sort((a, b) => b.wins - a.wins || b.points - a.points).slice(0, 8);
  }

  throwItem(clientId, to, item) {
    const from = this.seatOf(clientId);
    if (from < 0 || !this.game || this.game.gameOver || !Number.isInteger(to) || to === from || !this.seats[to]) return;
    if (!['flower', 'tomato', 'tea'].includes(item) || Date.now() - (this.threwAt[from] || 0) < 2500) return;
    this.threwAt[from] = Date.now();
    this.seats.forEach((s) => s?.clientId && this.send(s.clientId, { t: 'throw', from, to, item }));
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
    if (g.gameOver) this.onGameOver();
    this.broadcastState();
    if (g.gameOver) return;
    this.scheduleBotJump();
    if (!g.isHuman(g.currentPlayer)) {
      const seat = g.currentPlayer;
      this.later(this.botDelay * (g.rules.fast ? 0.45 : 1), () => {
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
    } else {
      g.playerDraw(seat);
      if (g.currentPlayer === seat && g.drawnCard) g.playerDraw(seat);       // 超時：抽到能出的牌也視為不出
      g.message = `${name} 超時，自動抽牌`;
    }
    this.advance();
  }

  // 房主調整設定（只能在大廳 / 一局結束後）
  setSettings(clientId, m) {
    if (clientId !== this.hostId) return this.err(clientId, '只有房主能調整設定');
    if (this.game && !this.game.gameOver) return this.err(clientId, '對局進行中不能調整');
    if (this.series && !this.series.over) return this.err(clientId, '連續對戰進行中不能調整');
    if ([0, 15000, 30000, 60000].includes(m.turnLimit)) this.settings.turnLimit = m.turnLimit;
    if (typeof m.fillBots === 'boolean') this.settings.fillBots = m.fillBots;
    if ([1, 2, 3, 4, 5].includes(m.games)) this.settings.games = m.games;
    if (m.rules && typeof m.rules === 'object') {                        // 進階選項（房規）：只接受認得的開關
      const next = { ...this.settings.rules };
      for (const k of Object.keys(DEFAULT_RULES)) if (typeof m.rules[k] === 'boolean') next[k] = m.rules[k];
      this.settings.rules = next;
    }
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
    const players = seats.map((s, seat) => s && { seat, name: s.name, host: !!s.clientId && s.clientId === this.hostId, away: !!s.away, title: s.title || '', avatar: s.avatar || '', frame: s.frame || '' });
    seats.forEach((s, seat) => s?.clientId && this.send(s.clientId, { t: 'lobby', board: this.boardFor(s.token), code: this.code, players, you: seat, settings: { ...this.settings } }));
  }
  broadcastState() {
    const g = this.game;
    if (g.lastAction !== this.lastSeen) { this.lastSeen = g.lastAction; this.seq++; }   // 有新動作 → 客戶端播動畫
    const turnMs = this.turn ? Math.max(0, this.turn.deadline - Date.now()) : null;
    const unoLeft = g.unoPending != null ? Math.max(0, g.unoUntil() - Date.now()) : null;    // 剩 1 張者的緩衝剩餘毫秒
    const sr = this.series && { total: this.series.total, played: this.series.played, wins: this.series.wins, points: this.series.points, over: this.series.over, champion: this.series.champion };
    const nextMs = this.nextAt ? Math.max(0, this.nextAt - Date.now()) : null;
    const away = this.seats.map((s) => !!(s && s.away));
    this.seats.forEach((s, seat) => s?.clientId && this.send(s.clientId,
      { t: 'state', ...snapshotFor(g, seat), board: g.gameOver ? this.boardFor(s.token) : undefined, seq: this.seq, ev: this.ev, turnMs, unoLeft, series: sr, round: g.gameOver ? this.round : null, nextMs, away, isHost: s.clientId === this.hostId, titles: this.seats.map((x) => (x && !x.bot && x.title) || ''), avatars: this.seats.map((x) => (x && !x.bot && x.avatar) || ''), frames: this.seats.map((x) => (x && !x.bot && x.frame) || '') }));
  }
  err(clientId, msg) { this.send(clientId, { t: 'error', msg }); }
  later(ms, fn) { const h = setTimeout(() => { this.timers.delete(h); fn(); }, ms); this.timers.add(h); return h; }
  close() { this.timers.forEach(clearTimeout); this.timers.clear(); this.closed = true; this.onClose?.(); }
}
