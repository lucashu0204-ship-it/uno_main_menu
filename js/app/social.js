// 多人體驗：連線健康度、斷線通知、丟東西特效、房間排行榜
import { sfx } from '../audio/sfx.js';
import { A } from '../config/access.js';
import { PANEL_H, PANEL_W, TITLE_FONT, UI_FONT } from '../config/constants.js';
import { EDGE, W, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { sakura } from '../render/menuScene.js';
import { rrect, text2 } from '../render/primitives.js';

const ITEMS = [['flower', '花'], ['tomato', '番茄'], ['tea', '茶']];
const FLY = 620, SPLAT = 900, THROW_CD = 3000;

function drawItem(id, x, y, r) {
  if (id === 'flower') return sakura(ctx, x, y, r * 1.2, '#f4a6bd', '#c73e36');
  if (id === 'tomato') {
    ctx.fillStyle = '#e0453a'; ctx.beginPath(); ctx.arc(x, y + r * 0.1, r, 0, Math.PI * 2); ctx.fill();
    sakura(ctx, x, y - r * 0.8, r * 0.6, '#5a9a3c', '#3f7a2a');
    return;
  }
  ctx.fillStyle = '#e9e0cc'; ctx.beginPath(); ctx.arc(x, y - r * 0.2, r, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#6f8f3a'; ctx.beginPath(); ctx.ellipse(x, y - r * 0.2, r, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
}

const seatPos = (slot) => (slot === 0 ? [W / 2, 560] : getOppPos()[slot]);
const pickerCell = (slot, i) => { const [cx, cy] = getOppPos()[slot]; return [cx + (i - 1) * 78, cy + PANEL_H / 2 + 48]; };

export class SocialMixin {
  initSocial() { this.throws = []; this.pick = null; this.throwAt = 0; this.resetNetHealth(); this.board = []; this.boardOpen = false; }
  resetNetHealth() { this.pingSent = 0; this.pingWait = 0; this.pongSeen = false; this.rtt = null; this.notice = null; this.lastFrame = 0; }

  // ---- 心跳：偵測「看起來還連著、其實已經斷了」的連線 ----
  netTick(now) {
    const gap = now - (this.lastFrame || now);
    this.lastFrame = now;
    if (!this.online || !this.net || !this.roomCode || this.reconnect) { this.pingWait = 0; return; }
    if (gap > 5000) this.pingWait = 0;                       // 剛從背景回來：重新計時
    if (this.pingWait && this.pongSeen && now - this.pingWait > 10000 && this.canResume()) {
      const net = this.net;
      this.net = null; this.pingWait = 0;
      try { net.close(); } catch { /* 忽略 */ }
      this.onNetClose();
      return;
    }
    if (now - this.pingSent > 4000) { this.pingSent = now; if (!this.pingWait) this.pingWait = now; this.net.send({ t: 'ping', at: now }); }
  }
  onPong(at) { this.pongSeen = true; this.pingWait = 0; this.rtt = Math.max(0, Math.round(performance.now() - at)); }

  notePresence(before, g) {
    for (let p = 1; p < 4; p++) {
      const was = !!(before && before[p]), is = !!(g.away && g.away[p]);
      if (was !== is) this.notice = { text: is ? `${g.nameOf(p)} 斷線了，先由電腦代打` : `${g.nameOf(p)} 回來了`, t0: performance.now() };
    }
  }

  // ---- 丟東西 ----
  handleThrowTap(mx, my) {
    const g = this.game;
    if (!A.fx || !g || this.screen !== 'game' || this.modal || g.gameOver || this.emoteMenuOpen || g.difficulty === 'tutorial') return false;
    if (this.pick) {
      const i = ITEMS.findIndex((_, k) => { const [x, y] = pickerCell(this.pick.slot, k); return Math.abs(mx - x) <= 39 && Math.abs(my - y) <= 39; });
      const { slot } = this.pick;
      this.pick = null;
      if (i >= 0) { this.throwItem(slot, ITEMS[i][0]); return true; }
    }
    const pos = getOppPos();
    const slot = [1, 2, 3].find((p) => !(g.absent && g.absent[p]) && Math.abs(mx - pos[p][0]) <= PANEL_W / 2 && Math.abs(my - pos[p][1]) <= PANEL_H / 2);
    if (!slot) return false;
    sfx.play('click');
    this.pick = { slot, t0: performance.now() };
    return true;
  }

  throwItem(slot, item) {
    const now = performance.now();
    if (now - this.throwAt < THROW_CD) { this.notice = { text: '丟太快了，等一下', t0: now }; return; }
    this.throwAt = now;
    if (this.online) { if (this.net) this.net.send({ t: 'throw', to: this.game.serverIdx(slot), item }); } else this.addThrow(0, slot, item);
  }

  addThrow(from, to, item) {
    if (!A.fx || !ITEMS.some(([id]) => id === item)) return;
    this.throws.push({ from, to, item, t0: performance.now(), hit: false });
    sfx.play('play');
  }

  drawSocial(now) {
    this.netTick(now);
    const g = this.screen === 'game' ? this.game : null;
    if (!g) { this.pick = null; this.throws.length = 0; }
    if (g && this.online && this.rtt != null && !this.reconnect) {   // 連線訊號
      const color = this.rtt < 150 ? '#6fd08c' : this.rtt < 400 ? '#f4d35e' : '#f06a5e';
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(EDGE + 130, 86, 7, 0, Math.PI * 2); ctx.fill();
      text2(ctx, EDGE + 144, 87, `${this.rtt} ms`, 17, T.PAPER, T.INK, 'left', UI_FONT, 'normal');
    }
    if (g && this.pick && !this.modal && now - this.pick.t0 < 4000 && !g.gameOver) {
      ITEMS.forEach(([id, label], i) => {
        const [x, y] = pickerCell(this.pick.slot, i);
        rrect(ctx, x - 36, y - 36, x + 36, y + 36, 14, T.WOOD, T.GOLD, 2.5);
        drawItem(id, x, y - 8, 17);
        text2(ctx, x, y + 23, label, 16, T.PAPER, null);
      });
    } else this.pick = null;

    this.throws = this.throws.filter((t) => {
      const age = now - t.t0, a = seatPos(t.from), b = seatPos(t.to);
      if (age < FLY) {
        const k = age / FLY;
        ctx.save(); ctx.translate(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - 130 * Math.sin(Math.PI * k)); ctx.rotate(k * 9);
        drawItem(t.item, 0, 0, 22); ctx.restore();
        return true;
      }
      if (!t.hit) { t.hit = true; sfx.play(t.item === 'flower' ? 'emote' : 'draw'); }
      const k = (age - FLY) / SPLAT;
      if (k >= 1) return false;
      ctx.save(); ctx.globalAlpha = 1 - k;
      const color = { flower: '#f4a6bd', tomato: '#e0453a', tea: '#9bbf5a' }[t.item];
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6, d = 16 + 62 * Math.sqrt(k), x = b[0] + Math.cos(ang) * d, y = b[1] + Math.sin(ang) * d * 0.7 + 40 * k * k;
        if (t.item === 'flower') sakura(ctx, x, y, 13, color, '#c73e36');
        else { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, i % 2 ? 7 : 12, 0, Math.PI * 2); ctx.fill(); }
      }
      if (t.item !== 'flower') { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(b[0], b[1], 44, 30, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      return true;
    });

    if (this.notice && now - this.notice.t0 < 2800) {
      rrect(ctx, W / 2 - 220, 222, W / 2 + 220, 262, 20, 'rgba(20,16,12,0.94)', T.GOLD, 2);
      text2(ctx, W / 2, 242, this.notice.text, 21, T.PAPER, null, 'center', UI_FONT, 'normal');
    }
  }

  // ---- 房間排行榜 ----
  openBoard() { sfx.play('click'); this.boardOpen = true; if (this.modal === 'lobby') this.showLobby(); else this.buildResultBtns(); }
  closeBoardBtn() {
    return { cx: W / 2, cy: 640, w: 220, h: 60, text: '關閉', style: 'solid', color: T.SHU, px: 24, cmd: () => { sfx.play('click'); this.boardOpen = false; if (this.modal === 'lobby') this.showLobby(); else this.buildResultBtns(); } };
  }
  drawBoard() {
    const x = W / 2 - 430;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, W, 720);
    rrect(ctx, x, 30, x + 860, 690, 20, T.WOOD, T.GOLD, 3);
    text2(ctx, W / 2, 84, '房間排行榜', 40, T.GOLD, null, 'center', TITLE_FONT);
    [['玩家', 110, 'left'], ['場數', 500], ['勝場', 620], ['得分', 750]].forEach(([s, dx, align]) => text2(ctx, x + dx, 134, s, 21, T.MUTED, null, align || 'center', UI_FONT, 'normal'));
    if (!this.board.length) text2(ctx, W / 2, 330, '打完第一場就會出現排名', 26, T.PAPER, null, 'center', UI_FONT, 'normal');
    this.board.slice(0, 8).forEach((r, i) => {
      const y = 180 + i * 52;
      if (r.me) rrect(ctx, x + 20, y - 24, x + 840, y + 24, 10, '#4a3810', null);
      text2(ctx, x + 60, y, String(i + 1), 26, i === 0 ? T.GOLD : T.PAPER, null);
      text2(ctx, x + 110, y, `${r.name}${r.bot ? '（電腦）' : r.me ? '（你）' : ''}`, 26, i === 0 ? T.GOLD : T.PAPER, null, 'left');
      [[r.games, 500], [r.wins, 620], [r.points, 750]].forEach(([v, dx]) => text2(ctx, x + dx, y, String(v), 26, T.PAPER, null));
    });
    text2(ctx, W / 2, 586, '依勝場、得分排序。房間關閉後清空。', 19, T.MUTED, null, 'center', UI_FONT, 'normal');
  }
}
