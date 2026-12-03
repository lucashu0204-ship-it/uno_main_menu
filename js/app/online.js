// 多人連線：連線流程、大廳，以及把伺服器狀態接到既有的牌桌畫面
import { sfx } from '../audio/sfx.js';
import { CH, CW, EMOTES, H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { NetClient } from '../net/client.js';
import { NetGame } from '../net/NetGame.js';
import { P2PClient } from '../net/p2p.js';
import { askText } from '../utils/dialog.js';

export class OnlineMixin {
  leaveOnline() {
    const net = this.net;
    this.net = null; this.online = false; this.lobby = null; this.roomCode = '';
    this.connecting = false; this.resultShown = false; this.autoSort = false;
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
    const y1 = H / 2 - 200;
    this.ovBtns = [
      { cx: W / 2, cy: y1 + 215, w: 300, h: 58, text: '建立房間', style: 'solid', color: T.SHU, px: 22, cmd: () => { sfx.play('click'); this.onlineStart('create'); } },
      { cx: W / 2, cy: y1 + 283, w: 300, h: 58, text: '加入房間', style: 'solid', color: '#2b5b7e', px: 22, cmd: () => { sfx.play('click'); this.onlineStart('join'); } },
      { cx: W / 2, cy: y1 + 350, w: 180, h: 44, text: '返回', style: 'ghost', px: 18, cmd: () => { sfx.play('click'); this.leaveOnline(); this.netNotice = ''; this.modal = null; this.lockInput(200); } }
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
      case 'lobby': this.lobby = m.players; this.roomCode = m.code; if (this.screen !== 'game') this.showLobby(); break;
      case 'state': this.onNetState(m); break;
      case 'emote': {
        const e = EMOTES.find((x) => x.id === m.id);
        if (e && this.game) this.sendEmote((m.seat - this.game.seat + 4) % 4, e, null, true);
        break;
      }
      case 'error':
        sfx.play('error');
        // 伺服器拒絕操作時也要解除防連點，否則 busy 會永遠鎖住
        if (this.screen === 'game') this.busy = false;
        if (this.screen === 'game' && this.game) this.game.message = m.msg;
        else if (!this.roomCode) { this.leaveOnline(); this.netNotice = m.msg; this.showOnlineMenu(); }
        else if (!this.modal) this.showNetInfo(m.msg);
        else this.netNotice = m.msg;
        break;
    }
  }

  showLobby() {
    this.modal = 'lobby'; this.lockInput(200);
    const me = (this.lobby || []).find((p) => p && p.seat === this.mySeat);
    const host = !!(me && me.host), by = H / 2 + 198;
    this.ovBtns = [];
    if (host) this.ovBtns.push({ cx: W / 2 - 125, cy: by, w: 210, h: 54, text: '開始遊戲', style: 'solid', color: T.SHU, px: 20, cmd: () => { sfx.play('click'); if (this.net) this.net.send({ t: 'start' }); } });
    this.ovBtns.push({ cx: host ? W / 2 + 125 : W / 2, cy: by, w: 210, h: 54, text: '離開房間', style: 'ghost', px: 20, cmd: () => { sfx.play('click'); this.leaveOnline(); this.netNotice = ''; this.modal = null; this.lockInput(200); } });
  }

  showNetInfo(text) {
    this.netNotice = text; this.modal = 'netinfo'; this.lockInput(200);
    this.ovBtns = [{ cx: W / 2, cy: H / 2 + 90, w: 220, h: 50, text: this.screen === 'game' ? '返回主選單' : '知道了', style: 'solid', color: T.SHU, px: 20,
      cmd: () => { sfx.play('click'); if (this.screen === 'game') this.showMainMenu(); else { this.modal = null; this.lockInput(200); } } }];
  }

  onNetState(s) {
    let g = this.game;
    // 新的一局（從大廳開始，或上一局結束後房主再開）→ 重新進入牌桌
    const fresh = this.screen !== 'game' || !g || (g.gameOver && !s.gameOver);
    if (fresh) g = new NetGame();
    const prevColor = fresh ? null : g.currentColor;
    const sel = !fresh && this.selectedIdx !== null ? g.hands[0][this.selectedIdx] : null;
    g.apply(s);
    if (this.autoSort) g.sortHand(0);
    this.turnDeadline = !s.gameOver && g.currentPlayer === 0 && s.turnMs != null ? performance.now() + s.turnMs : 0;
    // 收到伺服器狀態 → 解除防連點（無論是否 fresh）
    if (!s.gameOver) this.busy = false;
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
    this.triggerActionAnim(act, prevColor, () => {}, start);
  }

  playNetEvent(ev, g) {
    const who = (ev.seat - g.seat + 4) % 4, me = who === 0;
    if (ev.type === 'uno') { sfx.play('uno'); this.addPopup(me ? 'UNO!' : `${g.nameOf(who)} UNO!`, T.GOLD, me ? 92 : 60); }
    else if (ev.type === 'caught') { sfx.play('uno'); this.addPopup(me ? '抓到了！' : `${g.nameOf(who)} 抓包！`, T.GOLD, 70); }
    else if (ev.type === 'penalty') { sfx.play('error'); this.addPopup(me ? '忘喊 UNO！' : `${g.nameOf(who)} 忘喊 UNO`, T.SHU, 60); }
  }

  onlinePlay(idx, color) {
    const pos = this.handPos[idx] || [W / 2 - CW / 2, 540];
    this.pendingStart = [pos[0] + CW / 2, pos[1] + CH / 2];   // 動畫從被點的那張牌飛出
    this.selectedIdx = null;
    this.busy = true; // 防連點：等伺服器回傳 state / error 再解開
    if (this.net) this.net.send({ t: 'play', idx, color });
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