// 語錄表情：選單、AI 回應、氣泡繪製
import { emoteMenuGeom } from '../config/layout.js';
import { sfx } from '../audio/sfx.js';
import { DRAGON_GOLD, EMOTES, NAILONG_OBJ } from '../config/constants.js';
import { W, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { rrect, text2 } from '../render/primitives.js';
import { blend, easeOutBack, easeOutCubic } from '../utils/math.js';

const TRAIN_RATE = [1, 0.93, 1.0, 1.08];   // 各座位喊「菜就多練」的音高（播放速度）
const TRAIN_PAN = [0, -0.65, 0, 0.65];      // 各座位的聲音位置：左家在左、右家在右、對家在中間

export class EmotesMixin {
  toggleEmoteMenu() {
    if (!this.game || this.game.gameOver || this.modal) return;
    sfx.play("click");
    this.emoteMenuOpen = !this.emoteMenuOpen;
  }

  sendEmote(playerIdx, emoteObj, customText = null, fromNet = false) {
    if (this.online && playerIdx === 0 && !fromNet) {   // 多人：交給伺服器廣播，收到回音才顯示
      if (this.net) this.net.send({ t: "emote", id: emoteObj.id });
      this.emoteMenuOpen = false; this.emoteCdUntil = performance.now() + 2500;
      return;
    }
    // 語錄覆寫只保留在 AI 端（AI 的「我才是奶龍」「菜就多練」由 customText 傳入），玩家按什麼就顯示什麼
    const text = customText || emoteObj.text;
    if (text === "菜就多練" && playerIdx !== 0 && this.game) this.achFlags().taunted = true;
    const isDragon = text.includes("奶龍");
    if (text === "我是奶龍") sfx.playVoice("nailong");
    else if (text === "我才是奶龍") sfx.playVoice("reply");
    else if (text === "菜就多練") sfx.playVoice("train", TRAIN_RATE[playerIdx] || 1, TRAIN_PAN[playerIdx] || 0);   // 和「我是／我才是」一樣每個人各喊一次：三個電腦錯開幾毫秒、音高略有不同，聽起來是一群人一起喊
    else if (text === "柳琪") sfx.playVoice("liuqi");
    else if (text === "總共八坪") sfx.playVoice("eight");
    else sfx.play(isDragon ? "nailong" : "emote");
    this.emotes = this.emotes.filter(e => e.player !== playerIdx);
    this.emotes.push({
      player: playerIdx, stamp: emoteObj.stamp, text,
      bg: isDragon ? DRAGON_GOLD : emoteObj.bg,
      fg: isDragon ? "#9e2520" : emoteObj.fg,
      isDragon, t0: performance.now(), dur: 2400
    });
    if (playerIdx === 0 && !this.online) {
      this.emoteMenuOpen = false;
      this.emoteCdUntil = performance.now() + 2500;
      this.triggerAiEmoteReply(emoteObj);
    }
  }

  triggerAiEmoteReply(playerEmote) {
    const g = this.game;
    if (!g || g.gameOver) return;

    if (g.difficulty === "easy") {
      // 奶龍模式：不管玩家說什麼都回「我是奶龍」；只有玩家說「我是奶龍」才回「我才是奶龍」
      const reply = playerEmote.id === "nailong" ? "我才是奶龍" : "我是奶龍";
      [1, 2, 3].forEach(p => {
        if (Math.random() < 0.7) {
          const delay = 550 + Math.random() * 1100;
          setTimeout(() => {
            if (this.game === g && !g.gameOver) this.sendEmote(p, NAILONG_OBJ, reply);
          }, delay);
        }
      });
      return;
    }

    [1, 2, 3].forEach(p => {
      const delay = 550 + Math.random() * 1100;
      if (playerEmote.id === "nailong") {
        if (Math.random() < 0.70) {
          setTimeout(() => {
            if (this.game === g && !g.gameOver) this.sendEmote(p, NAILONG_OBJ, "我才是奶龍");
          }, delay);
        }
      } else if (Math.random() < 0.45) {
        let replyPool = ["tea", "thanks", "bring"];
        if (playerEmote.id === "liuqi" || playerEmote.id === "train") replyPool = ["train", "bring"];
        else if (playerEmote.id === "hurry") replyPool = ["mercy", "train"];
        else if (playerEmote.id === "gg") replyPool = ["oops", "mercy", "train"];
        const pickId = replyPool[Math.floor(Math.random() * replyPool.length)];
        const pickObj = EMOTES.find(e => e.id === pickId);
        setTimeout(() => {
          if (this.game === g && !g.gameOver) this.sendEmote(p, pickObj);
        }, delay);
      }
    });
  }

  renderEmotes(now) {
    const g = this.game;
    const oppPos = getOppPos();
    this.emotes = this.emotes.filter(e => {
      const t = (now - e.t0) / e.dur;
      if (t >= 1) return false;
      const pop = easeOutBack(Math.min(t / 0.18, 1));
      const alpha = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22;
      let bx = W / 2, by = 435;
      if (e.player === 1) { bx = oppPos[1][0] + 150; by = oppPos[1][1] - 55; }
      else if (e.player === 2) { bx = oppPos[2][0] + 185; by = oppPos[2][1] + 10; }
      else if (e.player === 3) { bx = oppPos[3][0] - 150; by = oppPos[3][1] - 55; }
      else if (e.player === 0) { bx = W / 2; by = 400; }

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(bx, by - 12 * easeOutCubic(t));
      ctx.scale(pop, pop);

      const bw = Math.max(138, e.text.length * 22 + 58), bh = 46;
      const fill = e.isDragon ? "#fff3b0" : T.PAPER;
      const stroke = e.isDragon ? T.SHU : T.GOLD;
      rrect(ctx, -bw / 2, -bh / 2, bw / 2, bh / 2, 10, fill, stroke, 2.5);
      rrect(ctx, -bw / 2 + 8, -14, -bw / 2 + 36, 14, 5, e.bg, T.GOLD_DARK, 1);
      text2(ctx, -bw / 2 + 22, 0, e.stamp, 15, e.fg, null);
      text2(ctx, 14, 0, e.text, 17, T.INK, null);
      ctx.restore();
      return true;
    });

    const emBtn = this.btns.find(b => b.id === "emote");
    if (emBtn && g) {
      const cdLeft = Math.ceil((this.emoteCdUntil - now) / 1000);
      emBtn.disabled = g.gameOver || cdLeft > 0;
      emBtn.text = cdLeft > 0 ? `冷卻 ${cdLeft}s` : "語錄";
    }

    if (!this.emoteMenuOpen) return;
    const list = this.myEmotes();
    const { mx1, my1, cols, cw, ch, gap, mw, mh, rows } = emoteMenuGeom(list.length + 1);
    rrect(ctx, mx1 + 4, my1 + 8, mx1 + mw + 4, my1 + mh + 8, 14, "rgba(0,0,0,0.45)", null);
    rrect(ctx, mx1, my1, mx1 + mw, my1 + mh, 14, T.WOOD, T.GOLD, 2.5);
    text2(ctx, mx1 + mw / 2, my1 + 22, "選擇茶室語錄", 19, T.GOLD, null);
    list.forEach((em, idx) => {
      const r = Math.floor(idx / cols), c = idx % cols;
      const bx = mx1 + gap + c * (cw + gap);
      const by = my1 + 40 + gap + r * (ch + gap);
      rrect(ctx, bx, by, bx + cw, by + ch, 10, blend(T.LACQUER_IN, T.WOOD, 0.4), T.GOLD_DARK, 1.8);
      rrect(ctx, bx + 9, by + 14, bx + 45, by + 50, 7, em.bg, null);
      text2(ctx, bx + 27, by + 33, em.stamp, 19, em.fg, null);
      text2(ctx, bx + 54, by + 33, em.text, 18, T.PAPER, null, "left");
    });
    const cx = mx1 + gap + (cols - 1) * (cw + gap), cy = my1 + 40 + gap + (rows - 1) * (ch + gap);
    rrect(ctx, cx, cy, cx + cw, cy + ch, 10, T.SHU, T.GOLD_DARK, 1.8);
    text2(ctx, cx + cw / 2, cy + ch / 2, "關閉選單", 19, T.PAPER, null);
  }
}
