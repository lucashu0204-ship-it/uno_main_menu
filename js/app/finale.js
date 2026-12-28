// 最後一擊慢動作：結算前先放大定格最後那張牌，點一下可跳過
import { sfx } from '../audio/sfx.js';
import { TITLE_FONT, UI_FONT } from '../config/constants.js';
import { W, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { drawCard } from '../render/cards.js';
import { text2 } from '../render/primitives.js';
import { easeOutBack } from '../utils/math.js';

const FINALE_MS = 2200, FLIGHT = 1300;

export class FinaleMixin {
  startFinale() {
    const g = this.game, card = g && g.topCard();
    this.finale = card && g.difficulty !== 'tutorial' ? { t0: performance.now(), card, winner: g.winner, hit: false } : null;
  }

  skipFinale() {
    if (!this.finale) return false;
    this.finale = null; this.vicT0 = performance.now();
    return true;
  }

  // 播放中回傳 true（此時不畫結算）
  drawFinale(now) {
    const f = this.finale;
    if (!f) return false;
    const t = now - f.t0;
    if (t >= FINALE_MS) { this.skipFinale(); return false; }
    const from = f.winner === 0 ? [W / 2, 620] : getOppPos()[f.winner];
    const k = Math.min(1, t / FLIGHT), e = 1 - Math.pow(1 - k, 4);          // 越接近越慢
    ctx.fillStyle = `rgba(0,0,0,${0.78 * Math.min(1, t / 250)})`; ctx.fillRect(0, 0, W, 720);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 70 * e); ctx.fillRect(0, 720 - 70 * e, W, 70 * e);   // 電影黑邊
    const x = from[0] + (W / 2 - from[0]) * e, y = from[1] + (350 - from[1]) * e;
    if (k >= 1) {
      if (!f.hit) { f.hit = true; sfx.play('hit4'); }
      const r = (t - FLIGHT) / (FINALE_MS - FLIGHT);
      ctx.strokeStyle = `rgba(255,226,122,${1 - r})`; ctx.lineWidth = 10 * (1 - r) + 2;
      ctx.beginPath(); ctx.arc(W / 2, 350, 130 + r * 420, 0, Math.PI * 2); ctx.stroke();
    }
    const s = 0.7 + 1.5 * e;
    ctx.save(); ctx.translate(x, y); ctx.rotate((1 - e) * -1.6); ctx.scale(s, s);
    ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 40;
    drawCard(ctx, -64, -91, 128, 182, f.card);
    ctx.restore();
    if (k >= 1) {
      const pop = Math.max(0.05, easeOutBack(Math.min((t - FLIGHT) / 350, 1)));
      text2(ctx, W / 2, 118, '最後一擊！', 80 * pop, '#ffe27a', T.INK, 'center', TITLE_FONT);
      text2(ctx, W / 2, 602, `${this.game.nameOf(f.winner)} 出完手牌`, 32, T.PAPER, T.INK, 'center', UI_FONT);
    }
    return true;
  }
}
