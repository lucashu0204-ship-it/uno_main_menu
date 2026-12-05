// 指標輸入（觸控/滑鼠）命中判斷
import { sfx } from '../audio/sfx.js';
import { EMOTES, H, TABLE_CH, TABLE_CW } from '../config/constants.js';
import { W, emoteMenuGeom, getDrawC } from '../config/layout.js';
import { btnGeom } from '../render/buttons.js';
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
      const { mx1, my1, cols, cw, ch, gap, mw, mh } = emoteMenuGeom();
      if (mx >= mx1 && mx <= mx1 + mw && my >= my1 && my <= my1 + mh) {
        for (let idx = 0; idx < 12; idx++) {
          const r = Math.floor(idx / cols), c = idx % cols;
          const bx = mx1 + gap + c * (cw + gap), by = my1 + 40 + gap + r * (ch + gap);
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
    let best = null, bestD = Infinity;             // 點擊範圍重疊時，選「離中心最近」的按鍵
    for (const b of list) {
      if (b.disabled) continue;
      const g = btnGeom(b);
      const dx = Math.abs(mx - b.cx) / (g.hitW / 2), dy = Math.abs(my - b.cy) / (g.hitH / 2);
      if (dx <= 1 && dy <= 1 && Math.max(dx, dy) < bestD) { bestD = Math.max(dx, dy); best = b; }
    }
    if (best) {
      this.pressed = { b: best, t: performance.now() };   // 按下回饋 + 手機震動
      try { if (navigator.vibrate) navigator.vibrate(10); } catch { /* 不支援 */ }
      best.cmd(); return;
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
