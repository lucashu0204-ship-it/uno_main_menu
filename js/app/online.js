// 多人連線：連線流程、大廳，以及把伺服器狀態接到既有的牌桌畫面
import { sfx } from '../audio/sfx.js';
import { EMOTES, H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { NetClient } from '../net/client.js';
import { NetGame } from '../net/NetGame.js';
import { P2PClient } from '../net/p2p.js';

export class OnlineMixin {
  leaveOnline() {
    const net = this.net;
    this.net = null; this.online = false; this.lobby = null; this.roomCode = '';
    this.connecting = false; this.resultShown = false; this.autoSort = false;
    if (net) { net.send({ t: 'leave' }); net.close(); }
  }

  getPlayerName() {
    let saved = '';
    try { saved = localStorage.getItem('uno_name') || ''; } catch { /* 無儲存空間 */ }
    const v = window.prompt('請輸入你的暱稱（最多 12 字）', saved);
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
    if (this.connecting) return;
    const name = this.getPlayerName();
    if (name === null) return;
    let code = '';
    if (kind === 'join') {
      const v = window.prompt('請輸入 4 碼房間代碼', '');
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
        if (this.screen === 'game' && this.game) this.game.message = m.msg;
        else if (!this.roomCode) { this.leaveOnline(); this.netNotice = m.msg; this.showOnlineMenu(); }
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
    const first = this.screen !== 'game';
    const g = first ? new NetGame() : this.game;
    const topKey = () => `${g.topCard().color}/${g.topCard().value}`;
    const before = first ? null : topKey();
    const sel = !first && this.selectedIdx !== null ? g.hands[0][this.selectedIdx] : null;
    g.apply(s);
    if (this.autoSort) g.sortHand(0);
    if (first) {
      this.clearGameTimers();
      this.game = g; this.screen = 'game'; this.modal = null; this.busy = false;
      this.selectedIdx = null; this.anims = []; this.popups = []; this.parts = []; this.ovBtns = [];
      this.emoteMenuOpen = false; this.emotes = []; this.resultShown = false; this.autoSort = false;
      this.setupGameButtons(); this.lockInput(240);
    } else {
      if (before !== topKey()) sfx.play('play');
      if (sel) { const c = g.hands[0][this.selectedIdx]; if (!c || c.color !== sel.color || c.value !== sel.value) this.selectedIdx = null; }
    }
    if (g.gameOver && !this.resultShown) {
      this.resultShown = true; this.busy = true;
      this.aiTimer = setTimeout(() => this.showResult(), 450);
    }
  }

  onlinePlay(idx, color) {
    this.selectedIdx = null;
    if (this.net) this.net.send({ t: 'play', idx, color });
  }

  onNetClose() {
    this.net = null; this.online = false; this.connecting = false;
    if (this.modal === 'result') return;
    this.showNetInfo('與伺服器的連線中斷');
  }
}
