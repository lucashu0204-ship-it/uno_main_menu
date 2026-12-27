// 主迴圈與各畫面繪製
import { drawMenuDecor, drawMenuTitle, sakura } from '../render/menuScene.js';
import { drawFrame, drawFramed } from '../render/frames.js';
import { drawMenuBg } from '../render/menuBg.js';
import { equipped } from '../config/progress.js';
import { ACHIEVEMENTS } from '../config/achievements.js';
import { doneCount } from '../config/progress.js';
import { drawBtn } from '../render/buttons.js';
import { A, HAND_SCALE } from '../config/access.js';
import { drawColorMark } from '../render/cards.js';
import { drawFace } from '../render/avatar.js';
import { PROFILE } from '../config/profile.js';
import { drawLobby, drawNetInfo, drawOnlineMenu, drawRanking } from '../render/lobbyUI.js';
import { drawAmbient } from '../render/ambient.js';
import { sfx } from '../audio/sfx.js';
import { CH, COLOR_HEX, CW, DIFF_FULL, DIFF_LABEL, DRAGON_GOLD, FH, FW, H, PANEL_H, PANEL_W, TABLE_CH, TABLE_CW, TITLE_FONT, UI_FONT, ZH_COLOR } from '../config/constants.js';
import { EDGE, W, getDiscC, getDrawC, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { Card } from '../game/Card.js';
import { drawBack, drawCard } from '../render/cards.js';
import { rrect, text2 } from '../render/primitives.js';
import { drawTable, drawWashiBg } from '../render/table.js';
import { blend, easeOutBack, easeOutCubic } from '../utils/math.js';
import { STATS, statsRate } from '../config/stats.js';

export class RenderMixin {
  loop() {
    const now = performance.now();
    this.captureFade(now);
    sfx.setScene(this.modal === "tracks" && this.previewScene ? this.previewScene : (this.screen === "game" ? "game" : "menu"));
    ctx.clearRect(0, 0, W, H);
    const photo = ["menu", "ach", "col"].includes(this.screen) && drawMenuBg(ctx);
    if (!photo) drawWashiBg(ctx);
    drawAmbient(ctx, now, !photo);

    const shk = this.shakeOffset(now);
    ctx.save();
    if (shk) ctx.translate(shk[0], shk[1]);
    if (this.screen === "menu") this.renderMenu();
    else if (this.screen === "ach") this.renderAch();
    else if (this.screen === "col") this.renderCol();
    else if (this.screen === "mode") this.renderMode();
    else if (this.screen === "game") { this.renderGame(now); if (this.game && this.game.difficulty === "tutorial") this.drawCoach(now); }
    else if (this.screen === "tutorial") this.renderTutorial(now);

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

    this.drawTension(now);
    this.drawFx(now);

    this.popups = this.popups.filter(p => {
      const t = (now - p.t0) / p.dur;
      if (t < 0) return true;                       // 還沒到出現時間（例如要等牌撞上才跳字）
      if (t >= 1) return false;
      const s = easeOutBack(Math.min(t / 0.25, 1));
      const fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
      const px0 = p.pos ? p.pos[0] : W / 2;
      const y = (p.pos ? p.pos[1] : 250) - 26 * easeOutCubic(t);
      text2(ctx, px0, y, p.text, p.px * Math.max(s, 0.2), blend(T.LACQUER, p.color, fade), blend(T.LACQUER, T.INK, fade), "center", TITLE_FONT);
      if (p.sub) text2(ctx, px0, y + p.px * 0.62, p.sub, Math.max(22, p.px * 0.3) * Math.max(s, 0.2), blend(T.LACQUER, T.PAPER, fade), blend(T.LACQUER, T.INK, fade), "center", UI_FONT);
      return true;
    });
    ctx.restore();

    if (this.modal) this.renderModal(now);
    this.drawNetBanner(now);
    this.drawBanner(now);
    this.drawScreenFade(now);
    this.drawTapFx(now);
    requestAnimationFrame(() => this.loop());
  }

  drawSettingsRows(x1, y1, x2) {
    const label = (text, y) => text2(ctx, x1 + 40, y, text, 21, T.PAPER, null, "left");
    const line = (y) => { ctx.strokeStyle = blend(T.GOLD, T.WOOD, 0.75); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1 + 32, y); ctx.lineTo(x2 - 32, y); ctx.stroke(); };
    [158, 250, 342, 434].forEach((dy) => line(y1 + dy));
    if ((this.settingsTab || "sound") === "sound") {
      label("背景音樂", y1 + 204); label("配樂曲目", y1 + 296); label("操作音效", y1 + 388);
      text2(ctx, W / 2 + 146, y1 + 204, String(sfx.bgmVolume), 32, sfx.bgmEnabled ? T.GOLD : T.MUTED, null, "center", TITLE_FONT);
      text2(ctx, W / 2 + 146, y1 + 388, String(sfx.volume), 32, T.GOLD, null, "center", TITLE_FONT);
    } else {
      label("手牌大小", y1 + 204); label("色盲輔助", y1 + 296);
      ["red", "yellow", "green", "blue"].forEach((c, i) => drawColorMark(ctx, c, W / 2 + 90 + i * 40, y1 + 388, 12));
    }
  }

  drawButton(b) {
    if (b.style === "card" && this.isPressed(b)) {                 // 大卡片按鍵：按下時往下沉並微縮
      const k = this.pressAmount();
      ctx.save(); ctx.translate(0, k * 5);
      this.drawButtonBase(b); ctx.restore(); return;
    }
    this.drawButtonBase(b);
    if (b.mark && A.colorblind) drawColorMark(ctx, b.mark, b.cx, b.cy, Math.min(b.w, b.h) * 0.27);   // 選色按鈕加上形狀
  }

  // 這顆按鈕是不是剛被按下（用位置大小比對，所以按下後即使畫面重建了按鈕也看得到回饋）
  isPressed(b) {
    const p = this.pressed;
    return !!(p && p.geo && Math.abs(p.geo.cx - b.cx) < 1 && Math.abs(p.geo.cy - b.cy) < 1 && p.geo.w === b.w && p.geo.h === b.h && this.pressAmount() > 0);
  }
  pressAmount() { return this.pressed ? Math.max(0, 1 - (performance.now() - this.pressed.t) / 260) ** 1.5 : 0; }

  drawButtonBase(b) {
    if (b.style === "invisible") return;   // 由場景自己畫，只保留點擊區域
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
    const press = this.isPressed(b) ? this.pressAmount() : 0;
    if (b.menu) { drawBtn(ctx, { ...b, text: "" }, press); drawMenuDecor(ctx, b, press * 5); return; }
    drawBtn(ctx, b, press);
  }

  renderMenu() {
    const colLeft = W - EDGE - 40 - 330;                     // 右欄左緣
    const cx = Math.round((colLeft - 80) / 2) + 20;          // 左半部中心
    drawMenuTitle(ctx, cx);
    const fan = [[new Card("green", "3"), -186, 18, -0.21], [new Card("blue", "7"), -64, -2, -0.07], [new Card("red", "+2"), 64, -2, 0.07], [new Card("black", "Wild+4"), 186, 18, 0.21]];
    for (const [c, dx, dy, r] of fan) { ctx.save(); ctx.translate(cx + dx, 498 + dy); ctx.rotate(r); drawCard(ctx, -64, -91, 128, 182, c); ctx.restore(); }
    this.btns.forEach(b => this.drawButton(b));
    const chip = this.btns.find((b) => b.id === "profile");  // 左上角名片：頭像＋名字＋稱號與成就進度
    if (chip) {
      const x = chip.cx - chip.w / 2, ax = x + 42;
      if (!drawFace(ctx, ax, chip.cy, 29, PROFILE.avatar)) sakura(ctx, ax, chip.cy, 24, T.GOLD, T.WOOD);
      drawFrame(ctx, ax, chip.cy, 29, equipped().frame);
      text2(ctx, x + 84, chip.cy - 14, PROFILE.name || "個人檔案", 24, T.PAPER, null, "left");
      text2(ctx, x + 84, chip.cy + 18, `${this.myTitle() ? this.myTitle() + " · " : ""}成就 ${doneCount()}/${ACHIEVEMENTS.length}`, 17, T.GOLD, null, "left", UI_FONT, "normal");
    }
  }

  renderMode() {
    drawTable(ctx);
    ctx.fillStyle = T.WOOD; ctx.fillRect(0, 0, W, 62);
    ctx.strokeStyle = T.GOLD_DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 61); ctx.lineTo(W, 61); ctx.stroke();
    text2(ctx, 26 + EDGE, 31, "UNO", 32, "#f4d35e", "#3b0a10", "left", TITLE_FONT);
    text2(ctx, W / 2, 142, "選擇遊戲模式", 44, T.PAPER, T.INK);
    text2(ctx, W / 2, 192, "單機模式點擊後可選擇三檔難度", 18, T.MUTED, null, "center", UI_FONT, "normal");
    this.btns.forEach(b => this.drawButton(b));
  }

  renderGame(now) {
    const g = this.game;
    drawTable(ctx);
    this.drawDirectionFlow(now);
    ctx.fillStyle = T.WOOD; ctx.fillRect(0, 0, W, 62);
    ctx.strokeStyle = T.GOLD_DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 61); ctx.lineTo(W, 61); ctx.stroke();
    text2(ctx, 24 + EDGE, 31, "UNO", 32, "#f4d35e", "#3b0a10", "left", TITLE_FONT);
    const color = this.ovColor || g.currentColor;
    const hexColor = COLOR_HEX[color] || "#ffffff";
    text2(ctx, 130 + EDGE, 31, "目前顏色", 16, T.MUTED, null, "left", UI_FONT, "normal");
    ctx.fillStyle = hexColor; ctx.strokeStyle = T.GOLD; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(236 + EDGE, 31, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (A.colorblind) drawColorMark(ctx, color, 236 + EDGE, 31, 7);
    const dtxt = g.direction === 1 ? "順時針 →" : "逆時針 ←";
    text2(ctx, 266 + EDGE, 31, dtxt, 16, T.MUTED, null, "left", UI_FONT, "normal");

    const diffLabel = DIFF_LABEL[g.difficulty] || "普通";
    let tt = "", tc = T.PAPER;
    if (g.gameOver) tt = `${diffLabel} · 對局結束`;
    else if (g.currentPlayer === 0) {
      let base = `${diffLabel} · ` + (g.pendingSkip ? `你的回合（出「跳過」接，或停 ${g.pendingSkip} 回合）` : g.drawnCard ? "你的回合（抽到的牌可以直接出）" : g.mustDraw && g.pendingDraw ? `你的回合（需抽 ${g.pendingDraw} 張${g.rules && g.rules.stack === false ? "" : "或疊加"}）` : "你的回合");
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
    if (this.online && g.series && g.series.total > 1) {    // 多人連續對戰：右上角顯示場次與各家勝場
      const sr = g.series, cur = Math.min(sr.total, g.gameOver ? sr.played : sr.played + 1);
      const wins = [0, 1, 2, 3].filter((l) => !(g.absent && g.absent[l])).map((l) => `${l === 0 ? "你" : Array.from(g.nameOf(l)).slice(0, 2).join("")} ${sr.wins[l]}`).join("　");
      text2(ctx, W - 24 - EDGE, 19, `連續對戰 第 ${cur} / ${sr.total} 場（勝場）`, 15, T.MUTED, null, "right", UI_FONT, "normal");
      text2(ctx, W - 24 - EDGE, 43, wins, 17, T.PAPER, null, "right", UI_FONT, "normal");
    }
    if (this.match && !this.online) {                       // 累計賽：右上角顯示目前分數
      const m = this.match, sc = m.scores;
      text2(ctx, W - 24 - EDGE, 19, `累計賽 第 ${m.round} 局・目標 ${m.target} 分`, 15, T.MUTED, null, "right", UI_FONT, "normal");
      text2(ctx, W - 24 - EDGE, 43, `你 ${sc[0]}　① ${sc[1]}　② ${sc[2]}　③ ${sc[3]}`, 17, T.PAPER, null, "right", UI_FONT, "normal");
    }

    for (const p of [1, 2, 3]) {
      if (g.absent && g.absent[p]) continue;          // 2～3 人對戰：沒人的位置不畫
      let cnt = g.hands[p].length;
      if (this.ovHide && this.ovHide[0] === p) cnt -= this.ovHide[1];
      const so = this.seatShakeOffset(p, now);
      if (so) { ctx.save(); ctx.translate(so[0], so[1]); }
      this.drawOpponent(p, Math.max(cnt, 0), g.currentPlayer === p && !g.gameOver);
      if (so) ctx.restore();
    }
    if (((g.mustDraw && g.pendingDraw > 0) || g.pendingSkip > 0) && g.currentPlayer > 0 && !g.gameOver) {      // 還在疊加：受罰的人旁邊顯示目前要吃幾張
      const [px, py] = getOppPos()[g.currentPlayer], bx = px + PANEL_W / 2 - 4, by = py - PANEL_H / 2 - 2, pulse = 1 + 0.08 * Math.sin(now / 160);
      ctx.save(); ctx.translate(bx, by); ctx.scale(pulse, pulse);
      ctx.fillStyle = T.SHU; ctx.strokeStyle = T.GOLD; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
      text2(ctx, bx, by, g.pendingSkip > 0 ? `ban${g.pendingSkip}` : `+${g.pendingDraw}`, g.pendingSkip > 0 ? 16 : 20, "#ffffff", null, "center", TITLE_FONT);
    }

    const [dx, dy] = getDrawC();
    for (const k of [2, 1, 0]) drawBack(ctx, dx - TABLE_CW / 2 - k * 2.5, dy - TABLE_CH / 2 - k * 2.5, TABLE_CW, TABLE_CH);
    if (this.canAct()) rrect(ctx, dx - TABLE_CW / 2 - 10, dy - TABLE_CH / 2 - 10, dx + TABLE_CW / 2 + 10, dy + TABLE_CH / 2 + 10, 12, null, T.GOLD, 2.5);
    text2(ctx, dx, dy + TABLE_CH / 2 + 28, `抽牌堆 ${g.drawPile.length}`, 19, T.PAPER, null, "center", UI_FONT, "normal");

    const [cx, cy] = getDiscC();
    for (const [r_, a] of [[122, 0.12], [112, 0.25], [102, 0.42]]) {
      ctx.fillStyle = blend(T.LACQUER, hexColor, a);
      ctx.beginPath(); ctx.arc(cx, cy, r_, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = T.GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 98, 0, Math.PI * 2); ctx.stroke();
    if (A.colorblind) {                                  // 色盲輔助：目前顏色徽章
      ctx.fillStyle = hexColor; ctx.beginPath(); ctx.arc(cx + 92, cy - 92, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawColorMark(ctx, color, cx + 92, cy - 92, 10);
    }

    const pile = this.holdTop ? g.discardPile.slice(0, -1) : g.discardPile;
    if (pile.length >= 2) drawCard(ctx, cx - TABLE_CW / 2 - 10, cy - TABLE_CH / 2 + 6, TABLE_CW, TABLE_CH, pile[pile.length - 2], 0.4);
    if (pile.length >= 1) drawCard(ctx, cx - TABLE_CW / 2, cy - TABLE_CH / 2, TABLE_CW, TABLE_CH, pile[pile.length - 1]);
    text2(ctx, cx, cy + TABLE_CH / 2 + 28, "棄牌堆", 19, T.PAPER, null, "center", UI_FONT, "normal");

    const my = A.bigHand ? -36 : 0;                                   // 大手牌：訊息列往上讓位
    rrect(ctx, W / 2 - 330, 476 + my, W / 2 + 330, 522 + my, 10, T.WOOD, T.GOLD_DARK, 1.8);
    text2(ctx, W / 2, 499 + my, g.message, 21, T.PAPER, null, "center", UI_FONT, "normal");

    // UNO 兩秒規則：剛剩 1 張的人有 2 秒可以先喊（期間不能被抓）；超過 2 秒才能被抓
    const unoNow = Date.now(), unoLeft = g.unoPending != null ? Math.max(0, g.unoUntil() - unoNow) : 0, unoSec = (unoLeft / 1000).toFixed(1);
    if ([1, 2, 3].includes(g.unoPending) && !g.gameOver) {
      rrect(ctx, W / 2 - 230, 441, W / 2 + 230, 473, 8, "#3b2610", T.GOLD, 2);
      text2(ctx, W / 2, 457, unoLeft > 0 ? `${g.nameOf(g.unoPending)} 剩 1 張！${unoSec} 秒後可以抓` : `${g.nameOf(g.unoPending)} 忘喊 UNO！快按 UNO! 抓`, 20, T.GOLD, null, "center", UI_FONT, "normal");
    } else if (g.unoPending === 0 && !g.gameOver) {
      rrect(ctx, W / 2 - 230, 441, W / 2 + 230, 473, 8, "#3d1514", T.SHU, 2);
      text2(ctx, W / 2, 457, unoLeft > 0 ? `快按 UNO！還有 ${unoSec} 秒` : "快按 UNO！否則會被抓", 20, "#ffccd5", null, "center", UI_FONT, "normal");
    }

    const hideN = (this.ovHide && this.ovHide[0] === 0) ? this.ovHide[1] : 0;
    const cnt = Math.max(g.hands[0].length - hideN, 0);
    const myFace = drawFace(ctx, 44 + EDGE, 470, 21, this.faceOf(0), g.currentPlayer === 0 && !g.gameOver ? "#f4d35e" : T.GOLD_DARK);
    drawFramed(ctx, 44 + EDGE, 470, 21, myFace, this.frameOf(0));
    text2(ctx, 122 + EDGE, 462, "你的手牌", 22, T.PAPER, null);
    text2(ctx, 122 + EDGE, 490, `${cnt} 張`, 19, T.MUTED, null, "center", UI_FONT, "normal");

    const myTurn = g.currentPlayer === 0 && !g.gameOver && !this.busy;
    if (myTurn) rrect(ctx, 220, 706, W - 220, 713, 3, T.GOLD, null);
    const hso = this.seatShakeOffset(0, now);
    if (hso) { ctx.save(); ctx.translate(hso[0], hso[1]); }
    this.renderHand(myTurn);
    if (hso) ctx.restore();

    const pend = (g.mustDraw && g.pendingDraw) ? g.pendingDraw : 0;
    this.btns.forEach(b => {
      if (b.id === "full" || b.id === "settings" || b.id === "menu") b.disabled = false;
      if (b.id === "sort") b.disabled = g.gameOver || g.hands[0].length <= 1;
      if (b.id === "draw") { const mine = g.currentPlayer === 0; b.text = mine && g.pendingSkip ? `停 ${g.pendingSkip} 回合` : mine && g.drawnCard ? "不出" : pend ? `抽 ${pend} 張` : "抽牌"; b.disabled = !this.canAct(); }
      if (b.id === "uno") {
        const p = g.unoPending, other = p != null && p !== 0, waiting = other && unoLeft > 0;
        b.disabled = g.gameOver || waiting;                                           // 對方還在 2 秒緩衝期：不能抓
        b.hint = waiting ? `還不能抓！${g.nameOf(p)} 有 2 秒可以先喊` : null;
        b.pulse = !g.gameOver && ((p === 0) || (other && !waiting));                  // 該按的時候閃爍
        b.color = other && !waiting ? "#c47a12" : T.SHU;
        b.text = waiting ? `等 ${unoSec}s` : other ? "抓 UNO!" : "UNO!";
      }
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

    const nameText = g.nameOf(p);
    const face = drawFramed(ctx, x1 + 30, y1 + 30, 19, drawFace(ctx, x1 + 30, y1 + 30, 19, this.faceOf(p)), this.frameOf(p));
    text2(ctx, x1 + (face ? 58 : 16), y1 + 30, nameText, 22, isEasy ? DRAGON_GOLD : T.PAPER, null, "left");
    text2(ctx, x2 - 16, y1 + 30, `${count} 張`, 21, active ? (isEasy ? DRAGON_GOLD : T.GOLD) : T.MUTED, null, "right", UI_FONT, "normal");

    if (g.away && g.away[p]) {                       // 離線：電腦暫時代打
      rrect(ctx, x1 + 40, y1 + 44, x2 - 40, y1 + 64, 10, "#7a1d18", null);
      text2(ctx, cx, y1 + 54, "離線・電腦代打中", 13, T.PAPER, null, "center", UI_FONT, "normal");
    }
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

    const k = A.bigHand ? HAND_SCALE : 1, cw = Math.round(CW * k), ch = Math.round(CH * k);
    const ax0 = 232 + EDGE, ax1 = W - 244 - EDGE;
    const step = n === 1 ? 0 : Math.min(cw + 16, (ax1 - ax0 - cw) / (n - 1));
    const x0 = (ax0 + ax1) / 2 - (cw + step * (n - 1)) / 2;
    const base = A.bigHand ? H - ch - 14 : 550;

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
      const jump = !myTurn && (this.online || !this.anims.length) && !this.modal && g.canJumpIn && g.canJumpIn(0, card);
      if (jump) { y = base - 28; glow = T.GOLD; }
      drawCard(ctx, x, y, cw, ch, card, dim, glow);
      if (jump) {
        const bx = x + Math.min(cw, step || cw) / 2;
        rrect(ctx, bx - 34, y - 30, bx + 34, y - 4, 8, T.SHU, T.GOLD, 2);
        text2(ctx, bx, y - 17, "搶出！", 15, "#ffffff", null);
      }

      if (isSelected) {
        const bx = x + cw / 2;
        const by = y - 22;
        rrect(ctx, bx - 62, by - 14, bx + 62, by + 14, 7, "#1a120b", T.GOLD, 1.8);
        text2(ctx, bx, by, "再點一次出牌", 14, T.GOLD, null);
      }

      if (this.flashIdx === i && this.flashTimer > 0) {
        if (this.flashTimer % 2 === 0) rrect(ctx, x - 4, y - 4, x + cw + 4, y + ch + 4, 10, null, T.SHU, 4);
        this.flashTimer--;
      }
      this.handPos[i] = [x, y];
    }
    this.handLayout = [x0, step, n, cw, base, ch];
  }

  renderModal(now) {
    if (this.modal === "solorules" || this.modal === "tracks" || this.modal === "profile") {        // 全畫面的子頁面
      ctx.fillStyle = "rgba(12,10,9,0.97)"; ctx.fillRect(0, 0, W, H);
      if (this.modal === "solorules") this.drawSoloRules(); else if (this.modal === "profile") this.drawProfile(); else this.drawTracks();
      this.ovBtns.forEach(b => this.drawButton(b));
      return;
    }
    if (this.modal === "online" || this.modal === "lobby" || this.modal === "netinfo") {   // 多人連線：整頁場景
      (this.modal === "online" ? drawOnlineMenu : this.modal === "lobby" ? drawLobby : drawNetInfo)(ctx, this, now);
      this.ovBtns.forEach(b => this.drawButton(b));
      return;
    }
    ctx.fillStyle = "rgba(8, 7, 6, 0.74)";
    ctx.fillRect(0, 0, W, H);

    let mw = 560, mh = 520, title = "", border = T.GOLD;
    if (this.modal === "changelog") { mw = 660; mh = 470; title = "版本公告 v4.5.0"; }
    else if (this.modal === "notice") { mw = 500; mh = 270; title = "多人連線"; }
    else if (this.modal === "confirmQuit") { mw = 520; mh = 280; title = "返回主選單"; border = T.SHU; }
    else if (this.modal === "color") { mw = 600; mh = 300; title = "選擇下一個顏色"; }
    else if (this.modal === "swap") { mw = 640; mh = 300; title = "7 換牌：和誰交換手牌？"; }
    else if (this.modal === "settings") { mw = 660; mh = 540; title = "設定"; }
    else if (this.modal === "result") {
      const mv = this.matchResultView(), sv = this.seriesResultView();
      if (mv) { mw = 780; mh = 570; border = (mv.over ? mv.champion === 0 : this.game.winner === 0) ? T.GOLD : T.MUTED; }
      else if (sv) { mw = 780; mh = 570; border = (sv.over ? sv.champion === 0 : this.game.winner === 0) ? T.GOLD : T.MUTED; }
      else { mw = 700; mh = this.online ? 500 : 430; border = this.game.winner === 0 ? T.GOLD : T.MUTED; }
    }
    else if (this.modal === "difficulty") { mw = 820; mh = this.difficultyGeom().mh; title = "選擇難度"; }
    else if (this.modal === "stats") { mw = 660; mh = 660; title = "戰績"; }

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
        "◆ 主畫面全新設計：新背景、名片、成就與收藏入口",
        "◆ 成就獨立成頁：分四類、有進度條，增加到 45 個",
        "◆ 收藏獨立成頁：新增頭像框、牌背、主題、稱號、語錄",
        "◆ 頭像增加到 20 款，個人檔案版面重排",
        "◆ 對局中顯示頭像框；主題改在收藏裡更換",
        "◆ 進多人房間前提醒取名，手機按鈕遠離圓角"
      ];
      logs.forEach((line, i) => {
        text2(ctx, x1 + 46, y1 + 118 + i * 37, line, 18, T.PAPER, null, "left", UI_FONT, "normal");
      });
      text2(ctx, W / 2, y1 + 352, "iPhone：分享 → 加入主畫面　Android：安裝應用程式", 16, T.MUTED, null, "center", UI_FONT, "normal");
    } else if (this.modal === "notice") {
      text2(ctx, W / 2, y1 + 120, "此功能目前尚未開發完成", 22, T.GOLD, null);
      text2(ctx, W / 2, y1 + 158, "敬請期待後續版本更新！", 16, T.MUTED, null, "center", UI_FONT, "normal");
    } else if (this.modal === "confirmQuit") {
      const tutQ = this.game && this.game.difficulty === "tutorial";
      text2(ctx, W / 2, y1 + 116, tutQ ? "確定要離開教學嗎？" : "確定要返回主選單嗎？", 24, T.PAPER, null);
      text2(ctx, W / 2, y1 + 158, tutQ ? "隨時都能從「模式選擇」重新進入教學" : (this.match ? "整場累計賽的分數將不會保留！" : "目前的對局進度將不會存檔！"), 18, tutQ ? T.MUTED : "#f4acb7", null, "center", UI_FONT, "normal");
    } else if (this.modal === "color") {
      const xs = [W / 2 - 210, W / 2 - 70, W / 2 + 70, W / 2 + 210];
      ["red", "yellow", "green", "blue"].forEach((c, i) => text2(ctx, xs[i], H / 2 + 58, ZH_COLOR[c], 18, T.PAPER, null));
    } else if (this.modal === "settings") {
      this.drawSettingsRows(x1, y1, x2);
    } else if (this.modal === "difficulty") {
      if (this.advOpen) text2(ctx, W / 2, this.difficultyGeom().y1 + 380, "累計賽目標分數（累計到目標分數才結束）", 18, T.MUTED, null, "center", UI_FONT, "normal");
    } else if (this.modal === "stats") {
      this.drawStats(x1, y1, x2);
    } else if (this.modal === "result" && this.matchResultView()) {
      this.drawMatchResult(now, x1, y1, x2, y2);
    } else if (this.modal === "result" && this.seriesResultView()) {
      this.drawSeriesResult(now, x1, y1, x2, y2);
    } else if (this.modal === "result") {
      const tut = this.game.difficulty === "tutorial";
      const won = this.game.winner === 0 || tut;
      const sub = tut ? "你已經學會基本規則，去挑戰電腦吧！" : won ? "恭喜！你最先把手牌出完了" : `${this.game.nameOf(this.game.winner)} 先出完了手牌，再接再厲！`;
      const diffFull = DIFF_FULL[this.game.difficulty] || "普通模式";
      text2(ctx, W / 2, y1 + 96, (this.online ? `房間 ${this.roomCode}` : `本局難度：${diffFull}`), 20, this.game.difficulty === "easy" ? DRAGON_GOLD : T.GOLD, null);
      text2(ctx, W / 2, y1 + 278, sub, 22, won ? T.PAPER : T.MUTED, null, "center", UI_FONT, "normal");
      const st = STATS.rounds[this.game.difficulty];
      if (!tut && !this.online && st) text2(ctx, W / 2, y1 + 308, `戰績・${DIFF_LABEL[this.game.difficulty]} ${st.w} 勝 / ${st.g} 局（${statsRate(st)}%）・目前連勝 ${STATS.streak}`, 15, T.MUTED, null, "center", UI_FONT, "normal");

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
      if (this.online) {
        drawRanking(ctx, this.game, y1 + 312);   // 多人：四家名次
        const so = STATS.rounds.online;
        text2(ctx, W / 2, y1 + 385, `戰績・多人 ${so.w} 勝 / ${so.g} 局（${statsRate(so)}%）・目前連勝 ${STATS.streak}`, 15, T.MUTED, null, "center", UI_FONT, "normal");
      }
      const s = Math.max(easeOutBack(Math.min(t / 0.9, 1)), 0.05);
      if (tut) text2(ctx, W / 2, 315, "教學完成", 88 * s, T.GOLD, "#3a2a08", "center", TITLE_FONT);
      else if (won) text2(ctx, W / 2, 315, "勝利", 126 * s, T.GOLD, "#3a2a08", "center", TITLE_FONT);
      else text2(ctx, W / 2, 315, "惜敗", 126 * s, T.MUTED, T.INK, "center", TITLE_FONT);
    }

    this.ovBtns.forEach(b => this.drawButton(b));
    if (this.modal === "result") this.drawRoundUnlocks(y1);
  }
}
