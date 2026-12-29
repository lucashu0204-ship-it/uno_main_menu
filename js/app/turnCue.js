// 回合提示：出牌者的面板發光；輪到自己時有橫幅、邊框、音效與震動
import { sfx } from '../audio/sfx.js';
import { A } from '../config/access.js';
import { H, TITLE_FONT, UI_FONT } from '../config/constants.js';
import { EDGE, W, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { rrect, text2 } from '../render/primitives.js';

const CUE_MS = 1500;

export class TurnCueMixin {
  // 對手面板外的呼吸光暈（畫在面板之前）
  drawTurnGlow(p, x1, y1, x2, y2, now) {
    const k = (Math.sin(now / 180) + 1) / 2;
    ctx.save(); ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 22 + 26 * k;
    rrect(ctx, x1 - 8, y1 - 8, x2 + 8, y2 + 8, 16, null, '#ffe27a', 4 + 3 * k);
    ctx.restore();
    const [cx] = getOppPos()[p], y = y2 + 30 + 5 * k;
    ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(cx - 11, y - 14); ctx.lineTo(cx + 11, y - 14); ctx.lineTo(cx, y - 26); ctx.closePath(); ctx.fill();
    rrect(ctx, cx - 70, y - 14, cx + 70, y + 20, 17, '#ffe27a', T.INK, 2);
    text2(ctx, cx, y + 4, `出牌中${'．'.repeat(1 + (Math.floor(now / 350) % 3))}`, 21, T.INK, null);
  }

  drawTurnCue(now) {
    const g = this.game;
    if (!g || g.difficulty === 'tutorial') return;
    const mine = g.currentPlayer === 0 && !g.gameOver;
    if (this.cueGame !== g || this.cueMine !== mine) {     // 換手的瞬間
      this.cueGame = g; this.cueMine = mine; this.cueT0 = 0;
    }
    if (!mine || this.modal || this.introOn(now)) return;
    if (!this.cueT0) {
      if (this.busy) return;                                // 等出牌動畫播完再喊
      this.cueT0 = now; sfx.play('turn');
      try { if (navigator.vibrate) navigator.vibrate([60, 50, 90]); } catch { /* 不支援 */ }
    }
    const k = (Math.sin(now / 200) + 1) / 2;
    ctx.save();                                             // 畫面四周的金色呼吸框
    ctx.strokeStyle = '#ffe27a'; ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 30; ctx.lineWidth = 6 + 5 * k; ctx.globalAlpha = 0.55 + 0.45 * k;
    ctx.strokeRect(4, 66, W - 8, H - 70); ctx.restore();
    rrect(ctx, EDGE + 26, 414, EDGE + 186, 444, 15, '#ffe27a', T.INK, 2);
    text2(ctx, EDGE + 106, 430, '▶ 輪到你', 20, T.INK, null);

    const t = now - this.cueT0;
    if (t >= CUE_MS || !(this.online ? A.bannerMulti : A.bannerSolo)) return;
    const inK = Math.min(1, t / 220), out = Math.max(0, (t - (CUE_MS - 300)) / 300);
    const dx = (1 - inK) * (1 - inK) * -W * 0.6 + out * out * W * 0.6;
    ctx.save(); ctx.globalAlpha = 1 - out; ctx.translate(dx, 0);
    ctx.fillStyle = 'rgba(20,12,4,0.86)'; ctx.fillRect(0, 370, W, 100);
    ctx.fillStyle = '#ffe27a'; ctx.fillRect(0, 370, W, 4); ctx.fillRect(0, 466, W, 4);
    const note = g.pendingDraw && g.mustDraw ? `要抽 ${g.pendingDraw} 張，有能接的牌可以疊加` : g.pendingSkip ? '被跳過攻擊，看看能不能接' : '';
    text2(ctx, W / 2, note ? 406 : 420, '輪到你了！', note ? 54 : 66, '#ffe27a', T.INK, 'center', TITLE_FONT);
    if (note) text2(ctx, W / 2, 448, note, 22, T.PAPER, null, 'center', UI_FONT, 'normal');
    ctx.restore();
  }
}
