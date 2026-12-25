// 回合流程：玩家操作、AI 回合、UNO 喊聲
import { UNO_GRACE_MS } from '../game/UNOGame.js';
import { sfx } from '../audio/sfx.js';
import { noteUno } from '../config/progress.js';
import { H, CH, CW, EMOTES, NAILONG_OBJ, TRAIN_OBJ } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';

const AI_NEVER_EMOTES = ["nailong", "liuqi"];

export class GameplayMixin {
  onSortHand() {
    if (!this.game || this.modal) return;
    this.autoSort = true; this.game.sortHand(0); this.selectedIdx = null; sfx.play("play");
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
    else if (this.needsSwapTarget(card)) this.askSwapTarget(idx, false);
    else this.humanPlay(idx, null);
  }

  needsSwapTarget(card) {
    const g = this.game;
    return !!(g.rules && g.rules.sevenSwap) && card.value === "7" && g.hands[0].length > 1;
  }

  // 搶出：點一下可以搶的牌
  onJumpTap(idx) {
    const card = this.game.hands[0][idx];
    if (!card) return;
    if (this.needsSwapTarget(card)) this.askSwapTarget(idx, true);
    else this.doJump(idx, null);
  }

  // 7 換牌：選交換對象
  askSwapTarget(idx, jump) {
    const g = this.game, card = g.hands[0][idx];
    if (!card) return;
    this.modal = "swap"; this.swapPick = { card, jump }; this.lockInput(200);
    const foes = [1, 2, 3].filter((p) => !(g.absent && g.absent[p]));
    this.ovBtns = foes.map((p, i) => ({
      cx: W / 2 + (i - (foes.length - 1) / 2) * 190, cy: H / 2 - 2, w: 172, h: 92, text: `${Array.from(g.nameOf(p)).slice(0, 5).join("")}・${g.hands[p].length}張`, style: "solid", color: "#2b6e58", px: 20,
      cmd: () => {
        sfx.play("click"); this.modal = null; this.lockInput(200);
        const at = g.hands[0].indexOf(card);                        // 期間手牌可能重新整理過，用牌本身找位置
        const i2 = at >= 0 ? at : g.hands[0].findIndex((c) => c.color === card.color && c.value === card.value);
        if (i2 < 0) return;
        if (jump) this.doJump(i2, p); else this.humanPlay(i2, null, p);
      }
    }));
    this.ovBtns.push({ cx: W / 2, cy: H / 2 + 112, w: 140, h: 42, text: "取消", style: "ghost", px: 17, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); if (!this.online) this.resumeTurnTimer(); } });
  }

  // 搶出：多人送給伺服器裁定；單機直接處理
  doJump(idx, target) {
    if (this.online) return this.onlinePlay(idx, null, target, true);
    const g = this.game;
    if (!g || g.gameOver) return;
    const pos = this.handPos[idx] || [W / 2 - CW / 2, 540], start = [pos[0] + CW / 2, pos[1] + CH / 2], prevColor = g.currentColor;
    this.clearTurnTimer();
    if (!g.jumpIn(0, idx, target)) return;
    if (this.aiTimer) { clearTimeout(this.aiTimer); this.aiTimer = null; }
    if (this.jumpTimer) { clearTimeout(this.jumpTimer); this.jumpTimer = null; }
    this.selectedIdx = null; this.busy = true;
    this.afterHumanCard(g);
    this.triggerActionAnim(g.lastAction, prevColor, () => this.nextTurn(), start);
  }

  humanPlay(idx, color, target = null) {
    if (this.online) return this.onlinePlay(idx, color, target);
    if (this.game.difficulty === "tutorial") this.tutPlays = (this.tutPlays || 0) + 1;
    this.clearTurnTimer();
    const g = this.game;
    const pos = this.handPos[idx] || [W / 2 - CW / 2, 540];
    const start = [pos[0] + CW / 2, pos[1] + CH / 2];
    const prevColor = g.currentColor;
    this.busy = true;
    if (this.jumpTimer) { clearTimeout(this.jumpTimer); this.jumpTimer = null; }
    if (!g.playCard(0, idx, color, target)) { this.busy = false; return; }
    this.afterHumanCard(g);
    this.triggerActionAnim(g.lastAction, prevColor, () => this.nextTurn(), start);
  }

  // 你出牌之後：剩 1 張時進入喊 UNO 的兩秒規則
  afterHumanCard(g) {
    clearTimeout(this.unoTimer);
    if (g.hands[0].length === 1) {
      g.unoPending = 0; g.unoSince = Date.now();
      // 兩秒規則：2 秒內你可以先喊；超過 2 秒，對手才會（稍有反應時間後）抓你
      const lenient = g.difficulty === "easy" || g.difficulty === "tutorial";
      const react = lenient ? 1500 + Math.random() * 1500 : (g.difficulty === "hard" ? 150 + Math.random() * 450 : 300 + Math.random() * 900);
      this.unoTimer = setTimeout(() => {
        if (this.game === g && !g.gameOver && g.unoPending === 0) {
          g.unoPending = null;
          const catcher = 1 + Math.floor(Math.random() * 3), pColor = g.currentColor;
          g.drawFromPile(0, 2);
          g.message = `${g.nameOf(catcher)} 抓到你忘喊 UNO！罰抽 2 張`;
          sfx.play("error");
          this.triggerActionAnim(g.lastAction, pColor, () => {});
        }
      }, UNO_GRACE_MS + react);
    }
  }

  onPlayerDraw() {
    if (!this.canAct()) return;
    if (this.online) { this.selectedIdx = null; if (this.net) this.net.send({ t: "draw" }); return; }
    this.clearTurnTimer();
    if (this.jumpTimer) { clearTimeout(this.jumpTimer); this.jumpTimer = null; }
    const g = this.game;
    this.selectedIdx = null;
    this.busy = true;
    if (g.unoPending === 0) { g.unoPending = null; clearTimeout(this.unoTimer); }   // 抽牌了就不用喊 UNO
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
      }, i * 140 + Math.random() * 70);
    });
  }

  onCallUno() {
    const g = this.game;
    if (!g || g.gameOver || this.modal) return;
    if (g.unoPending === 0) { noteUno(); this.announce(); }
    if (this.online) { if (this.net) this.net.send({ t: "uno" }); return; }
    if (g.unoPending === 0) {
      g.unoPending = null;
      g.message = "UNO！！";
      this.triggerUnoFx(0);                                  // 定格 + 印章（含音效）
    } else if ([1, 2, 3].includes(g.unoPending)) {
      const p = g.unoPending;
      if (Date.now() < g.unoUntil()) {                       // 兩秒規則：對方還在緩衝期，不能抓
        g.message = `還不能抓！${g.nameOf(p)} 有 2 秒可以先喊`;
        sfx.play("error"); this.addPopup("還不能抓", "#f4acb7", 56);
        return;
      }
      g.unoPending = null;
      const prevColor = g.currentColor;
      g.drawFromPile(p, 2);
      g.message = `抓到 ${g.nameOf(p)} 忘喊 UNO！罰抽 2 張`;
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
    if (this.aiTimer) { clearTimeout(this.aiTimer); this.aiTimer = null; }
    if (this.jumpTimer) { clearTimeout(this.jumpTimer); this.jumpTimer = null; }
    const rules = g.rules || {};
    let delay = 850 * this.pace();
    if (rules.jumpIn && g.currentPlayer !== 0 && g.hands[0].some((c) => g.canJumpIn(0, c))) delay = Math.max(delay, 1700);   // 你能搶的時候，電腦多等一下
    if (g.currentPlayer === 0) {
      this.busy = false;
      this.startTurnTimer();
    } else {
      this.busy = true;
      this.clearTurnTimer();
      this.aiTimer = setTimeout(() => this.aiStep(), delay);
    }
    if (rules.jumpIn) this.scheduleSoloJump(g.currentPlayer === 0 ? 2400 : delay * 0.7);
  }

  // 單機：電腦手上有一樣的牌時，有一半機率搶出
  scheduleSoloJump(delay) {
    const g = this.game, top = g.topCard();
    if (this.online || this.jumpTop === top) return;
    this.jumpTop = top;
    const seat = [1, 2, 3].find((p) => p !== g.currentPlayer && g.hands[p].some((c) => g.canJumpIn(p, c)));
    if (seat === undefined || Math.random() > 0.5) return;
    this.jumpTimer = setTimeout(() => {
      this.jumpTimer = null;
      if (this.game !== g || g.gameOver || this.screen !== "game" || this.modal || g.topCard() !== top) return;
      const i = g.hands[seat].findIndex((c) => g.canJumpIn(seat, c)), prevColor = g.currentColor;
      if (i < 0 || !g.jumpIn(seat, i)) return;
      if (this.aiTimer) { clearTimeout(this.aiTimer); this.aiTimer = null; }
      this.clearTurnTimer(); this.busy = true; this.selectedIdx = null;
      this.triggerActionAnim(g.lastAction, prevColor, () => this.nextTurn());
    }, delay);
  }

  // 電腦隨機說的語錄：奶龍有專屬流程，「柳琪」只給玩家自己用，電腦不會主動說
  aiRandomEmote(difficulty) {
    if (difficulty === "easy" && Math.random() < 0.7) return NAILONG_OBJ;
    const pool = EMOTES.filter(e => !AI_NEVER_EMOTES.includes(e.id));
    return pool[Math.floor(Math.random() * pool.length)];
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
      const pick = this.aiRandomEmote(g.difficulty);
      setTimeout(() => {
        if (this.game === g && !g.gameOver) this.sendEmote(p, pick);
      }, 400 + Math.random() * 700);
    }
    this.triggerActionAnim(g.lastAction, prevColor, () => this.nextTurn());
  }
}
