// 指標輸入（觸控/滑鼠）命中判斷
import { sfx } from '../audio/sfx.js';
import { EMOTES, H, TABLE_CH, TABLE_CW } from '../config/constants.js';
import { W, getDrawC } from '../config/layout.js';
import { canvas } from '../core/canvas.js';

export class InputMixin {
  handlePointer(clientX, clientY) {
    sfx.init();
    if (performance.now() < this.inputLockUntil) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const mx = (clientX - rect.left) * (W / rect.width);
    const my = (clientY - rect.top) * (H / rect.height);

    if (this.screen === "game" && this.emoteMenuOpen && !this.modal) {
      const mx1 = 36, my1 = 178, cols = 3, cw = 148, ch = 50, gap = 8;
      const mw = cols * cw + (cols + 1) * gap, mh = 4 * ch + 5 * gap + 34;
      if (mx >= mx1 && mx <= mx1 + mw && my >= my1 && my <= my1 + mh) {
        for (let idx = 0; idx < 12; idx++) {
          const r = Math.floor(idx / cols), c = idx % cols;
          const bx = mx1 + gap + c * (cw + gap), by = my1 + 34 + gap + r * (ch + gap);
          if (mx >= bx && mx <= bx + cw && my >= by && my <= by + ch) {
            if (idx < EMOTES.length) this.sendEmote(0, EMOTES[idx]);
            else { sfx.play("click"); this.emoteMenuOpen = false; }
            return;
          }
        }
        return;
      } else this.emoteMenuOpen = false;
    }

    const list = this.modal ? this.ovBtns : this.btns;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (b.disabled) continue;
      const hw = (b.hitW || b.w) / 2;
      const hh = (b.hitH || b.h) / 2;
      if (Math.abs(mx - b.cx) <= hw && Math.abs(my - b.cy) <= hh) { b.cmd(); return; }
    }
    if (this.screen === "game" && this.canAct()) {
      if (this.handLayout) {
        const [x0, step, n, cw, base, ch] = this.handLayout;
        if (this.selectedIdx !== null && this.selectedIdx < n) {
          const selPos = this.handPos[this.selectedIdx];
          if (selPos && mx >= selPos[0] - 4 && mx <= selPos[0] + cw + 4 && my >= selPos[1] - 32 && my <= selPos[1] + ch + 8) {
            this.onCardTap(this.selectedIdx);
            return;
          }
        }
        if (my >= base - 56 && my <= base + ch + 12) {
          for (let i = n - 1; i >= 0; i--) {
            const xi = x0 + step * i;
            if (mx >= xi && mx <= xi + cw) { this.onCardTap(i); return; }
          }
        }
      }
      const [dx, dy] = getDrawC();
      if (Math.abs(mx - dx) <= TABLE_CW / 2 + 16 && Math.abs(my - dy) <= TABLE_CH / 2 + 16) {
        this.onPlayerDraw(); return;
      }
      this.selectedIdx = null;
    }
  }
}
