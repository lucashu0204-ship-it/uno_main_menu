// 多人連線：連線流程、大廳，以及把伺服器狀態接到既有的牌桌畫面
import { sfx } from '../audio/sfx.js';
import { CH, CW, EMOTES, H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { NetClient } from '../net/client.js';
import { NetGame } from '../net/NetGame.js';
import { seatGeo } from '../render/lobbyUI.js';
import { P2PClient } from '../net/p2p.js';
import { copyText } from '../utils/clipboard.js';
import { askText, showCodeSheet } from '../utils/dialog.js';

export class OnlineMixin {
  leaveOnline() {
    const net = this.net;
    this.net = null; this.online = false; this.lobby = null; this.roomCode = '';
    this.connecting = false; this.resultShown = false; this.autoSort = false; this.seatT = {}; this.toast = null;
    if (net) { net.send({ t: 'leave' }); net.close(); }
  }

  async getPlayerName() {
    let saved = '';
    try { saved = localStorage.getItem('uno_name') || ''; } catch { /* 無儲存空間 */ }
    const v = await askText({ title: '請輸入你的暱稱', placeholder: '最多 12 字', initial: saved, maxLength: 12 });
    if (v === null) return null;
    const name = v.trim().slice(0, 12) || '玩家';
    try { localStorage.setItem('uno_name', name); } catch { /* 無儲存空間 */ }
    return name;
  }

  showOnlineMenu() {
    this.modal = 'online'; this.lockInput(200);
    this.ovBtns = [
      { cx: W / 2 - 220, cy: 335, w: 400, h: 290, style: 'invisible', disabled: this.connecting, cmd: () => { sfx.play('click'); this.onlineStart('create'); } },
      { cx: W / 2 + 220, cy: 335, w: 400, h: 290, style: 'invisible', disabled: this.connecting, cmd: () => { sfx.play('click'); this.onlineStart('join'); } },
      { cx: W / 2, cy: 640, w: 200, h: 52, text: '返回', style: 'ghost', px: 20, cmd: () => { sfx.play('click'); this.leaveOnline(); this.netNotice = ''; this.modal = null; this.lockInput(200); } }
    ];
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
    this.online = true; this.connecting = true;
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
    net.send(kind === 'create' ? { t: 'create', name } : { t: 'join', code, name });
  }

  onNetMessage(m) {
    switch (m.t) {
      case 'joined': this.roomCode = m.code; this.mySeat = m.seat; this.netNotice = ''; break;
      case 'lobby':
        this.seatT = this.seatT || {};
        m.players.forEach((p, i) => { if (p && !(this.lobby && this.lobby[i] && this.lobby[i].name === p.name)) this.seatT[i] = performance.now(); });
        this.lobby = m.players; this.roomCode = m.code; this.settings = m.settings || this.settings;
        if (m.you != null) this.mySeat = m.you; if (this.screen !== 'game') this.showLobby(); break;
      case 'state': this.onNetState(m); break;
      case 'kicked': this.leaveOnline(); this.showNetInfo('你已被房主移出房間'); break;
      case 'emote': {
        const e = EMOTES.find((x) => x.id === m.id);
        if (e && this.game) this.sendEmote(this.game.slotOf(m.seat), e, null, true);
        break;
      }
      case 'error':
        sfx.play('error');
        if (this.screen === 'game' && this.game) this.game.message = m.msg;
        else if (!this.roomCode) { this.leaveOnline(); this.netNotice = m.msg; this.showOnlineMenu(); }
        else if (!this.modal) this.showNetInfo(m.msg);
        else this.netNotice = m.msg;
        break;
    }
  }

  showLobby() {
    if (this.modal !== 'lobby') this.lockInput(200);                // 已在大廳時（人數更新）不要再鎖輸入
    this.modal = 'lobby';
    const lobby = this.lobby || [];
    const me = lobby.find((p) => p && p.seat === this.mySeat);
    const host = !!(me && me.host), by = 668;
    const st = this.settings || { turnLimit: 30000, fillBots: true };
    const humans = lobby.filter(Boolean).length;
    this.ovBtns = [
      { cx: W / 2 - 100, cy: 230, w: 180, h: 64, text: '複製代碼', style: 'ghost', px: 22, gesture: true, cmd: () => { sfx.play('click'); this.copyRoomCode(); } },
      { cx: W / 2 + 100, cy: 230, w: 180, h: 64, text: '分享邀請', style: 'ghost', px: 22, gesture: true, cmd: () => { sfx.play('click'); this.shareRoom(); } },
    ];
    if (host) {
      const order = [30000, 60000, 0, 15000];
      const next = order[(order.indexOf(st.turnLimit) + 1) % order.length];
      this.ovBtns.push(
        { cx: W / 2 - 135, cy: 536, w: 250, h: 64, text: `回合時限：${st.turnLimit ? st.turnLimit / 1000 + ' 秒' : '不限時'}`, style: 'ghost', px: 16, cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'settings', turnLimit: next }); } },
        { cx: W / 2 + 135, cy: 536, w: 250, h: 64, text: `電腦補位：${st.fillBots ? '開' : '關'}`, style: 'ghost', px: 16, cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'settings', fillBots: !st.fillBots }); } },
      );
      lobby.forEach((p, i) => {                       // 踢人：座位卡右上角
        if (!p || p.host) return;
        const g = seatGeo(i);
        this.ovBtns.push({ cx: g.x2 - 44, cy: g.y1 + 26, w: 70, h: 38, style: 'invisible', cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'kick', seat: i }); } });
      });
      this.ovBtns.push({ cx: W / 2 - 150, cy: by, w: 270, h: 60, text: '開始遊戲', style: 'solid', color: T.SHU, px: 26, disabled: !st.fillBots && humans < 2, hint: '至少需要 2 位玩家，或開啟「電腦補位」', cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'start' }); } });
    }
    this.ovBtns.push({ cx: host ? W / 2 + 150 : W / 2, cy: by, w: 200, h: 52, text: '離開房間', style: 'ghost', px: 20, cmd: () => { sfx.play('click'); this.leaveOnline(); this.netNotice = ''; this.modal = null; this.lockInput(200); } });
  }

  // 複製：誠實回報結果；自動複製失敗時改開「可選取代碼」的視窗
  async copyRoomCode() {
    const code = this.roomCode, ok = await copyText(code);
    if (ok) this.toast = { text: `已複製代碼 ${code}`, t0: performance.now() };
    else { this.toast = { text: '無法自動複製，請在視窗中複製', t0: performance.now() }; showCodeSheet(code); }
  }

  // 分享：只分享「代碼」文字（不帶網址欄位，否則 LINE 等 App 會只取網址、丟掉代碼）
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
    const myDraw = !fresh && s.seq !== this.lastSeq && s.lastAction && s.lastAction.kind === 'draw' && s.lastAction.player === s.seat;
    if (this.autoSort && !myDraw) g.sortHand(0);   // 自己抽牌：等動畫播完再理牌
    if (!fresh && this.modal === 'color' && handKey() !== keyBefore) { this.modal = null; this.ovBtns = []; this.selectedIdx = null; }   // 選色時手牌被改動 → 取消，避免選到錯的牌
    this.turnDeadline = !s.gameOver && g.currentPlayer === 0 && s.turnMs != null ? performance.now() + s.turnMs : 0;
    if (fresh) {
      this.clearGameTimers();
      this.game = g; this.screen = 'game'; this.modal = null; this.busy = false;
      this.selectedIdx = null; this.anims = []; this.popups = []; this.parts = []; this.ovBtns = [];
      this.holdTop = false; this.ovColor = null; this.ovHide = null; this.pendingStart = null;
      this.emoteMenuOpen = false; this.emotes = []; this.resultShown = false; this.autoSort = false;
      this.lastSeq = s.seq; this.lastEv = s.ev ? s.ev.id : 0;
      this.turnDeadline = !s.gameOver && g.currentPlayer === 0 && s.turnMs != null ? performance.now() + s.turnMs : 0;
      this.setupGameButtons(); this.lockInput(240);
    } else {
      if (s.seq !== this.lastSeq) { this.lastSeq = s.seq; this.playNetAction(g.lastAction, prevColor); }
      if (s.ev && s.ev.id !== this.lastEv) { this.lastEv = s.ev.id; this.playNetEvent(s.ev, g); }
      if (sel) { const c = g.hands[0][this.selectedIdx]; if (!c || c.color !== sel.color || c.value !== sel.value) this.selectedIdx = null; }
    }
    if (g.gameOver && !this.resultShown) {
      this.resultShown = true; this.busy = true; this.turnDeadline = 0;
      this.aiTimer = setTimeout(() => this.showResult(), 750);   // 等最後一張牌的動畫播完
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

  onlinePlay(idx, color) {
    // 本機手牌可能已「理牌」，順序和伺服器不同：用牌面找出伺服器端的索引再送出
    const g = this.game, card = g.hands[0][idx];
    const sIdx = card ? g.serverHand.findIndex((c) => c.color === card.color && c.value === card.value) : -1;
    if (sIdx < 0) return;
    const pos = this.handPos[idx] || [W / 2 - CW / 2, 540];
    this.pendingStart = [pos[0] + CW / 2, pos[1] + CH / 2];   // 動畫從被點的那張牌飛出
    this.selectedIdx = null;
    if (this.net) this.net.send({ t: 'play', idx: sIdx, color });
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

  onNetClose() {
    this.net = null; this.online = false; this.connecting = false;
    if (this.modal === 'result') return;
    this.showNetInfo('與伺服器的連線中斷');
  }
}
