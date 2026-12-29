// 入場特效：開局時亮出每位玩家的頭像框與稱號（點一下收起）
import { TITLE_FONT, UI_FONT } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { drawFace } from '../render/avatar.js';
import { drawFramed } from '../render/frames.js';
import { rrect, text2 } from '../render/primitives.js';
import { easeOutBack } from '../utils/math.js';

const INTRO_MS = 2600;

export class IntroMixin {
  startIntro() { this.intro = { game: this.game, t0: performance.now() }; }
  endIntro() { this.intro = null; }
  introOn(now) { return !!(this.intro && this.intro.game === this.game && now - this.intro.t0 < INTRO_MS); }

  drawIntro(now) {
    if (!this.introOn(now) || this.modal) return;
    const g = this.game, t = now - this.intro.t0, out = Math.max(0, (t - (INTRO_MS - 300)) / 300);
    const slots = [0, 1, 2, 3].filter((p) => !(g.absent && g.absent[p]));
    ctx.save(); ctx.globalAlpha = Math.min(1, t / 200) * (1 - out);
    ctx.fillStyle = 'rgba(10,6,4,0.88)'; ctx.fillRect(0, 164, W, 336);
    ctx.fillStyle = T.GOLD; ctx.fillRect(0, 164, W, 4); ctx.fillRect(0, 496, W, 4);
    text2(ctx, W / 2, 200, '對局開始', 40, T.GOLD, T.INK, 'center', TITLE_FONT);
    slots.forEach((p, i) => {
      const k = Math.max(0, Math.min(1, (t - 150 - i * 160) / 420));
      if (!k) return;
      const x = W / 2 + (i - (slots.length - 1) / 2) * 255, y = 318 + (1 - easeOutBack(k)) * 90;
      ctx.save(); ctx.globalAlpha *= k;
      const name = String(g.nameOf(p));
      if (!drawFramed(ctx, x, y, 52, drawFace(ctx, x, y, 52, this.faceOf(p), T.GOLD), this.frameOf(p))) {
        ctx.fillStyle = T.WOOD; ctx.strokeStyle = T.GOLD_DARK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        text2(ctx, x, y + 2, name.slice(-1), 46, T.PAPER, null, 'center', TITLE_FONT);
      }
      const title = p === 0 && !this.online ? this.myTitle() : g.titles && g.titles[p];
      text2(ctx, x, 418, name.slice(0, 7), 30, T.PAPER, null);
      if (title) { rrect(ctx, x - 90, 446, x + 90, 478, 16, '#4a3810', T.GOLD, 1.5); text2(ctx, x, 462, title, 19, '#ffe9a8', null, 'center', UI_FONT, 'normal'); }
      ctx.restore();
    });
    ctx.restore();
  }
}
