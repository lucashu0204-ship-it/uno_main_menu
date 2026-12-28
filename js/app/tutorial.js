// 新手教學：4 頁規則說明 + 教學局中的教練提示
import { drawLegendFx } from '../render/legend.js';
import { sfx } from '../audio/sfx.js';
import { H, TITLE_FONT, UI_FONT, ZH_COLOR } from '../config/constants.js';
import { EDGE, W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { Card } from '../game/Card.js';
import { drawCard } from '../render/cards.js';
import { rrect, text2 } from '../render/primitives.js';
import { drawTable, rgba } from '../render/table.js';
import { blend } from '../utils/math.js';

const PAGES = 4;
const wrap = (text, maxW, px) => {                       // 粗估字寬自動換行（中文一個字約一個字寬）
  const lines = []; let cur = '', w = 0;
  for (const ch of Array.from(text)) {
    const cw = /[\x00-\x7f]/.test(ch) ? px * 0.56 : px;
    if (w + cw > maxW && cur) { lines.push(cur); cur = ''; w = 0; }
    cur += ch; w += cw;
  }
  if (cur) lines.push(cur);
  return lines;
};

export class TutorialMixin {
  showTutorialIntro() {
    this.leaveOnline(); this.clearGameTimers();
    this.screen = 'tutorial'; this.modal = null; this.tutPage = 0; this.game = null; this.ovBtns = [];
    this.buildTutorialButtons(); this.lockInput(240);
  }

  buildTutorialButtons() {
    const p = this.tutPage || 0;
    this.btns = [
      { cx: W - 120 - EDGE, cy: 36, w: 190, h: 54, compact: true, text: '離開教學', icon: 'back', style: 'ghost', px: 20, cmd: () => { sfx.play('click'); this.showModeSelect(); } },
      { cx: W / 2 - 270, cy: 650, w: 190, h: 54, text: '上一頁', style: 'ghost', px: 20, disabled: p === 0, cmd: () => { sfx.play('click'); this.tutPage = p - 1; this.buildTutorialButtons(); } },
      { cx: W / 2 + 270, cy: 650, w: 230, h: 58, text: p === PAGES - 1 ? '進入教學局' : '下一頁', style: 'solid', color: T.SHU, px: 22,
        cmd: () => { sfx.play('click'); if (p === PAGES - 1) this.startNewGame('tutorial'); else { this.tutPage = p + 1; this.buildTutorialButtons(); } } },
    ];
  }

  renderTutorial(now) {
    drawTable(ctx);
    drawLegendFx(ctx, performance.now());
    ctx.fillStyle = 'rgba(8,7,6,0.62)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = T.WOOD; ctx.fillRect(0, 0, W, 62);
    ctx.strokeStyle = T.GOLD_DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 61); ctx.lineTo(W, 61); ctx.stroke();
    text2(ctx, 26, 31, 'UNO', 32, '#f4d35e', '#3b0a10', 'left', TITLE_FONT);
    text2(ctx, W / 2, 31, `新手教學　${(this.tutPage || 0) + 1} / ${PAGES}`, 22, T.PAPER, null);
    const x1 = W / 2 - 430, x2 = W / 2 + 430, y1 = 84, y2 = 604;
    rrect(ctx, x1 + 6, y1 + 10, x2 + 6, y2 + 10, 18, '#080706', null);
    rrect(ctx, x1, y1, x2, y2, 18, blend(T.WOOD, T.INK, 0.2), T.GOLD, 3);
    rrect(ctx, x1 + 9, y1 + 9, x2 - 9, y2 - 9, 13, null, rgba(T.GOLD, 0.3), 1);
    [this.drawTutPage0, this.drawTutPage1, this.drawTutPage2, this.drawTutPage3][this.tutPage || 0].call(this, ctx, W / 2, y1);
    for (let i = 0; i < PAGES; i++) {                      // 頁碼點
      ctx.fillStyle = i === (this.tutPage || 0) ? T.GOLD : rgba(T.PAPER, 0.3);
      ctx.beginPath(); ctx.arc(W / 2 + (i - 1.5) * 24, 650, i === (this.tutPage || 0) ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    }
    this.btns.forEach((b) => this.drawButton(b));
  }

  badge(_ctx, x, y, label, ok) {
    rrect(ctx, x - 62, y - 14, x + 62, y + 14, 14, ok ? '#2b6e58' : '#8a2a22', null);
    text2(ctx, x, y, label, 15, T.PAPER, null, 'center', UI_FONT, 'bold');
  }

  drawTutPage0(_ctx, cx, top) {
    text2(ctx, cx, top + 50, '① 目標與出牌', 36, T.GOLD, '#2a1a05', 'center', TITLE_FONT);
    text2(ctx, cx, top + 102, '目標：最先把手牌全部出完！', 25, T.PAPER, null);
    const cw = 88, ch = 126, y = top + 150;
    text2(ctx, cx - 360, y - 12, '棄牌堆', 16, T.MUTED, null, 'center', UI_FONT, 'normal');
    drawCard(ctx, cx - 360 - cw / 2, y, cw, ch, new Card('red', '5'));
    text2(ctx, cx - 262, y + ch / 2, '→', 34, T.GOLD, null);
    const ex = [[new Card('red', '8'), '同顏色', true], [new Card('blue', '5'), '同數字', true], [new Card('green', '3'), '不能出', false], [new Card('black', 'Wild'), '萬能牌可出', true]];
    ex.forEach(([c, label, ok], i) => {
      const x = cx - 170 + i * 140;
      drawCard(ctx, x - cw / 2, y, cw, ch, c, ok ? 0 : 0.5);
      this.badge(ctx, x, y + ch + 24, `${ok ? '✓' : '✗'} ${label}`, ok);
    });
    text2(ctx, cx, top + 360, '輪到你時，出一張和棄牌堆「同顏色」或「同數字／符號」的牌。', 18, T.PAPER, null, 'center', UI_FONT, 'normal');
    text2(ctx, cx, top + 396, '沒有能出的牌？按「抽牌」抽 1 張，換下一位。', 18, T.MUTED, null, 'center', UI_FONT, 'normal');
    text2(ctx, cx, top + 432, '手牌先出完的人獲勝！', 18, T.MUTED, null, 'center', UI_FONT, 'normal');
  }

  drawTutPage1(_ctx, cx, top) {
    text2(ctx, cx, top + 50, '② 功能牌', 36, T.GOLD, '#2a1a05', 'center', TITLE_FONT);
    const cards = [
      [new Card('yellow', 'Skip'), '跳過', '下一位這回合不能出牌'],
      [new Card('green', 'Reverse'), '反轉', '出牌方向改變（兩人時視同跳過）'],
      [new Card('red', '+2'), '+2', '下一位抽 2 張；有 +2 可以疊加'],
      [new Card('black', 'Wild'), '變色', '隨時可出，自己選下一個顏色'],
      [new Card('black', 'Wild+4'), '變色 +4', '選顏色，下一位抽 4 張'],
    ];
    cards.forEach(([c, name, desc], i) => {
      const x = cx + (i - 2) * 162, w = 96, h = 137, y = top + 100;
      drawCard(ctx, x - w / 2, y, w, h, c);
      text2(ctx, x, y + h + 30, name, 20, T.GOLD, null);
      wrap(desc, 148, 15).forEach((l, k) => text2(ctx, x, y + h + 60 + k * 22, l, 15, T.MUTED, null, 'center', UI_FONT, 'normal'));
    });
    text2(ctx, cx, top + 400, '疊加：被 +2 時，如果手上也有 +2，可以直接出牌，把罰抽累積給下一位！', 17, T.PAPER, null, 'center', UI_FONT, 'normal');
  }

  drawTutPage2(_ctx, cx, top) {
    text2(ctx, cx, top + 50, '③ 喊 UNO', 36, T.GOLD, '#2a1a05', 'center', TITLE_FONT);
    const w = 96, h = 137, y = top + 110;
    drawCard(ctx, cx - 250 - w / 2, y, w, h, new Card('red', '7'));
    text2(ctx, cx - 250, y + h + 28, '手牌只剩 1 張', 18, T.PAPER, null, 'center', UI_FONT, 'normal');
    text2(ctx, cx - 120, y + h / 2, '→', 38, T.GOLD, null);
    rrect(ctx, cx + 20, y + 28, cx + 240, y + 108, 14, T.SHU, T.GOLD, 3);
    text2(ctx, cx + 130, y + 68, 'UNO!', 42, T.PAPER, null, 'center', TITLE_FONT);
    text2(ctx, cx + 130, y + h + 28, '右下角的按鈕', 18, T.PAPER, null, 'center', UI_FONT, 'normal');
    ['出牌後只剩 1 張時，要在 2 秒內按「UNO!」。', '超過 2 秒沒喊，對手就能按 UNO! 抓你，要罰抽 2 張！', '你也能抓人：對手剩 1 張、超過 2 秒還沒喊，趕快按 UNO!'].forEach((l, i) =>
      text2(ctx, cx, top + 340 + i * 38, l, 19, i === 1 ? '#f4acb7' : T.PAPER, null, 'center', UI_FONT, 'normal'));
  }

  drawTutPage3(_ctx, cx, top) {
    text2(ctx, cx, top + 50, '④ 操作方式', 36, T.GOLD, '#2a1a05', 'center', TITLE_FONT);
    const colX = [cx - 280, cx, cx + 280], y = top + 120;
    // 1) 點牌
    drawCard(ctx, colX[0] - 100, y + 20, 60, 86, new Card('blue', '3'), 0.3);
    drawCard(ctx, colX[0] - 34, y - 2, 60, 86, new Card('red', '8'));
    drawCard(ctx, colX[0] + 32, y + 20, 60, 86, new Card('green', '3'), 0.3);
    // 2) 按鈕
    rrect(ctx, colX[1] - 80, y + 4, colX[1] + 80, y + 46, 10, T.WOOD, T.GOLD_DARK, 1.5); text2(ctx, colX[1], y + 25, '理牌', 18, T.PAPER, null);
    rrect(ctx, colX[1] - 80, y + 62, colX[1] + 80, y + 108, 10, '#2b5b7e', T.GOLD_DARK, 1.5); text2(ctx, colX[1], y + 85, '抽牌', 20, T.PAPER, null);
    // 3) 設定
    rrect(ctx, colX[2] - 60, y + 24, colX[2] + 60, y + 78, 10, T.WOOD, T.GOLD_DARK, 1.5); text2(ctx, colX[2], y + 51, '設定', 20, T.PAPER, null);
    [['點一下手牌 → 預覽', '再點一下 → 出牌'], ['理牌：整理手牌', '抽牌：沒牌可出時按'], ['設定：音量、主題', '色盲輔助、BGM']].forEach((ls, i) => {
      text2(ctx, colX[i], y + 160, ls[0], 18, T.PAPER, null, 'center', UI_FONT, 'normal');
      text2(ctx, colX[i], y + 192, ls[1], 18, T.MUTED, null, 'center', UI_FONT, 'normal');
    });
    text2(ctx, cx, top + 395, '教學局裡，左上角會有提示一步一步帶你玩。', 19, T.PAPER, null, 'center', UI_FONT, 'normal');
    text2(ctx, cx, top + 432, '右上角可以隨時「離開教學」。', 19, T.MUTED, null, 'center', UI_FONT, 'normal');
  }

  // ---- 教學局：教練提示 ----
  coachInfo() {
    const g = this.game, hand = g.hands[0];
    if (g.gameOver) return { title: '教學完成', text: '你已經學會基本規則了，去挑戰電腦吧！' };
    if (g.unoPending === 0) return { title: '別忘了喊 UNO！', text: '你只剩 1 張牌了！2 秒內快按右下角的「UNO!」，否則對手可以抓你，要罰抽 2 張。' };
    const myTurn = g.currentPlayer === 0;
    if (myTurn) {
      const playable = hand.some((c) => g.canPlay(c));
      if (g.mustDraw && g.pendingDraw > 0) return { title: `被罰抽 ${g.pendingDraw} 張`, text: playable ? '你有 +2／+4 可以疊加給下一位！不想疊加就按「抽牌」吃下罰抽。' : '沒有可以疊加的牌，按「抽牌」吃下罰抽。' };
      if (!playable) return { title: '沒有能出的牌', text: '按左下角「抽牌」（或點牌堆）抽一張，然後換下一位。' };
      if ((this.tutPlays || 0) === 0) return { title: '輪到你了！', text: '亮起來的牌可以出（同顏色或同數字）。先點一下預覽，再點一次出牌。' };
      if (hand.some((c) => c.isWild()) && (this.tutPlays || 0) >= 2) return { title: '試試萬能牌', text: '萬能牌隨時都能出，出完可以自己選下一個顏色。' };
      if (hand.length === 2) return { title: '快贏了！', text: '再出一張就只剩 1 張牌，出完記得馬上按「UNO!」。' };
      return { title: '輪到你了', text: `桌上的顏色是${ZH_COLOR[g.currentColor]}色。挑一張亮起來的牌出出看吧！` };
    }
    const la = g.lastAction;
    if (la && la.kind === 'play') {
      const exp = { Skip: '跳過：下一位這回合不能出牌。', Reverse: '反轉：出牌方向改變了。', '+2': '+2：下一位要抽 2 張，除非他也有 +2 可以疊加。', Wild: '變色牌：出牌的人指定了新的顏色。', 'Wild+4': '變色 +4：下一位要抽 4 張，並換成指定的顏色。' }[la.card.value];
      if (exp) return { title: `${g.nameOf(la.player)} 出了功能牌`, text: exp };
    }
    return { title: '等待對手出牌', text: '看看棄牌堆的顏色和數字，想想等一下要出哪一張。' };
  }

  drawCoach(now) {
    const c = this.coachInfo(), myTurn = this.game.currentPlayer === 0 && !this.game.gameOver;
    const lines = wrap(c.text, 384, 16), x1 = 104, y1 = 74, w = 440, h = 70 + lines.length * 24;
    const pulse = myTurn ? 0.5 + 0.5 * Math.sin(now / 420) : 0;
    rrect(ctx, x1 + 4, y1 + 8, x1 + w + 4, y1 + h + 8, 14, 'rgba(0,0,0,0.45)', null);
    rrect(ctx, x1, y1, x1 + w, y1 + h, 14, blend(T.WOOD, T.INK, 0.15), myTurn ? blend(T.GOLD_DARK, T.GOLD, pulse) : T.GOLD_DARK, myTurn ? 3 : 2);
    ctx.fillStyle = '#2b6e58'; ctx.strokeStyle = T.GOLD; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x1 + 38, y1 + 36, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text2(ctx, x1 + 38, y1 + 37, '教', 22, T.PAPER, null, 'center', TITLE_FONT);
    text2(ctx, x1 + 72, y1 + 36, c.title, 21, T.GOLD, null, 'left', TITLE_FONT);
    lines.forEach((l, i) => text2(ctx, x1 + 28, y1 + 74 + i * 24, l, 16, T.PAPER, null, 'left', UI_FONT, 'normal'));
  }
}
