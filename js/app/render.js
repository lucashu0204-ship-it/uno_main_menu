// 主迴圈與各畫面繪製
import { drawAmbient } from '../render/ambient.js';
import { sfx } from '../audio/sfx.js';
import { CH, COLOR_HEX, CW, DIFF_FULL, DIFF_LABEL, DRAGON_GOLD, FH, FW, H, PANEL_H, PANEL_W, TABLE_CH, TABLE_CW, TITLE_FONT, UI_FONT, ZH_COLOR } from '../config/constants.js';
import { W, getDiscC, getDrawC, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { Card } from '../game/Card.js';
import { drawBack, drawCard } from '../render/cards.js';
import { rrect, text2 } from '../render/primitives.js';
import { drawTable, drawWashiBg } from '../render/table.js';
import { blend, easeOutBack, easeOutCubic } from '../utils/math.js';

export class RenderMixin {
  loop() {
    const now = performance.now();
    ctx.clearRect(0, 0, W, H);
    drawWashiBg(ctx);
    drawAmbient(ctx, now);

    if (this.screen === "menu") this.renderMenu();
    else if (this.screen === "mode") this.renderMode();
    else if (this.screen === "game") this.renderGame(now);

    this.anims = this.anims.filter(a => {
      if (now < a.t0) return true;
      const t = (now - a.t0) / a.dur;
      if (t >= 1) { if (a.done) a.done(); return false; }
      const e = easeOutCubic(t);
      const nx = a.start[0] + (a.end[0] - a.start[0]) * e;
      const ny = a.start[1] + (a.end[1] - a.start[1]) * e - 36 * Math.sin(Math.PI * t);
      if (a.card) drawCard(ctx, nx - FW / 2, ny - FH / 2, FW, FH, a.card);
      else drawBack(ctx, nx - FW / 2, ny - FH / 2, FW, FH);
      return true;
    });

    this.popups = this.popups.filter(p => {
      const t = (now - p.t0) / p.dur;
      if (t >= 1) return false;
      const s = easeOutBack(Math.min(t / 0.25, 1));
      const fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
      const y = 250 - 26 * easeOutCubic(t);
      text2(ctx, W / 2, y, p.text, p.px * Math.max(s, 0.2), blend(T.LACQUER, p.color, fade), blend(T.LACQUER, T.INK, fade), "center", TITLE_FONT);
      return true;
    });

    if (this.modal) this.renderModal(now);
    requestAnimationFrame(() => this.loop());
  }

  drawButton(b) {
    const x1 = b.cx - b.w / 2, y1 = b.cy - b.h / 2, x2 = b.cx + b.w / 2, y2 = b.cy + b.h / 2;
    if (b.shape === "circle") {
      ctx.fillStyle = b.color; ctx.strokeStyle = T.PAPER; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(b.cx, b.cy, b.w / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return;
    }
    if (b.style === "card") {
      rrect(ctx, x1 + 4, y1 + 8, x2 + 4, y2 + 8, 14, "#080706", null);
      rrect(ctx, x1, y1, x2, y2, 14, blend(T.WOOD, T.INK, 0.25), T.GOLD_DARK, 2);
      rrect(ctx, x1 + 8, y1 + 8, x2 - 8, y2 - 8, 10, null, blend(T.GOLD, T.WOOD, 0.5), 1);
      rrect(ctx, x1 + 28, y1 + 22, x2 - 28, y1 + 28, 3, b.color, null);
      if (b.badge) {
        rrect(ctx, x2 - 114, y1 + 42, x2 - 22, y1 + 70, 6, "#3d1e1c", T.SHU, 1);
        text2(ctx, x2 - 68, y1 + 56, b.badge, 14, "#f4acb7", null);
      }
      text2(ctx, b.cx, b.cy - 12, b.text, b.px, T.PAPER, null);
      if (b.sub) {
        const lines = String(b.sub).split("\n");
        lines.forEach((line, i) => {
          text2(ctx, b.cx, b.cy + 36 + i * 22, line, 16, T.MUTED, null, "center", UI_FONT, "normal");
        });
      }
      return;
    }
    let fill = b.color || T.SHU, line = T.GOLD_DARK, fg = T.PAPER;
    if (b.disabled) { fill = blend(fill, T.INK, 0.65); line = blend(fill, T.GOLD, 0.15); fg = "#6e6559"; }
    else if (b.style === "ghost") { fill = T.WOOD; line = T.GOLD_DARK; }
    rrect(ctx, x1, y1, x2, y2, 9, fill, line, 1.8);
    if (b.text) text2(ctx, b.cx, b.cy, b.text, b.px || 18, fg, null);
  }

  renderMenu() {
    const ex = W * 0.70, ey = 360;
    const lx = W * 0.30, ly = 195;
    ctx.fillStyle = blend(T.TATAMI, T.GOLD, 0.12); ctx.strokeStyle = blend(T.GOLD, T.TATAMI, 0.4); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ex, ey, 245, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const fan = [
      [new Card("green", "Reverse"), -210, 38], [new Card("blue", "2"), 210, 38],
      [new Card("yellow", "7"), -105, 8], [new Card("red", "Skip"), 105, 8],
      [new Card("black", "Wild+4"), 0, 0]
    ];
    for (const [c, dx, dy] of fan) drawCard(ctx, ex + dx - 70, ey + dy - 100, 140, 200, c);
    ctx.fillStyle = T.LACQUER_IN; ctx.strokeStyle = T.GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(lx, ly, 138, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = T.SHU; ctx.strokeStyle = T.GOLD_DARK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(lx, ly, 127, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text2(ctx, lx, ly, "UNO", 96, "#f4d35e", "#3b0a10", "center", TITLE_FONT);
    text2(ctx, lx, 355, "和風茶室版 v4.0.0", 26, T.PAPER, null);
    text2(ctx, lx, 390, "多人連線完整版 · 可安裝手機版", 16, T.MUTED, null, "center", UI_FONT, "normal");
    this.btns.forEach(b => this.drawButton(b));
  }

  renderMode() {
    drawTable(ctx);
    ctx.fillStyle = T.WOOD; ctx.fillRect(0, 0, W, 62);
    ctx.strokeStyle = T.GOLD_DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 61); ctx.lineTo(W, 61); ctx.stroke();
    text2(ctx, 26, 31, "UNO", 32, "#f4d35e", "#3b0a10", "left", TITLE_FONT);
    text2(ctx, W / 2, 142, "選擇遊戲模式", 44, T.PAPER, T.INK);
    text2(ctx, W / 2, 192, "單機模式點擊後可選擇三檔難度", 18, T.MUTED, null, "center", UI_FONT, "normal");
    this.btns.forEach(b => this.drawButton(b));
  }

  renderGame(now) {
    const g = this.game;
    drawTable(ctx);
    ctx.fillStyle = T.WOOD; ctx.fillRect(0, 0, W, 62);
    ctx.strokeStyle = T.GOLD_DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 61); ctx.lineTo(W, 61); ctx.stroke();
    text2(ctx, 24, 31, "UNO", 32, "#f4d35e", "#3b0a10", "left", TITLE_FONT);
    const color = this.ovColor || g.currentColor;
    const hexColor = COLOR_HEX[color] || "#ffffff";
    text2(ctx, 130, 31, "目前顏色", 16, T.MUTED, null, "left", UI_FONT, "normal");
    ctx.fillStyle = hexColor; ctx.strokeStyle = T.GOLD; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(236, 31, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const dtxt = g.direction === 1 ? "順時針 →" : "逆時針 ←";
    text2(ctx, 266, 31, dtxt, 16, T.MUTED, null, "left", UI_FONT, "normal");

    const diffLabel = DIFF_LABEL[g.difficulty] || "普通";
    let tt = "", tc = T.PAPER;
    if (g.gameOver) tt = `${diffLabel} · 對局結束`;
    else if (g.currentPlayer === 0) {
      let base = `${diffLabel} · ` + (g.mustDraw && g.pendingDraw ? `你的回合（需抽 ${g.pendingDraw} 張或疊加）` : "你的回合");
      if ((g.difficulty === "hard" || g.difficulty === "online") && this.turnDeadline > 0) {
        const sec = Math.max(0, Math.ceil((this.turnDeadline - now) / 1000));
        base += `（${sec}s）`;
        tc = sec <= 3 ? T.SHU : T.GOLD;
      } else {
        tc = T.GOLD;
      }
      tt = base;
    } else {
      const oppName = g.nameOf(g.currentPlayer);
      tt = `${diffLabel} · ${oppName} 思考中…`;
      tc = T.MUTED;
    }
    text2(ctx, W / 2 - 20, 31, tt, 20, tc, null);

    for (const p of [1, 2, 3]) {
      let cnt = g.hands[p].length;
      if (this.ovHide && this.ovHide[0] === p) cnt -= this.ovHide[1];
      this.drawOpponent(p, Math.max(cnt, 0), g.currentPlayer === p && !g.gameOver);
    }

    const [dx, dy] = getDrawC();
    for (const k of [2, 1, 0]) drawBack(ctx, dx - TABLE_CW / 2 - k * 2.5, dy - TABLE_CH / 2 - k * 2.5, TABLE_CW, TABLE_CH);
    if (this.canAct()) rrect(ctx, dx - TABLE_CW / 2 - 10, dy - TABLE_CH / 2 - 10, dx + TABLE_CW / 2 + 10, dy + TABLE_CH / 2 + 10, 12, null, T.GOLD, 2.5);
    text2(ctx, dx, dy + TABLE_CH / 2 + 28, `抽牌堆 ${g.drawPile.length}`, 16, T.PAPER, null, "center", UI_FONT, "normal");

    const [cx, cy] = getDiscC();
    for (const [r_, a] of [[122, 0.12], [112, 0.25], [102, 0.42]]) {
      ctx.fillStyle = blend(T.LACQUER, hexColor, a);
      ctx.beginPath(); ctx.arc(cx, cy, r_, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = T.GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 98, 0, Math.PI * 2); ctx.stroke();

    const pile = this.holdTop ? g.discardPile.slice(0, -1) : g.discardPile;
    if (pile.length >= 2) drawCard(ctx, cx - TABLE_CW / 2 - 10, cy - TABLE_CH / 2 + 6, TABLE_CW, TABLE_CH, pile[pile.length - 2], 0.4);
    if (pile.length >= 1) drawCard(ctx, cx - TABLE_CW / 2, cy - TABLE_CH / 2, TABLE_CW, TABLE_CH, pile[pile.length - 1]);
    text2(ctx, cx, cy + TABLE_CH / 2 + 28, "棄牌堆", 16, T.PAPER, null, "center", UI_FONT, "normal");

    rrect(ctx, W / 2 - 330, 482, W / 2 + 330, 520, 9, T.WOOD, T.GOLD_DARK, 1.5);
    text2(ctx, W / 2, 501, g.message, 17, T.PAPER, null, "center", UI_FONT, "normal");

    if ([1, 2, 3].includes(g.unoPending) && !g.gameOver) {
      rrect(ctx, W / 2 - 200, 442, W / 2 + 200, 472, 7, "#3b2610", T.GOLD, 2);
      text2(ctx, W / 2, 457, `${g.nameOf(g.unoPending)} 忘喊 UNO！快點 UNO! 抓`, 16, T.GOLD, null);
    } else if (g.unoPending === 0 && !g.gameOver) {
      rrect(ctx, W / 2 - 170, 442, W / 2 + 170, 472, 7, "#3d1514", T.SHU, 2);
      text2(ctx, W / 2, 457, "快點擊右下角 UNO! 喊聲", 16, "#ffccd5", null);
    }

    const hideN = (this.ovHide && this.ovHide[0] === 0) ? this.ovHide[1] : 0;
    const cnt = Math.max(g.hands[0].length - hideN, 0);
    text2(ctx, 112, 502, "你的手牌", 20, T.PAPER, null);
    text2(ctx, 112, 530, `${cnt} 張`, 17, T.MUTED, null, "center", UI_FONT, "normal");

    const myTurn = g.currentPlayer === 0 && !g.gameOver && !this.busy;
    if (myTurn) rrect(ctx, 220, 706, W - 220, 713, 3, T.GOLD, null);
    this.renderHand(myTurn);

    const pend = (g.mustDraw && g.pendingDraw) ? g.pendingDraw : 0;
    this.btns.forEach(b => {
      if (b.id === "full" || b.id === "settings" || b.id === "menu") b.disabled = false;
      if (b.id === "sort") b.disabled = g.gameOver || g.hands[0].length <= 1;
      if (b.id === "draw") { b.text = pend ? `抽 ${pend} 張` : "抽牌"; b.disabled = !this.canAct(); }
      if (b.id === "uno") b.disabled = g.gameOver;
      this.drawButton(b);
    });
    this.renderEmotes(now);
  }

  drawOpponent(p, count, active) {
    const g = this.game;
    const isEasy = g && g.difficulty === "easy";
    const oppPos = getOppPos();
    const [cx, cy] = oppPos[p];
    const x1 = cx - PANEL_W / 2, y1 = cy - PANEL_H / 2, x2 = cx + PANEL_W / 2, y2 = cy + PANEL_H / 2;

    if (active) rrect(ctx, x1 - 6, y1 - 6, x2 + 6, y2 + 6, 14, blend(isEasy ? DRAGON_GOLD : T.GOLD, T.INK, 0.45), null);
    rrect(ctx, x1, y1, x2, y2, 11, T.WOOD, active ? (isEasy ? DRAGON_GOLD : T.GOLD) : T.GOLD_DARK, active ? 2.5 : 1.5);

    const av = isEasy ? DRAGON_GOLD : [null, "#c83e37", "#d99b26", "#2b6e58"][p];
    ctx.fillStyle = av; ctx.strokeStyle = isEasy ? "#b88a17" : T.GOLD; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x1 + 30, y1 + 30, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const nameColor = isEasy ? "#3b2610" : T.PAPER;
    const nameText = g.nameOf(p);
    text2(ctx, x1 + 30, y1 + 30, isEasy ? "龍" : String(p), 19, nameColor, null);
    text2(ctx, x1 + 58, y1 + 30, nameText, 18, isEasy ? DRAGON_GOLD : T.PAPER, null, "left");
    text2(ctx, x2 - 16, y1 + 30, `${count} 張`, 17, active ? (isEasy ? DRAGON_GOLD : T.GOLD) : T.MUTED, null, "right", UI_FONT, "normal");

    if (count === 1) {
      rrect(ctx, x1 + 124, y1 + 18, x1 + 168, y1 + 42, 4, T.SHU, T.GOLD, 1);
      text2(ctx, x1 + 146, y1 + 30, "UNO", 14, "#ffffff", null, "center", TITLE_FONT);
    }

    const bw = 34, bh = 48, n = Math.min(count, 14);
    if (n > 0) {
      const avail = PANEL_W - 32 - bw;
      const step = n === 1 ? 0 : Math.min(22, avail / (n - 1));
      const sx = cx - (bw + step * (n - 1)) / 2;
      for (let k = 0; k < n; k++) drawBack(ctx, sx + step * k, y2 - bh - 12, bw, bh);
    }
  }

  renderHand(myTurn) {
    const g = this.game;
    const hideN = (this.ovHide && this.ovHide[0] === 0) ? this.ovHide[1] : 0;
    const n = Math.max(g.hands[0].length - hideN, 0);
    this.handPos = {};
    if (n === 0) { this.handLayout = null; return; }

    const ax0 = 215, ax1 = W - 215;
    const step = n === 1 ? 0 : Math.min(CW + 16, (ax1 - ax0 - CW) / (n - 1));
    const x0 = (ax0 + ax1) / 2 - (CW + step * (n - 1)) / 2;
    const base = 550;

    const order = [];
    for (let i = 0; i < n; i++) if (i !== this.selectedIdx) order.push(i);
    if (this.selectedIdx !== null && this.selectedIdx < n) order.push(this.selectedIdx);

    for (const i of order) {
      const card = g.hands[0][i];
      const x = x0 + step * i;
      let y = base, glow = null, dim = 0;
      const isSelected = myTurn && i === this.selectedIdx && g.canPlay(card);
      if (myTurn) {
        if (g.canPlay(card)) {
          y = base - 16;
          if (isSelected) { y = base - 46; glow = T.GOLD; }
        } else dim = 0.5;
      }
      drawCard(ctx, x, y, CW, CH, card, dim, glow);

      if (isSelected) {
        const bx = x + CW / 2;
        const by = y - 22;
        rrect(ctx, bx - 62, by - 14, bx + 62, by + 14, 7, "#1a120b", T.GOLD, 1.8);
        text2(ctx, bx, by, "再點一次出牌", 14, T.GOLD, null);
      }

      if (this.flashIdx === i && this.flashTimer > 0) {
        if (this.flashTimer % 2 === 0) rrect(ctx, x - 4, y - 4, x + CW + 4, y + CH + 4, 10, null, T.SHU, 4);
        this.flashTimer--;
      }
      this.handPos[i] = [x, y];
    }
    this.handLayout = [x0, step, n, CW, base, CH];
  }

  renderModal(now) {
    ctx.fillStyle = "rgba(8, 7, 6, 0.74)";
    ctx.fillRect(0, 0, W, H);

    let mw = 560, mh = 520, title = "", border = T.GOLD;
    if (this.modal === "changelog") { mw = 660; mh = 470; title = "版本公告 v4.0.0"; }
    else if (this.modal === "notice") { mw = 500; mh = 270; title = "多人連線"; }
    else if (this.modal === "confirmQuit") { mw = 520; mh = 280; title = "返回主選單"; border = T.SHU; }
    else if (this.modal === "color") { mw = 600; mh = 300; title = "選擇下一個顏色"; }
    else if (this.modal === "settings") { mw = 560; mh = 520; title = "設定與和風主題"; }
    else if (this.modal === "result") { mw = 700; mh = this.online ? 500 : 430; border = this.game.winner === 0 ? T.GOLD : T.MUTED; }
    else if (this.modal === "difficulty") { mw = 820; mh = 460; title = "選擇難度"; }
    else if (this.modal === "online") { mw = 560; mh = 400; title = "多人連線"; }
    else if (this.modal === "lobby") { mw = 640; mh = 500; title = `房間 ${this.roomCode}`; }
    else if (this.modal === "netinfo") { mw = 520; mh = 270; title = "多人連線"; }

    const x1 = W / 2 - mw / 2, y1 = H / 2 - mh / 2, x2 = W / 2 + mw / 2, y2 = H / 2 + mh / 2;
    rrect(ctx, x1 + 6, y1 + 10, x2 + 6, y2 + 10, 16, "#080706", null);
    rrect(ctx, x1, y1, x2, y2, 16, T.WOOD, border, 3);
    rrect(ctx, x1 + 8, y1 + 8, x2 - 8, y2 - 8, 12, null, blend(T.GOLD, T.WOOD, 0.55), 1);

    if (title) text2(ctx, W / 2, y1 + 46, title, 28, T.GOLD, null, "center", TITLE_FONT);

    if (this.modal === "changelog") {
      ctx.strokeStyle = blend(T.GOLD, T.WOOD, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x1 + 42, y1 + 78); ctx.lineTo(x2 - 42, y1 + 78); ctx.stroke();
      const logs = [
        "◆ 多人完整化：出牌與抽牌動畫、UNO 與抓包提示",
        "◆ 結算畫面：勝利光芒、四家排名，可回到房間再戰",
        "◆ 回合倒數 30 秒，連續超時由電腦接手",
        "◆ 修正：手機預覽視窗按鈕無反應（改用內建輸入框）"
      ];
      logs.forEach((line, i) => {
        text2(ctx, x1 + 46, y1 + 126 + i * 50, line, 17, T.PAPER, null, "left", UI_FONT, "normal");
      });
      text2(ctx, W / 2, y1 + 352, "iPhone：分享 → 加入主畫面　Android：安裝應用程式", 16, T.MUTED, null, "center", UI_FONT, "normal");
    } else if (this.modal === "notice") {
      text2(ctx, W / 2, y1 + 120, "此功能目前尚未開發完成", 22, T.GOLD, null);
      text2(ctx, W / 2, y1 + 158, "敬請期待後續版本更新！", 16, T.MUTED, null, "center", UI_FONT, "normal");
    } else if (this.modal === "online") {
      text2(ctx, W / 2, y1 + 88, "與朋友線上對戰，最多 4 人", 20, T.PAPER, null, "center", UI_FONT, "normal");
      text2(ctx, W / 2, y1 + 116, "沒坐滿的位置會由電腦補上", 16, T.MUTED, null, "center", UI_FONT, "normal");
      if (this.netNotice) text2(ctx, W / 2, y1 + 168, this.netNotice, 15, this.connecting ? T.GOLD : "#f4acb7", null, "center", UI_FONT, "normal");
      if (!window.UNO_SERVER) text2(ctx, W / 2, y1 + 142, "房主需保持畫面開啟，離開會讓所有人斷線", 14, T.MUTED, null, "center", UI_FONT, "normal");
    } else if (this.modal === "lobby") {
      for (let i = 0; i < 4; i++) {
        const p = (this.lobby || [])[i], ry = y1 + 108 + i * 54;
        rrect(ctx, x1 + 60, ry - 22, x2 - 60, ry + 22, 10, blend(T.WOOD, T.INK, 0.3), T.GOLD_DARK, 1);
        const label = p ? `${i + 1}. ${p.name}${p.host ? "（房主）" : ""}${i === this.mySeat ? "　← 你" : ""}` : `${i + 1}. 等待玩家加入…`;
        text2(ctx, x1 + 84, ry, label, 19, p ? T.PAPER : T.MUTED, null, "left", UI_FONT, "normal");
      }
      text2(ctx, W / 2, y1 + 346, "把房間代碼告訴朋友，請他們選「加入房間」輸入", 16, T.MUTED, null, "center", UI_FONT, "normal");
      if (this.netNotice) text2(ctx, W / 2, y1 + 380, this.netNotice, 16, "#f4acb7", null, "center", UI_FONT, "normal");
    } else if (this.modal === "netinfo") {
      text2(ctx, W / 2, y1 + 120, this.netNotice, 22, T.GOLD, null);
    } else if (this.modal === "confirmQuit") {
      text2(ctx, W / 2, y1 + 116, "確定要返回主選單嗎？", 24, T.PAPER, null);
      text2(ctx, W / 2, y1 + 158, "目前的對局進度將不會存檔！", 18, "#f4acb7", null, "center", UI_FONT, "normal");
    } else if (this.modal === "color") {
      const xs = [W / 2 - 210, W / 2 - 70, W / 2 + 70, W / 2 + 210];
      ["red", "yellow", "green", "blue"].forEach((c, i) => text2(ctx, xs[i], H / 2 + 58, ZH_COLOR[c], 18, T.PAPER, null));
    } else if (this.modal === "settings") {
      text2(ctx, W / 2, y1 + 92, "和風古箏四段組曲背景音樂（BGM）", 18, T.MUTED, null, "center", UI_FONT, "normal");
      text2(ctx, W / 2 + 100, y1 + 132, String(sfx.bgmVolume), 36, sfx.bgmEnabled ? T.GOLD : T.MUTED, null, "center", TITLE_FONT);
      text2(ctx, W / 2, y1 + 202, "和風操作音效音量", 18, T.MUTED, null, "center", UI_FONT, "normal");
      text2(ctx, W / 2, y1 + 242, String(sfx.volume), 38, T.GOLD, null, "center", TITLE_FONT);
      text2(ctx, W / 2, y1 + 322, "牌桌和風主題", 18, T.MUTED, null, "center", UI_FONT, "normal");
    } else if (this.modal === "result") {
      const won = this.game.winner === 0;
      const sub = won ? "恭喜！你最先把手牌出完了" : `${this.game.nameOf(this.game.winner)} 先出完了手牌，再接再厲！`;
      const diffFull = DIFF_FULL[this.game.difficulty] || "普通模式";
      text2(ctx, W / 2, y1 + 96, (this.online ? `房間 ${this.roomCode}` : `本局難度：${diffFull}`), 20, this.game.difficulty === "easy" ? DRAGON_GOLD : T.GOLD, null);
      text2(ctx, W / 2, y1 + 278, sub, 22, won ? T.PAPER : T.MUTED, null, "center", UI_FONT, "normal");

      if ((won || this.online) && this.parts.length < 100 && Math.random() < (won ? 0.4 : 0.15)) this.spawnConfetti(false);
      this.parts = this.parts.filter(p => {
        p.vx *= 0.985; p.vy = Math.min(p.vy + 0.35, 4.2); p.ph += 0.2;
        p.x += p.vx + Math.sin(p.ph) * 0.8; p.y += p.vy;
        if (p.y > H + 20) return false;
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s * 0.6, p.s * 0.35, p.ph, 0, Math.PI * 2); ctx.fill();
        return true;
      });

      const t = (now - this.vicT0) / 1000;
      if (won) {                                         // 勝利光芒
        ctx.save(); ctx.beginPath(); ctx.rect(x1, y1, x2 - x1, y2 - y1); ctx.clip();
        ctx.translate(W / 2, 315); ctx.rotate(t * 0.25);
        for (let i = 0; i < 14; i++) {
          ctx.rotate((Math.PI * 2) / 14);
          ctx.fillStyle = `rgba(244,211,94,${0.11 * Math.min(t, 1)})`;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-28, -320); ctx.lineTo(28, -320); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      if (this.online) {                                 // 多人：四家最終排名
        const g = this.game, cw = 148, gap = 10, x0 = W / 2 - (4 * cw + 3 * gap) / 2, cy0 = y1 + 312;
        for (let p = 0; p < 4; p++) {
          const x = x0 + p * (cw + gap), win = p === g.winner;
          rrect(ctx, x, cy0, x + cw, cy0 + 50, 8, win ? "#5a4210" : T.WOOD, win ? T.GOLD : T.GOLD_DARK, win ? 2.5 : 1);
          text2(ctx, x + cw / 2, cy0 + 17, String(g.nameOf(p) || "").slice(0, 7) + (p === 0 ? "（你）" : ""), 15, win ? T.GOLD : T.PAPER, null, "center", UI_FONT, "normal");
          text2(ctx, x + cw / 2, cy0 + 37, win ? "冠軍" : `剩 ${g.hands[p].length} 張`, 14, win ? T.GOLD : T.MUTED, null, "center", UI_FONT, "normal");
        }
      }
      const s = Math.max(easeOutBack(Math.min(t / 0.9, 1)), 0.05);
      if (won) text2(ctx, W / 2, 315, "勝利", 126 * s, T.GOLD, "#3a2a08", "center", TITLE_FONT);
      else text2(ctx, W / 2, 315, "惜敗", 126 * s, T.MUTED, T.INK, "center", TITLE_FONT);
    }

    this.ovBtns.forEach(b => this.drawButton(b));
  }
}
