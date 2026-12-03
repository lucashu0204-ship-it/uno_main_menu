// 回合流程：玩家操作、AI 回合、UNO 喊聲
import { sfx } from '../audio/sfx.js';
import { CH, CW, EMOTES, NAILONG_OBJ, TRAIN_OBJ } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';

export class GameplayMixin {
  onSortHand() {
    if (!this.game || this.modal) return;
    this.selectedIdx = null;
    if (this.online) {
      // 多人：請伺服器排序，避免本地 index 與伺服器手牌順序脫節
      this.autoSort = true;
      if (this.net) this.net.send({ t: 'sort' });
      sfx.play("play");
      return;
    }
    this.autoSort = true;
    this.game.sortHand(0);
    sfx.play("play");
  }

  onCardTap(idx) {
    const g = this.game;
    const card = g.hands[0][idx];
    if (!g.canPlay(card)) {
      g.message = "這張牌不能出！";
      sfx.play("error");
      this.selectedIdx = null;
      this.flashIdx = idx; this.flashTimer = 6;
      return;
    }
    const now = performance.now();
    if (this.selectedIdx !== idx) {
      this.selectedIdx = idx; this.selectedTime = now;
      g.message = `已選取【${card.name()}】，再點一次即可出牌`;
      sfx.play("select");
      return;
    }
    if (now - this.selectedTime < 160) return;
    this.selectedIdx = null;
    if (card.isWild()) this.askColor(idx);
    else this.humanPlay(idx, null);
  }

  humanPlay(idx, color) {
    if (this.online) return this.onlinePlay(idx, color);
    this.clearTurnTimer();
    const g = this.game;
    const pos = this.handPos[idx] || [W / 2 - CW / 2, 540];
    const start = [pos[0] + CW / 2, pos[1] + CH / 2];
    const prevColor = g.currentColor;
    this.busy = true;
    if (!g.playCard(0, idx, color)) { this.busy = false; return; }
    if (g.hands[0].length === 1) {
      g.unoPending = 0;
      clearTimeout(this.unoTimer);
      const unoGrace = g.difficulty === "easy" ? 4000 : 2500;
      this.unoTimer = setTimeout(() => {
        if (this.game === g && !g.gameOver && g.unoPending === 0) {
          g.unoPending = null;
          const pColor = g.currentColor;
          g.drawFromPile(0, 2);
          g.message = "你忘了喊 UNO！罰抽 2 張";
          sfx.play("error");
          this.triggerActionAnim(g.lastAction, pColor, () => {});
        }
      }, unoGrace);
    }
    this.triggerActionAnim(g.lastAction, prevColor, () => this.nextTurn(), start);
  }

  onPlayerDraw() {
    if (!this.canAct()) return;
    if (this.online) {
      this.selectedIdx = null;
      this.busy = true; // 防連點：等伺服器回傳 state / error 再解開
      if (this.net) this.net.send({ t: "draw" });
      return;
    }
    this.clearTurnTimer();
    const g = this.game;
    this.selectedIdx = null;
    this.busy = true;
    const prevColor = g.currentColor;
    g.playerDraw();
    this.triggerActionAnim(g.lastAction, prevColor, () => this.nextTurn());
    if (g.difficulty === "hard") {
      setTimeout(() => this.triggerHardTaunt(), 420);
    }
  }

  triggerHardTaunt() {
    const g = this.game;
    if (!g || g.gameOver || g.difficulty !== "hard") return;
    [1, 2, 3].forEach((p, i) => {
      setTimeout(() => {
        if (this.game === g && !g.gameOver) this.sendEmote(p, TRAIN_OBJ, "菜就多練");
      }, i * 140);
    });
  }

  onCallUno() {
    const g = this.game;
    if (!g || g.gameOver || this.modal) return;
    if (this.online) { if (this.net) this.net.send({ t: "uno" }); return; }
    if (g.unoPending === 0) {
      g.unoPending = null;
      g.message = "UNO！！";
      sfx.play("uno");
      this.addPopup("UNO!", T.GOLD, 92);
    } else if ([1, 2, 3].includes(g.unoPending)) {
      const p = g.unoPending;
      g.unoPending = null;
      const prevColor = g.currentColor;
      g.drawFromPile(p, 2);
      g.message = `抓到對手 ${p} 忘喊 UNO！罰抽 2 張`;
      sfx.play("uno");
      this.addPopup("抓到了！", T.GOLD, 70);
      this.triggerActionAnim(g.lastAction, prevColor, () => {});
    } else g.message = "現在不需要喊 UNO";
  }

  nextTurn() {
    const g = this.game;
    if (!g || this.screen !== "game") return;
    if (g.gameOver) {
      this.busy = true;
      this.clearTurnTimer();
      this.aiTimer = setTimeout(() => this.showResult(), 450);
      return;
    }
    if (g.currentPlayer === 0) {
      this.busy = false;
      this.startTurnTimer();
    } else {
      this.busy = true;
      this.clearTurnTimer();
      this.aiTimer = setTimeout(() => this.aiStep(), 850);
    }
  }

  aiStep() {
    const g = this.game;
    if (!g || this.screen !== "game") return;
    if (this.modal) { this.aiTimer = setTimeout(() => this.aiStep(), 250); return; }
    if (g.gameOver || g.currentPlayer === 0) { this.nextTurn(); return; }
    const p = g.currentPlayer;
    const prevColor = g.currentColor;
    g.aiPlay(p);
    const chance = g.difficulty === "easy" ? 0.45 : (g.difficulty === "hard" ? 0.1 : 0.18);
    if (Math.random() < chance) {
      let pick;
      if (g.difficulty === "easy" && Math.random() < 0.7) {
        pick = NAILONG_OBJ;
      } else {
        const pool = EMOTES.filter(e => e.id !== "nailong");
        pick = pool[Math.floor(Math.random() * pool.length)];
      }
      setTimeout(() => {
        if (this.game === g && !g.gameOver) this.sendEmote(p, pick);
      }, 400 + Math.random() * 700);
    }
    this.triggerActionAnim(g.lastAction, prevColor, () => this.nextTurn());
  }
}