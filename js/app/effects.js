// 動畫與特效：出牌/抽牌動畫、彈出文字、彩帶
import { sfx } from '../audio/sfx.js';
import { COLOR_HEX, CONF_COLORS, DRAGON_GOLD, H, ZH_COLOR } from '../config/constants.js';
import { W, getDiscC, getDrawC, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { easeOutCubic, hexToRgb } from '../utils/math.js';

const fxRgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`; };
let fxReducedCache = null;
const fxReducedMotion = () => {      // 系統設定「減少動態效果」時，不震動、不閃暗畫面
  if (fxReducedCache === null) fxReducedCache = !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  return fxReducedCache;
};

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
          this.triggerSpecialPopup(act.card, act);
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
      if (act.pen && n >= 2) this.triggerPenaltyImpact(act, k, end);   // 吃下 +2 / +4：牌真的撞進手牌時才有撞擊演出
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

  addPopup(text, color, px = 64, opts = {}) {
    this.popups.push({ text, color, px, t0: performance.now() + (opts.delay || 0), dur: opts.dur || 900, pos: opts.pos || null, sub: opts.sub || null });
  }

  triggerSpecialPopup(card, act = null) {
    const v = card.value;
    if ((v === "+2" || v === "Wild+4") && act && !act.dragonBlock && this.triggerAttackFx(card, act)) return;
    if (v === "Skip") this.addPopup("跳過！", T.GOLD);
    else if (v === "Reverse") this.addPopup("迴轉！", T.GOLD);
    else if (v === "+2") this.addPopup("+2", COLOR_HEX[card.color], 80);
    else if (v === "Wild+4") this.addPopup("+4", T.PAPER, 80);
    else if (v === "Wild") this.addPopup(`變成${ZH_COLOR[this.game.currentColor]}色`, COLOR_HEX[this.game.currentColor]);
  }

  // ---- +2 / +4 特效 ----
  // 打出時：只在受罰者旁邊顯示「+N（累計 +M）」，因為對方還可能疊加，這時還沒有任何牌進手牌
  // 真正抽牌時：牌背飛進手牌（抽牌動畫），每張落地都有撞擊、震動；4 張以上另有畫面變暗與墨色暈染
  fxSeatPos(p) { return p === 0 ? [W / 2, 596] : getOppPos()[p]; }

  triggerAttackFx(card, act) {
    const g = this.game;
    if (!g) return false;
    const victim = g.gameOver ? (typeof g.nextIndex === "function" ? g.nextIndex(act.player) : null) : g.currentPlayer;
    if (victim == null || victim === act.player || victim < 0 || victim > 3) return false;
    const plus4 = card.value === "Wild+4", own = plus4 ? 4 : 2;
    const total = g.mustDraw && g.pendingDraw ? g.pendingDraw : own;
    const to = this.fxSeatPos(victim);
    sfx.play(plus4 ? "atk4" : "atk2");
    const pos = victim === 0 ? [W / 2, 410] : [to[0], victim === 2 ? 232 : 214];
    this.addPopup(plus4 ? "+4" : "+2", plus4 ? T.GOLD : COLOR_HEX[card.color], plus4 ? 104 : 88, { dur: plus4 ? 1250 : 1000, pos, sub: total > own ? `累計 +${total}` : null });
    return true;
  }

  triggerPenaltyImpact(act, k, end) {
    const g = this.game, big = act.count >= 4, now = performance.now();
    const col = big ? T.GOLD : (COLOR_HEX[g && g.currentColor] || T.GOLD);
    if (!this.fx) this.fx = [];
    for (let j = 0; j < k; j++) this.fx.push({ kind: "land", t0: now + j * 90, dur: 260, to: end, k: j, col, plus4: big, victim: act.player, final: j === k - 1 });
    if (big) this.fx.push({ kind: "dim", t0: now, dur: 1100, mine: act.player === 0 });
    sfx.play(big ? "hit4" : "hit2");
  }

  // 一張牌撞上：設定畫面震動 / 座位震動，回傳要新增的特效（衝擊環、墨暈）
  fxImpact(e, now) {
    const reduced = fxReducedMotion();
    if (!reduced) {
      this.shake = { t0: now, dur: e.final ? (e.plus4 ? 560 : 380) : 220, amp: e.final ? (e.plus4 ? 12 : 6) : (e.plus4 ? 5 : 3) };
      if (!this.seatShake) this.seatShake = {};
      this.seatShake[e.victim] = { t0: now, dur: 460, amp: e.plus4 ? 10 : 7 };
    }
    const jitter = e.plus4 ? [(e.k - 1.5) * 22, ((e.k * 37) % 5 - 2) * 9] : [0, 0];
    const at = [e.to[0] + jitter[0], e.to[1] + jitter[1]];
    return [e.plus4 ? { kind: "ink", t0: now, dur: 850, at, col: e.col } : { kind: "ring", t0: now, dur: 560, at, col: e.col }];
  }

  // 畫面整體震動偏移
  shakeOffset(now) {
    const s = this.shake;
    if (!s) return null;
    const t = (now - s.t0) / s.dur;
    if (t >= 1) { this.shake = null; return null; }
    const a = s.amp * (1 - t) * (1 - t);
    return [Math.sin(now * 0.09) * a, Math.cos(now * 0.11) * a * 0.6];
  }

  // 單一座位（被打的人）的手牌區震動偏移
  seatShakeOffset(seat, now) {
    const s = this.seatShake && this.seatShake[seat];
    if (!s) return null;
    const t = (now - s.t0) / s.dur;
    if (t >= 1) { delete this.seatShake[seat]; return null; }
    const a = s.amp * (1 - t) * (1 - t);
    return [Math.sin(now * 0.12) * a, Math.cos(now * 0.1) * a * 0.5];
  }

  drawFx(now) {
    if (!this.fx || this.fx.length === 0) return;
    const spawn = [];
    this.fx = this.fx.filter((e) => {
      const t = (now - e.t0) / e.dur;
      if (t < 0) return true;
      if (t >= 1) { if (e.kind === "land") spawn.push(...this.fxImpact(e, now)); return false; }
      if (e.kind === "land") {
        // 不畫東西：真正的牌由抽牌動畫負責，這裡只在落地的瞬間觸發撞擊
      } else if (e.kind === "ring") {
        const r = 22 + 96 * easeOutCubic(t), a = 1 - t;
        ctx.save();
        ctx.strokeStyle = fxRgba(e.col, a); ctx.lineWidth = 3 + 9 * (1 - t);
        ctx.beginPath(); ctx.arc(e.at[0], e.at[1], r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = fxRgba("#f3ead8", a * 0.7); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(e.at[0], e.at[1], r * 0.62, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 8; k++) {                                            // 放射狀火花
          const ang = k * Math.PI / 4 + 0.3, r0 = r * 0.7, r1 = r * 0.7 + 26 * (1 - t);
          ctx.beginPath(); ctx.moveTo(e.at[0] + Math.cos(ang) * r0, e.at[1] + Math.sin(ang) * r0);
          ctx.lineTo(e.at[0] + Math.cos(ang) * r1, e.at[1] + Math.sin(ang) * r1); ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === "ink") {
        const r = 46 + 150 * easeOutCubic(t), a = Math.pow(1 - t, 0.8);
        ctx.save();
        const gr = ctx.createRadialGradient(e.at[0], e.at[1], 0, e.at[0], e.at[1], r);
        gr.addColorStop(0, `rgba(14,12,11,${0.92 * a})`);
        gr.addColorStop(0.62, `rgba(14,12,11,${0.7 * a})`);
        gr.addColorStop(1, "rgba(14,12,11,0)");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(e.at[0], e.at[1], r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = fxRgba(e.col, a * 0.8); ctx.lineWidth = 2 + 3 * (1 - t);
        ctx.beginPath(); ctx.arc(e.at[0], e.at[1], r * 0.82, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (e.kind === "dim" && !fxReducedMotion()) {
        const a = Math.pow(Math.sin(Math.PI * t), 0.7);
        ctx.save();
        ctx.fillStyle = `rgba(8,7,6,${0.5 * a})`; ctx.fillRect(0, 0, W, H);
        if (e.mine) {                                                            // 被打的是你：四周泛紅
          const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, W * 0.62);
          gr.addColorStop(0, "rgba(200,62,55,0)"); gr.addColorStop(1, `rgba(200,62,55,${0.55 * a})`);
          ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
      }
      return true;
    });
    if (spawn.length) this.fx.push(...spawn);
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
