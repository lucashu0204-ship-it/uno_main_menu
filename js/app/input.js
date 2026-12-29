// 指標輸入（觸控/滑鼠）命中判斷
import { sfx } from '../audio/sfx.js';
import { H, TABLE_CH, TABLE_CW } from '../config/constants.js';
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
      const list = this.myEmotes();
      const { mx1, my1, cols, rows, cw, ch, gap, mw, mh } = emoteMenuGeom(list.length + 1);
      if (mx >= mx1 && mx <= mx1 + mw && my >= my1 && my <= my1 + mh) {
        for (let idx = 0; idx < rows * cols; idx++) {
          const r = Math.floor(idx / cols), c = idx % cols;
          const bx = mx1 + gap + c * (cw + gap), by = my1 + 40 + gap + r * (ch + gap);
          if (mx >= bx && mx <= bx + cw && my >= by && my <= by + ch) {
            if (idx < list.length) this.sendEmote(0, list[idx]);
            else if (idx === rows * cols - 1) { sfx.play("click"); this.emoteMenuOpen = false; }
            return;
          }
        }
        return;
      } else this.emoteMenuOpen = false;
    }

    if (!this.tapFx) this.tapFx = [];
    this.tapFx.push({ kind: "tap", x: mx, y: my, t0: performance.now() });          // 任何點擊都有漣漪回饋
    if (this.tapFx.length > 12) this.tapFx.shift();

    if (this.isPage() && this.startDrag(mx, my)) return;
    if (this.modal === "result" && this.skipFinale()) { this.lockInput(200); return; }
    this.endIntro();                                        // 點一下收起入場特效（照常處理這次點擊）
    if (this.handleThrowTap(mx, my)) return;

    const list = this.modal ? this.ovBtns : this.btns;
    let best = null, bestD = Infinity;             // 點擊範圍重疊時，選「離中心最近」的按鍵
    for (const b of list) {
      if (b.scroll || (b.disabled && !b.hint)) continue;
      const g = btnGeom(b);
      const dx = Math.abs(mx - b.cx) / (g.hitW / 2), dy = Math.abs(my - b.cy) / (g.hitH / 2);
      if (dx <= 1 && dy <= 1 && Math.max(dx, dy) < bestD) { bestD = Math.max(dx, dy); best = b; }
    }
    if (best && best.disabled) {                       // 停用的按鍵：用提示說明原因（而不是毫無反應）
      sfx.play("error");
      if (this.screen === "game") this.addPopup(best.hint, "#f4acb7", 44);
      else this.toast = { text: best.hint, t0: performance.now() };
      return;
    }
    if (best) {
      // 按下回饋：記下按鈕的位置與大小（不是按鈕物件）。按下後畫面常會重建按鈕，綁物件的話回饋會立刻消失
      this.pressed = { b: best, t: performance.now(), geo: { cx: best.cx, cy: best.cy, w: best.w, h: best.h } };
      try { if (navigator.vibrate) navigator.vibrate(10); } catch { /* 不支援 */ }
      if (best.gesture) { this.gestureCmd = { fn: best.cmd, t: performance.now() }; return; }   // 複製 / 分享：等手指放開再執行
      best.cmd(); return;
    }
    // 搶出：不是你的回合時，點到可以搶的牌就直接出（搶的是速度，點一下就好）
    if (this.screen === "game" && !this.modal && !this.reconnect && this.handLayout && this.game && this.game.currentPlayer !== 0 && (this.online || !this.anims.length)) {
      const [x0, step, n, cw, base, ch] = this.handLayout;
      if (my >= base - 60 && my <= base + ch + 12) {
        for (let i = n - 1; i >= 0; i--) {
          const xi = x0 + step * i;
          if (mx >= xi && mx <= xi + cw) { if (this.game.canJumpIn(0, this.game.hands[0][i])) this.onJumpTap(i); return; }
        }
      }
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

  // 放在畫布上的 Y 座標（滑動用）
  canvasY(clientY) { const r = canvas.getBoundingClientRect(); return (clientY - r.top) * (H / r.height); }
  handleMove(clientY) { if (this.drag) this.moveDrag(this.canvasY(clientY)); }
  handleWheel(dy) { if (this.isPage()) this.scrollBy(dy); }

  // 需要「使用者操作」的動作（複製、分享）：iOS 等瀏覽器只承認手指「放開」或點擊事件，按下時執行會被擋
  flushGesture() {
    const g = this.gestureCmd; this.gestureCmd = null;
    if (g && performance.now() - g.t < 3000) g.fn();
  }
}
