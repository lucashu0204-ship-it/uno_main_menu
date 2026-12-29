import { equipped } from '../config/progress.js';
// 多人連線：連線流程、大廳，以及把伺服器狀態接到既有的牌桌畫面
import { sfx } from '../audio/sfx.js';
import { CH, CW, EMOTES, H } from '../config/constants.js';
import { EDGE, W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { NetClient } from '../net/client.js';
import { NetGame } from '../net/NetGame.js';
import { seatGeo } from '../render/lobbyUI.js';
import { P2PClient } from '../net/p2p.js';
import { copyText } from '../utils/clipboard.js';
import { askText, showCodeSheet } from '../utils/dialog.js';
import { ctx } from '../core/canvas.js';
import { rrect, text2 } from '../render/primitives.js';
import { UI_FONT } from '../config/constants.js';
import { recordMatch, recordRound } from '../config/stats.js';
import { RULE_LIST } from '../config/rules.js';
import { HIDDEN_EMOTES } from '../config/achievements.js';
import { PROFILE, setProfileName } from '../config/profile.js';

const SESSION_KEY = 'uno_session';
const RECONNECT_MAX = 32;                       // 約 2 分鐘內持續嘗試（切去回訊息再回來也接得上）

export class OnlineMixin {
  initNet() {
    this.session = null; this.reconnect = null; this.netKind = '';
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.checkNetAlive(); });
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('online', () => this.checkNetAlive());
  }

  // ---- 斷線重連 ----
  saveSession() {
    const s = this.session;
    if (!s || s.host) return;                                    // P2P 房主的房間就在自己的瀏覽器裡，無法重連
    try { localStorage.setItem(SESSION_KEY, JSON.stringify({ code: s.code, token: s.token, ws: s.ws, t: Date.now() })); } catch { /* 無儲存空間 */ }
  }
  clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch { /* 無儲存空間 */ } }
  loadSavedSession() {
    try {
      const v = JSON.parse(localStorage.getItem(SESSION_KEY));
      if (v && v.code && v.token && Date.now() - v.t < 20 * 60000 && !!v.ws === !!window.UNO_SERVER) return v;
    } catch { /* 沒有或壞掉的紀錄 */ }
    return null;
  }
  canResume() { const s = this.session; return !!(s && s.token && !s.host && this.online); }
  seriesActive() { const sr = this.game && this.game.series; return !!(sr && !sr.over); }

  beginReconnect() {
    this.reconnect = { tries: 0, t0: performance.now(), timer: null, busy: false, joinTimer: null };
    this.scheduleReconnect(0);
  }
  scheduleReconnect(delay) {
    const r = this.reconnect;
    if (!r) return;
    if (r.timer) clearTimeout(r.timer);
    const d = delay === undefined ? Math.min(1000 * Math.max(r.tries, 1), 4000) : delay;
    r.timer = setTimeout(() => this.attemptReconnect(), d);
  }
  stopReconnect() {
    const r = this.reconnect;
    if (r) { if (r.timer) clearTimeout(r.timer); if (r.joinTimer) clearTimeout(r.joinTimer); }
    this.reconnect = null;
  }
  giveUpReconnect(msg) {
    this.stopReconnect();
    this.leaveOnline();
    this.showNetInfo(msg);
  }
  async attemptReconnect() {
    const r = this.reconnect, s = this.session;
    if (!r || !s || r.busy) return;
    r.timer = null;
    if (++r.tries > RECONNECT_MAX) return this.giveUpReconnect('無法重新連線，請回到主選單重新加入房間');
    r.busy = true;
    const Client = s.ws ? NetClient : P2PClient;
    const net = new Client(
      (m) => { if (this.net === net) this.onNetMessage(m); },
      () => { if (this.net === net) this.onNetClose(); },
      { host: false, code: s.code }
    );
    this.net = net;
    try { await net.connect(); } catch (e) {
      r.busy = false;
      if (this.net !== net) return;
      this.net = null;
      if (e && e.message === '找不到房間') return this.giveUpReconnect('房間已關閉（房主已離開）');
      return this.scheduleReconnect();
    }
    r.busy = false;
    if (this.net !== net || this.reconnect !== r) return;
    net.send({ t: 'rejoin', code: s.code, token: s.token });
    r.joinTimer = setTimeout(() => {                             // 送出後一直沒回應：當作這次失敗，重來
      if (this.reconnect !== r || this.net !== net) return;
      this.net = null; try { net.close(); } catch { /* 忽略 */ }
      this.scheduleReconnect();
    }, 8000);
  }
  // 手機從背景切回來、或網路恢復時：連線若已死就立刻重連
  checkNetAlive() {
    if (!this.canResume()) return;
    if (this.reconnect) { if (!this.reconnect.busy) this.scheduleReconnect(0); return; }
    const net = this.net;
    if (net && net.isOpen && !net.isOpen()) { this.net = null; try { net.close(); } catch { /* 忽略 */ } this.onNetClose(); }
  }
  // 從「多人連線」選單回到上次的房間（例如瀏覽器被系統關掉後重開）
  onlineResume(saved) {
    this.leaveOnline();
    this.online = true; this.netKind = 'join';
    this.session = { code: saved.code, token: saved.token, ws: !!saved.ws, host: false };
    this.netNotice = '重新連線中…';
    this.beginReconnect();
    this.showOnlineMenu();
  }
  drawNetBanner(now) {
    const r = this.reconnect;
    if (!r || this.modal === 'online') return;
    const y = this.screen === 'game' ? 98 : 36;
    rrect(ctx, W / 2 - 250, y - 20, W / 2 + 250, y + 62, 20, 'rgba(20,16,12,0.94)', T.SHU, 2);
    ctx.strokeStyle = T.GOLD; ctx.lineWidth = 3; ctx.beginPath();
    ctx.arc(W / 2 - 218, y, 9, now / 220, now / 220 + Math.PI * 1.4); ctx.stroke();
    text2(ctx, W / 2 + 12, y, `連線中斷，重新連線中…（第 ${Math.max(1, r.tries)} 次）`, 17, T.PAPER, null, 'center', UI_FONT, 'normal');
    text2(ctx, W / 2, y + 36, '座位保留中，對局先由電腦代打', 17, T.GOLD, null, 'center', UI_FONT, 'normal');
  }

  leaveOnline() {
    const net = this.net;
    this.stopReconnect(); this.session = null; this.clearSession(); this.rulesOpen = false;
    this.net = null; this.online = false; this.lobby = null; this.roomCode = '';
    this.connecting = false; this.resultShown = false; this.autoSort = false; this.seatT = {}; this.toast = null;
    this.resetNetHealth(); this.boardOpen = false; this.board = [];
    if (net) { net.send({ t: 'leave' }); net.close(); }
  }

  // 取過名字就直接用；還沒取過（或還是預設的「玩家」）每次建立 / 加入前都提示一次，可以留空跳過
  async getPlayerName() {
    if (PROFILE.name && PROFILE.name !== '玩家') return PROFILE.name;
    const v = await askText({ title: '可以先取個名字喔', placeholder: '最多 12 字，留空就用「玩家」', initial: '', maxLength: 12, okText: '繼續' });
    if (v === null) return null;
    if (!v.trim()) return '玩家';                   // 跳過：不存檔，下次仍會提示
    setProfileName(v);
    return PROFILE.name;
  }

  showOnlineMenu() {
    this.modal = 'online'; this.lockInput(200);
    this.ovBtns = [
      { cx: W / 2 - 220, cy: 335, w: 400, h: 290, style: 'invisible', disabled: this.connecting || !!this.reconnect, cmd: () => { sfx.play('click'); this.onlineStart('create'); } },
      { cx: W / 2 + 220, cy: 335, w: 400, h: 290, style: 'invisible', disabled: this.connecting || !!this.reconnect, cmd: () => { sfx.play('click'); this.onlineStart('join'); } },
      { cx: W / 2, cy: 640, w: 200, h: 52, text: '返回', style: 'ghost', px: 20, cmd: () => { sfx.play('click'); this.leaveOnline(); this.netNotice = ''; this.modal = null; this.lockInput(200); } }
    ];
    const saved = !this.online && !this.connecting ? this.loadSavedSession() : null;
    if (saved) this.ovBtns.push({ cx: W / 2, cy: 592, w: 380, h: 40, text: `重新連回房間 ${saved.code}`, style: 'solid', color: '#2b6e58', px: 17, cmd: () => { sfx.play('click'); this.onlineResume(saved); } });
  }

  async onlineStart(kind) {
    try { await this.onlineStartInner(kind); } catch (e) {
      this.leaveOnline(); this.netNotice = `發生錯誤：${(e && e.message) || e}`; this.showOnlineMenu();
    }
  }

  async onlineStartInner(kind) {
    if (this.connecting) return;
    const name = await this.getPlayerName();
    if (name === null) return;
    let code = '';
    if (kind === 'join') {
      const v = await askText({ title: '請輸入房間代碼', placeholder: '4 個英文字母', maxLength: 4, uppercase: true, okText: '加入' });
      if (!v) return;
      code = v.trim().toUpperCase();
    }
    this.leaveOnline();
    this.online = true; this.connecting = true; this.netKind = kind;
    this.netNotice = window.UNO_SERVER ? '連線中…（伺服器休眠時首次連線約需 1 分鐘）' : '連線中…';
    this.showOnlineMenu();
    // 有設定 window.UNO_SERVER 才走自架伺服器；預設是無伺服器的 P2P（房主執行房間）
    const Client = window.UNO_SERVER ? NetClient : P2PClient;
    const net = (this.net = new Client(
      (m) => { if (this.net === net) this.onNetMessage(m); },
      () => { if (this.net === net) this.onNetClose(); },
      { host: kind === 'create', code }
    ));
    try { await net.connect(); } catch (e) {
      if (this.net !== net) return;
      this.net = null; this.online = false; this.connecting = false;
      this.netNotice = e.message; this.showOnlineMenu(); return;
    }
    if (this.net !== net) return;
    this.connecting = false; this.netNotice = '';
    const title = this.myTitle();
    const avatar = PROFILE.avatar, frame = equipped().frame;
    net.send(kind === 'create' ? { t: 'create', name, title, avatar, frame } : { t: 'join', code, name, title, avatar, frame });
  }

  onNetMessage(m) {
    switch (m.t) {
      case 'joined':
        this.roomCode = m.code; this.mySeat = m.seat; this.netNotice = '';
        if (m.token) { this.session = { code: m.code, token: m.token, ws: !!window.UNO_SERVER, host: this.netKind === 'create' && !window.UNO_SERVER }; this.saveSession(); }
        if (m.resumed) { this.stopReconnect(); this.toast = { text: '已重新連線', t0: performance.now() }; if (this.modal === 'online') this.modal = null; }
        break;
      case 'replaced': this.leaveOnline(); this.showNetInfo('你已在別處重新連線，這裡已離開房間'); break;
      case 'lobby':
        this.seatT = this.seatT || {};
        m.players.forEach((p, i) => { if (p && !(this.lobby && this.lobby[i] && this.lobby[i].name === p.name)) this.seatT[i] = performance.now(); });
        this.board = m.board || []; this.lobby = m.players; this.roomCode = m.code; this.settings = m.settings || this.settings;
        if (m.you != null) this.mySeat = m.you; if (this.screen !== 'game') this.showLobby(); break;
      case 'state': {
        const before = this.game && this.game.away;
        if (m.board) this.board = m.board;
        if (!m.gameOver) this.boardOpen = false;
        this.onNetState(m);
        if (this.game) this.notePresence(before, this.game);
        break;
      }
      case 'pong': this.onPong(m.at); break;
      case 'throw': if (this.game && this.screen === 'game') this.addThrow(this.game.slotOf(m.from), this.game.slotOf(m.to), m.item); break;
      case 'kicked': this.leaveOnline(); this.showNetInfo('你已被房主移出房間'); break;
      case 'emote': {
        const e = EMOTES.find((x) => x.id === m.id) || HIDDEN_EMOTES.find((x) => x.id === m.id);
        if (e && this.game) this.sendEmote(this.game.slotOf(m.seat), e, null, true);
        break;
      }
      case 'error':
        if (m.code === 'rejoin') { this.giveUpReconnect(m.msg); break; }
        sfx.play('error');
        if (this.screen === 'game' && this.game) this.game.message = m.msg;
        else if (!this.roomCode) { this.leaveOnline(); this.netNotice = m.msg; this.showOnlineMenu(); }
        else if (!this.modal) this.showNetInfo(m.msg);
        else this.netNotice = m.msg;
        break;
    }
  }

  showLobby() {
    if (this.modal === 'confirmQuit') return;                       // 正在確認要不要離開：別蓋掉
    if (this.modal !== 'lobby') this.lockInput(200);                // 已在大廳時（人數更新）不要再鎖輸入
    this.modal = 'lobby';
    const lobby = this.lobby || [];
    const me = lobby.find((p) => p && p.seat === this.mySeat);
    const host = !!(me && me.host), by = 668;
    const st = this.settings || { turnLimit: 30000, fillBots: true, games: 1 };
    const games = st.games || 1;
    const humans = lobby.filter(Boolean).length;
    this.ovBtns = [
      { cx: W / 2 - 100, cy: 230, w: 180, h: 64, text: '複製代碼', style: 'ghost', px: 22, gesture: true, cmd: () => { sfx.play('click'); this.copyRoomCode(); } },
      { cx: W / 2 + 100, cy: 230, w: 180, h: 64, text: '分享邀請', style: 'ghost', px: 22, gesture: true, cmd: () => { sfx.play('click'); this.shareRoom(); } },
    ];
    if (host) {
      const order = [30000, 60000, 0, 15000];
      const next = order[(order.indexOf(st.turnLimit) + 1) % order.length];
      this.ovBtns.push(
        { cx: W / 2 - 255, cy: 536, w: 240, h: 64, text: `回合時限：${st.turnLimit ? st.turnLimit / 1000 + ' 秒' : '不限時'}`, style: 'ghost', px: 16, cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'settings', turnLimit: next }); } },
        { cx: W / 2, cy: 536, w: 240, h: 64, text: `電腦補位：${st.fillBots ? '開' : '關'}`, style: 'ghost', px: 16, cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'settings', fillBots: !st.fillBots }); } },
        { cx: W / 2 + 255, cy: 536, w: 240, h: 64, text: `連續對戰：${games} 場`, style: games > 1 ? 'solid' : 'ghost', color: '#2b6e58', px: 16, cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'settings', games: (games % 5) + 1 }); } },
      );
      lobby.forEach((p, i) => {                       // 踢人：座位卡右上角
        if (!p || p.host) return;
        const g = seatGeo(i);
        this.ovBtns.push({ cx: g.x2 - 44, cy: g.y1 + 26, w: 70, h: 38, style: 'invisible', cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'kick', seat: i }); } });
      });
      this.ovBtns.push({ cx: W / 2 - 150, cy: by, w: 270, h: 60, text: '開始遊戲', style: 'solid', color: T.SHU, px: 26, disabled: !st.fillBots && humans < 2, hint: '至少需要 2 位玩家，或開啟「電腦補位」', cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'start' }); } });
    }
    this.ovBtns.push({ cx: host ? W / 2 + 150 : W / 2, cy: by, w: 200, h: 52, text: '離開房間', style: 'ghost', px: 20, cmd: () => { sfx.play('click'); this.askLeave(() => { this.leaveOnline(); this.netNotice = ''; this.modal = null; this.lockInput(200); }); } });
    this.ovBtns.push({ cx: W - 130 - EDGE, cy: 62, w: 196, h: 54, text: '進階選項', style: 'ghost', px: 20, cmd: () => { sfx.play('click'); this.rulesOpen = true; this.showLobby(); } });
    this.ovBtns.push({ cx: 130 + EDGE, cy: 62, w: 196, h: 54, text: '排行榜', style: 'ghost', px: 20, cmd: () => this.openBoard() });
    if (this.rulesOpen) this.buildRuleBtns(host, st.rules || {});
    if (this.boardOpen) this.ovBtns = [this.closeBoardBtn()];
  }

  // 複製：誠實回報結果；自動複製失敗時改開「可選取代碼」的視窗
  async copyRoomCode() {
    const code = this.roomCode, ok = await copyText(code);
    if (ok) this.toast = { text: `已複製代碼 ${code}`, t0: performance.now() };
    else { this.toast = { text: '無法自動複製，請在視窗中複製', t0: performance.now() }; showCodeSheet(code); }
  }

  // 分享房間代碼文字，不附網址
  async shareRoom() {
    const code = this.roomCode, text = `UNO 和風版 房間代碼：${code}\n（遊戲 → 多人連線 → 加入房間，輸入代碼）`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try { await navigator.share({ title: 'UNO 和風版', text }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }          // 使用者取消就算了；其他錯誤改用複製
    }
    const ok = await copyText(text);
    if (ok) this.toast = { text: `已複製邀請文字（代碼 ${code}）`, t0: performance.now() };
    else { this.toast = { text: '無法自動複製，請在視窗中複製', t0: performance.now() }; showCodeSheet(code); }
  }

  showNetInfo(text) {
    this.netNotice = text; this.modal = 'netinfo'; this.lockInput(200);
    this.ovBtns = [{ cx: W / 2, cy: H / 2 + 92, w: 230, h: 52, text: this.screen === 'game' ? '返回主選單' : '知道了', style: 'solid', color: T.SHU, px: 21,
      cmd: () => { sfx.play('click'); if (this.screen === 'game') this.showMainMenu(); else { this.modal = null; this.lockInput(200); } } }];
  }

  onNetState(s) {
    let g = this.game;
    // 新的一局（從大廳開始，或上一局結束後房主再開）→ 重新進入牌桌
    const fresh = this.screen !== 'game' || !g || (g.gameOver && !s.gameOver);
    if (fresh) g = new NetGame();
    const prevColor = fresh ? null : g.currentColor;
    const sel = !fresh && this.selectedIdx !== null ? g.hands[0][this.selectedIdx] : null;
    const handKey = () => g.hands[0].map((c) => c.color + c.value).join();
    const keyBefore = fresh ? '' : handKey();
    g.apply(s);
    this.nextAt = s.nextMs != null ? performance.now() + s.nextMs : 0;
    const myDraw = !fresh && s.seq !== this.lastSeq && s.lastAction && s.lastAction.kind === 'draw' && s.lastAction.player === s.seat;
    if (this.autoSort && !myDraw) g.sortHand(0);   // 自己抽牌：等動畫播完再理牌
    if (!fresh && this.modal === 'color' && handKey() !== keyBefore) { this.modal = null; this.ovBtns = []; this.selectedIdx = null; }
    if (!fresh && this.modal === 'swap' && handKey() !== keyBefore) { this.modal = null; this.ovBtns = []; this.selectedIdx = null; }   // 選色時手牌被改動 → 取消，避免選到錯的牌
    this.turnDeadline = !s.gameOver && g.currentPlayer === 0 && s.turnMs != null ? performance.now() + s.turnMs : 0;
    if (fresh) {
      this.clearGameTimers();
      this.game = g; this.screen = 'game'; this.modal = null; this.busy = false;
      this.selectedIdx = null; this.anims = []; this.popups = []; this.parts = []; this.ovBtns = []; this.rulesOpen = false; this.roundUnlocks = [];
      this.holdTop = false; this.ovColor = null; this.ovHide = null; this.pendingStart = null;
      this.emoteMenuOpen = false; this.emotes = []; this.resultShown = false; this.autoSort = false;
      this.lastSeq = s.seq; this.lastEv = s.ev ? s.ev.id : 0;
      this.turnDeadline = !s.gameOver && g.currentPlayer === 0 && s.turnMs != null ? performance.now() + s.turnMs : 0;
      this.setupGameButtons(); this.lockInput(240);
      if (!g.gameOver && [0, 1, 2, 3].every((p) => (g.absent && g.absent[p]) || g.hands[p].length >= 7)) this.startIntro();   // 中途重連不播
    } else {
      if (s.seq !== this.lastSeq) { this.lastSeq = s.seq; this.playNetAction(g.lastAction, prevColor); }
      if (s.ev && s.ev.id !== this.lastEv) { this.lastEv = s.ev.id; this.playNetEvent(s.ev, g); }
      if (sel) { const c = g.hands[0][this.selectedIdx]; if (!c || c.color !== sel.color || c.value !== sel.value) this.selectedIdx = null; }
    }
    if (g.gameOver && !this.resultShown) {
      this.resultShown = true; this.busy = true; this.turnDeadline = 0;
      this.aiTimer = setTimeout(() => this.showResult(), 750 * this.pace());   // 等最後一張牌的動畫播完
    }
  }

  // 伺服器回報的出牌 / 抽牌 → 播放和單機相同的動畫
  playNetAction(act, prevColor) {
    if (!act) return;
    let start = null;
    if (act.kind === 'play' && act.player === 0) start = this.pendingStart || [W / 2, 600];
    if (act.kind === 'play') this.pendingStart = null;
    const done = () => { if (act.kind === 'draw' && act.player === 0 && this.autoSort && this.game) { this.game.sortHand(0); this.selectedIdx = null; } };
    this.triggerActionAnim(act, prevColor, done, start);
  }

  playNetEvent(ev, g) {
    const who = g.slotOf(ev.seat), me = who === 0;
    if (ev.type === 'uno') { sfx.play('uno'); this.addPopup(me ? 'UNO!' : `${g.nameOf(who)} UNO!`, T.GOLD, me ? 92 : 60); }
    else if (ev.type === 'caught') { sfx.play('uno'); this.addPopup(me ? '抓到了！' : `${g.nameOf(who)} 抓包！`, T.GOLD, 70); }
    else if (ev.type === 'penalty') { sfx.play('error'); this.addPopup(me ? '忘喊 UNO！' : `${g.nameOf(who)} 忘喊 UNO`, T.SHU, 60); }
  }

  onlinePlay(idx, color, target = null, jump = false) {
    // 本機手牌可能已「理牌」，順序和伺服器不同：用牌面找出伺服器端的索引再送出
    const g = this.game, card = g.hands[0][idx];
    const sIdx = card ? g.serverHand.findIndex((c) => c.color === card.color && c.value === card.value) : -1;
    if (sIdx < 0) return;
    const pos = this.handPos[idx] || [W / 2 - CW / 2, 540];
    this.pendingStart = [pos[0] + CW / 2, pos[1] + CH / 2];   // 動畫從被點的那張牌飛出
    this.selectedIdx = null;
    const serverTarget = target == null ? null : g.serverIdx(target);       // 畫面位置 → 伺服器座位
    if (this.net) this.net.send(jump ? { t: 'jump', idx: sIdx, target: serverTarget } : { t: 'play', idx: sIdx, color, target: serverTarget });
  }

  // 結算畫面「回到房間」：回到大廳等房主再開一局
  onlineBackToLobby() {
    if (!this.net) { this.showNetInfo('房主已離開，房間已關閉'); return; }
    this.clearGameTimers();
    this.screen = 'mode'; this.modal = null; this.selectedIdx = null; this.ovBtns = [];
    this.anims = []; this.popups = []; this.parts = []; this.game = null;
    this.resultShown = false; this.autoSort = false; this.turnDeadline = 0;
    this.buildModeButtons();
    this.net.send({ t: 'back' });
  }

  // 大廳「進階選項」：房規開關（只有房主能改，其他人只能看）
  buildRuleBtns(host, rules) {
    const on = (k) => (k === 'stack' ? rules[k] !== false : !!rules[k]);
    this.ovBtns = [
      ...RULE_LIST.map((r, i) => ({ cx: W / 2 + (i % 2 ? 275 : -275), cy: 156 + Math.floor(i / 2) * 104, w: 480, h: 54, text: `${r.label}：${on(r.key) ? '開' : '關'}`, style: on(r.key) ? 'solid' : 'ghost', color: '#2b6e58', px: 21, disabled: !host, hint: '只有房主可以調整', cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'settings', rules: { [r.key]: !on(r.key) } }); } })),
      { cx: W / 2, cy: 600, w: 220, h: 56, text: '完成', style: 'solid', color: T.SHU, px: 23, cmd: () => { sfx.play('click'); this.rulesOpen = false; this.showLobby(); } }
    ];
  }

  onNetClose() {
    this.net = null; this.connecting = false;
    if (this.reconnect) { if (!this.reconnect.busy) this.scheduleReconnect(); return; }       // 重連中的連線又斷了：稍後再試
    const finished = this.modal === 'result' && !this.seriesActive();                         // 整場已結束：不需要重連
    if (this.canResume() && !finished) { this.beginReconnect(); return; }
    this.online = false;
    if (finished) return;
    this.showNetInfo('與伺服器的連線中斷');
  }

  // 多人結算：把這一場記進戰績（每場只記一次）；連續對戰整場結束時另外記一次整場結果
  recordOnlineResult() {
    const g = this.game;
    if (!g || this.recordedGame === g) return;
    this.recordedGame = g;
    const won = g.winner === 0;
    recordRound('online', won, won && g.round ? g.round.points : 0);
    if (g.series && g.series.over && g.series.total > 1) recordMatch('online', g.series.champion === 0);
  }
  seriesResultView() {
    const g = this.game;
    return this.online && g && g.gameOver && g.series && g.series.total > 1 ? g.series : null;
  }
}
