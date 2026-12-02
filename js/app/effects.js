// 動畫與特效：出牌/抽牌動畫、彈出文字、彩帶
import { sfx } from '../audio/sfx.js';
import { COLOR_HEX, CONF_COLORS, DRAGON_GOLD, H, ZH_COLOR } from '../config/constants.js';
import { W, getDiscC, getDrawC, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';

export class EffectsMixin {
  triggerActionAnim(act, prevColor, done, customStart = null) {
    if (!act) { done(); return; }
    const oppPos = getOppPos();
    const drawC = getDrawC();
    const discC = getDiscC();
    if (act.kind === "play") {
      sfx.play("play");
      this.holdTop = true;
      this.ovColor = prevColor;
      const start = customStart || oppPos[act.player];
      this.anims.push({
        card: act.card, start, end: discC, t0: performance.now(), dur: 300,
        done: () => {
          this.holdTop = false; this.ovColor = null;
          this.triggerSpecialPopup(act.card);
          if (act.dragonBlock) this.triggerDragonBlock(act.dragonBlock);
          done();
        }
      });
    } else {
      const n = act.count;
      if (n <= 0) { done(); return; }
      sfx.play("draw");
      this.ovHide = [act.player, n];
      const end = act.player === 0 ? [W / 2, 620] : oppPos[act.player];
      const k = Math.min(n, 4);
      for (let j = 0; j < k; j++) {
        this.anims.push({
          card: null, start: drawC, end, t0: performance.now() + j * 90, dur: 260,
          done: j === k - 1 ? () => { this.ovHide = null; done(); } : null
        });
      }
    }
  }

  triggerDragonBlock(db) {
    sfx.play("dragon");
    this.addPopup("奶龍無敵！反彈攻擊！", DRAGON_GOLD, 56);
    this.emotes = this.emotes.filter(e => e.player !== 0);
    this.emotes.push({
      player: 0, stamp: "龍", text: "我是奶龍！", bg: DRAGON_GOLD, fg: "#9e2520",
      isDragon: true, t0: performance.now(), dur: 2200
    });
    const oppPos = getOppPos();
    const drawC = getDrawC();
    const end = oppPos[db.victim];
    const k = Math.min(db.count, 4);
    for (let j = 0; j < k; j++) {
      this.anims.push({
        card: null, start: drawC, end, t0: performance.now() + 200 + j * 90, dur: 260, done: null
      });
    }
  }

  addPopup(text, color, px = 64) { this.popups.push({ text, color, px, t0: performance.now(), dur: 900 }); }

  triggerSpecialPopup(card) {
    const v = card.value;
    if (v === "Skip") this.addPopup("跳過！", T.GOLD);
    else if (v === "Reverse") this.addPopup("迴轉！", T.GOLD);
    else if (v === "+2") this.addPopup("+2", COLOR_HEX[card.color], 80);
    else if (v === "Wild+4") this.addPopup("+4", T.PAPER, 80);
    else if (v === "Wild") this.addPopup(`變成${ZH_COLOR[this.game.currentColor]}色`, COLOR_HEX[this.game.currentColor]);
  }

  spawnConfetti(burst) {
    const col = CONF_COLORS[Math.floor(Math.random() * CONF_COLORS.length)];
    if (burst) {
      const left = Math.random() < 0.5;
      const ang = (55 + Math.random() * 25) * Math.PI / 180;
      const sp = 14 + Math.random() * 12;
      this.parts.push({ x: left ? 0 : W, y: H * 0.95, vx: Math.cos(ang) * sp * (left ? 1 : -1), vy: -Math.sin(ang) * sp, s: 8 + Math.random() * 6, ph: Math.random() * 6.28, col });
    } else {
      this.parts.push({ x: Math.random() * W, y: -10, vx: (Math.random() - 0.5) * 2, vy: 1.5 + Math.random() * 1.5, s: 8 + Math.random() * 6, ph: Math.random() * 6.28, col });
    }
  }
}
