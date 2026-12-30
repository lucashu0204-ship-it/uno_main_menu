// 動畫與特效：出牌/抽牌動畫、彈出文字、彩帶
import { sfx } from '../audio/sfx.js';
import { COLOR_HEX, CONF_COLORS, DRAGON_GOLD, H, TITLE_FONT, ZH_COLOR } from '../config/constants.js';
import { W, getDiscC, getDrawC, getOppPos } from '../config/layout.js';
import { T } from '../config/theme.js';
import { canvas, ctx } from '../core/canvas.js';
import { rrect, text2 } from '../render/primitives.js';
import { easeOutCubic, hexToRgb } from '../utils/math.js';

const FADE_MS = 520;   // 切換畫面的交叉淡化長度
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
    this.trackAction(act);
    const discC = getDiscC();
    if (act.kind === "ban") {                        // 連 ban 接不住：停回合
      const pos = act.player === 0 ? [W / 2, 410] : [oppPos[act.player][0], act.player === 2 ? 232 : 214];
      this.addPopup(`停 ${act.count} 回合`, T.SHU, 60, { pos });
      sfx.play("error"); setTimeout(done, 450); return;
    }
    if (act.kind === "pass") { setTimeout(done, 150); return; }    // 抽到能出但不出
    if (act.kind === "play") {
      sfx.play("play");
      this.holdTop = true;
      this.ovColor = prevColor;
      const start = customStart || oppPos[act.player];
      this.anims.push({
        card: act.card, start, end: discC, t0: performance.now(), dur: 300 * this.pace(),
        done: () => {
          this.holdTop = false; this.ovColor = null;
          this.triggerSpecialPopup(act.card, act);
          this.afterPlayFx(act);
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
          card: null, start: drawC, end, t0: performance.now() + j * 90 * this.pace(), dur: 260 * this.pace(),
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

  // 快速模式：動畫與等待時間縮短
  pace() { return this.game && this.game.rules && this.game.rules.fast ? 0.5 : 1; }

  addPopup(text, color, px = 64, opts = {}) {
    this.popups.push({ text, color, px, t0: performance.now() + (opts.delay || 0) * this.pace(), dur: (opts.dur || 900) * this.pace(), pos: opts.pos || null, sub: opts.sub || null });
  }

  triggerSpecialPopup(card, act = null) {
    const v = card.value;
    if ((v === "+2" || v === "Wild+4") && act && !act.dragonBlock && this.triggerAttackFx(card, act)) return;
    if (v === "Skip") this.addPopup(this.game.pendingSkip > 0 ? `連 ban ×${this.game.pendingSkip}` : "跳過！", T.GOLD);
    else if (v === "Reverse") { this.addPopup("迴轉！", T.GOLD); this.triggerReverseFx(); }
    else if (v === "+2") this.addPopup("+2", COLOR_HEX[card.color], 80);
    else if (v === "Wild+4") this.addPopup("+4", T.PAPER, 80);
    else if (v === "Wild") { this.addPopup(`變成${ZH_COLOR[this.game.currentColor]}色`, COLOR_HEX[this.game.currentColor]); this.triggerWildFx(); }
  }

  // 出牌後的氣氛：有人剩 2 / 1 張時心跳；AI 喊 UNO 時蓋章
  afterPlayFx(act) {
    const g = this.game;
    if (!g || g.gameOver || g.difficulty === "tutorial" || !g.hands[act.player]) return;
    const seatPos = (p) => (p === 0 ? [W / 2, 450] : [getOppPos()[p][0], p === 2 ? 262 : 250]);
    if (act.jump) { this.addPopup("搶出！", T.SHU, 72, { pos: seatPos(act.player) }); sfx.play("uno"); }
    if (act.swap) { this.addPopup("交換手牌！", T.GOLD, 60, { delay: 150 }); this.triggerReverseFx(); }
    if (act.rotate) { this.addPopup("手牌輪轉！", T.GOLD, 60, { delay: 150 }); this.triggerReverseFx(); }
    const n = g.hands[act.player].length;
    if (n === 1 && act.player !== 0 && g.unoPending !== act.player) this.triggerUnoFx(act.player);
    else if (n === 1 || n === 2) sfx.play("heart");
  }

  // 迴轉：兩道箭頭沿桌面繞一圈，方向就是新的出牌方向
  triggerReverseFx() {
    const g = this.game;
    if (!g) return;
    sfx.play("rev");
    if (!this.fx) this.fx = [];
    this.fx.push({ kind: "rev", t0: performance.now(), dur: 950, at: getDiscC(), dir: g.direction === 1 ? 1 : -1 });
  }

  // 變色牌：新顏色從棄牌堆往外暈開（+4 也會指定顏色，所以一起用）
  triggerWildFx(withSound = true) {
    const g = this.game, col = g && COLOR_HEX[g.currentColor];
    if (!col) return;
    if (withSound) sfx.play("wild");
    if (!this.fx) this.fx = [];
    this.fx.push({ kind: "bloom", t0: performance.now(), dur: 1000, at: getDiscC(), col });
  }

  // UNO！：時間短暫定格（畫面變暗）、蓋上大印章、放射線
  triggerUnoFx(seat) {
    sfx.play("uno");
    if (!this.fx) this.fx = [];
    this.fx.push({ kind: "uno", t0: performance.now(), dur: 1100, at: seat === 0 ? [W / 2, 452] : getOppPos()[seat], seat });
  }

  // 桌邊的方向指示：金色小箭頭沿著牌桌緩緩流動
  drawDirectionFlow(now) {
    const g = this.game;
    if (!g || g.gameOver) return;
    const dir = g.direction === 1 ? 1 : -1;
    const dt = this.flowT ? Math.min(60, now - this.flowT) : 0;
    this.flowT = now;
    this.flowA = (this.flowA || 0) + (fxReducedMotion() ? 0 : dt * 0.00014) * dir;
    const cx = W / 2, cy = 335, rx = 468, ry = 188, n = 14;
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = fxRgba(T.GOLD, 0.2);
    for (let i = 0; i < n; i++) {
      const a = this.flowA + (i * Math.PI * 2) / n, px = cx + rx * Math.cos(a), py = cy + ry * Math.sin(a);
      let tx = -rx * Math.sin(a) * dir, ty = ry * Math.cos(a) * dir; const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
      const nx = ty, ny = -tx;
      ctx.beginPath();
      ctx.moveTo(px - tx * 11 + nx * 10, py - ty * 11 + ny * 10); ctx.lineTo(px + tx * 7, py + ty * 7); ctx.lineTo(px - tx * 11 - nx * 10, py - ty * 11 - ny * 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 有人只剩 1～2 張：畫面邊緣泛紅並隨心跳脈動
  drawTension(now) {
    const g = this.game;
    if (!g || this.screen !== "game" || g.gameOver || g.difficulty === "tutorial") return;
    let min = 99;
    for (let p = 0; p < 4; p++) { if (g.absent && g.absent[p]) continue; if (g.hands[p]) min = Math.min(min, g.hands[p].length); }
    if (min > 2 || min < 1) return;
    const lvl = min === 1 ? 1 : 0.5, pulse = fxReducedMotion() ? 0.7 : 0.55 + 0.45 * Math.sin(now / (min === 1 ? 230 : 340));
    ctx.save();
    const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.6);
    gr.addColorStop(0, "rgba(215,45,35,0)"); gr.addColorStop(1, `rgba(215,45,35,${0.5 * lvl * pulse})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // ---- +2 / +4 特效 ----
  // 打出時：只在受罰者旁邊顯示「+N（累計 +M）」，因為對方還可能疊加，這時還沒有任何牌進手牌
  // 真正抽牌時：牌背飛進手牌（抽牌動畫），每張落地都有撞擊、震動；4 張以上另有畫面變暗與墨色暈染
  fxSeatPos(p) { return p === 0 ? [W / 2, 596] : getOppPos()[p]; }

  // 同一個人連續兩次以上讓同一位玩家抽牌 → 「針對他！」
  noteCombo(g, by, victim) {
    const last = g.combo;
    g.combo = last && last.by === by && last.victim === victim ? { by, victim, n: last.n + 1 } : { by, victim, n: 1 };
    const n = g.combo.n;
    if (n < 2) return;
    setTimeout(() => {
      if (this.game !== g || g.gameOver) return;
      this.addPopup(victim === 0 ? "針對你！" : "針對他！", "#ff5a48", 80, { dur: 1600, pos: [W / 2, 410], sub: `${g.nameOf(by)} 連續 ${n} 次讓${victim === 0 ? "你" : ` ${g.nameOf(victim)} `}抽牌` });
      sfx.play("dragon");
    }, 650);
  }

  triggerAttackFx(card, act) {
    const g = this.game;
    if (!g) return false;
    const victim = g.gameOver ? (typeof g.nextIndex === "function" ? g.nextIndex(act.player) : null) : g.currentPlayer;
    if (victim == null || victim === act.player || victim < 0 || victim > 3) return false;
    const plus4 = card.value === "Wild+4", own = plus4 ? 4 : 2;
    const total = g.mustDraw && g.pendingDraw ? g.pendingDraw : own;
    const to = this.fxSeatPos(victim);
    this.noteCombo(g, act.player, victim);
    sfx.play(plus4 ? "atk4" : "atk2");
    const pos = victim === 0 ? [W / 2, 410] : [to[0], victim === 2 ? 232 : 214];
    this.addPopup(plus4 ? "+4" : "+2", plus4 ? T.GOLD : COLOR_HEX[card.color], plus4 ? 104 : 88, { dur: plus4 ? 1250 : 1000, pos, sub: total > own ? `累計 +${total}` : null });
    if (plus4) this.triggerWildFx(false);
    return true;
  }

  triggerPenaltyImpact(act, k, end) {
    const g = this.game, big = act.count >= 4, now = performance.now();
    const col = big ? T.GOLD : (COLOR_HEX[g && g.currentColor] || T.GOLD);
    if (!this.fx) this.fx = [];
    for (let j = 0; j < k; j++) this.fx.push({ kind: "land", t0: now + j * 90 * this.pace(), dur: 260 * this.pace(), to: end, k: j, col, plus4: big, victim: act.player, final: j === k - 1 });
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

  // 點擊回饋（畫在最上層）：點擊處擴散的圓形漣漪。即使按下後畫面立刻切換也看得到
  drawTapFx(now) {
    if (!this.tapFx || this.tapFx.length === 0) return;
    this.tapFx = this.tapFx.filter((e) => {
      const t = (now - e.t0) / 520;
      if (t >= 1) return false;
      const r = 12 + 66 * easeOutCubic(t), a = 1 - t;
      ctx.save();
      ctx.fillStyle = fxRgba("#f4d35e", 0.28 * a); ctx.beginPath(); ctx.arc(e.x, e.y, r * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = fxRgba("#f4d35e", 0.85 * a); ctx.lineWidth = 3.5 * (1 - t) + 1; ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return true;
    });
  }

  // 切換畫面：舊畫面淡出、新畫面同時淡入（交叉淡化，中間不會變暗）
  // 每一格開始繪圖前呼叫：畫布上還是上一格的舊畫面，發現要切換時先留一張快照
  captureFade(now) {
    const modal = this.modal === "confirmQuit" && this.quitFrom === "result" ? "result" : this.modal;
    const page = ["profile", "tracks", "solorules", "difficulty", "result", "online", "lobby", "netinfo"].includes(modal) ? modal : "";   // 全畫面的子頁面也算換畫面
    const key = this.screen + "|" + (this.screen === "game" ? this.gameKey() : "") + "|" + page;
    if (key === this.fadeKey) return;
    const first = this.fadeKey === undefined;
    this.fadeKey = key; this.fadeT0 = now; this.fadeSnap = null;
    if (first) return;
    const snap = this.snapCanvas || (this.snapCanvas = document.createElement("canvas"));
    snap.width = canvas.width; snap.height = canvas.height;
    const sctx = snap.getContext && snap.getContext("2d");
    if (sctx) { sctx.drawImage(canvas, 0, 0); this.fadeSnap = snap; }
  }

  drawScreenFade(now) {
    const a = this.fadeAlpha(now);
    if (a <= 0) { this.fadeSnap = null; return; }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(this.fadeSnap, 0, 0); ctx.restore();
  }

  // 舊畫面還剩多少不透明度（1 → 0）
  fadeAlpha(now) {
    if (this.fadeT0 == null || !this.fadeSnap) return 0;
    const t = Math.max(0, (now - this.fadeT0) / FADE_MS);
    return t >= 1 ? 0 : 1 - t * t * (3 - 2 * t);
  }
  gameKey() {
    if (!this.game) return "";
    if (!this.game.__fadeId) this.game.__fadeId = (this.fadeSeq = (this.fadeSeq || 0) + 1);
    return String(this.game.__fadeId);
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
      } else if (e.kind === "rev") {
        const k = easeOutCubic(t), R = 74 + 86 * k, a = 1 - t * t, sweep = Math.PI * 0.62;
        ctx.save(); ctx.lineCap = "round";
        for (const off of [0, Math.PI]) {
          const a1 = off + e.dir * k * Math.PI * 1.4, a0 = a1 - e.dir * sweep;
          ctx.strokeStyle = fxRgba("#f4d35e", 0.95 * a); ctx.lineWidth = 3 + 8 * (1 - t);
          ctx.beginPath(); ctx.arc(e.at[0], e.at[1], R, a0, a1, e.dir < 0); ctx.stroke();
          const tipX = e.at[0] + R * Math.cos(a1), tipY = e.at[1] + R * Math.sin(a1), tx = -Math.sin(a1) * e.dir, ty = Math.cos(a1) * e.dir, nx = Math.cos(a1), ny = Math.sin(a1);
          ctx.fillStyle = fxRgba("#f4d35e", 0.95 * a); ctx.beginPath();
          ctx.moveTo(tipX + tx * 20, tipY + ty * 20); ctx.lineTo(tipX + nx * 14, tipY + ny * 14); ctx.lineTo(tipX - nx * 14, tipY - ny * 14); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      } else if (e.kind === "bloom") {
        const k = easeOutCubic(t), r = 50 + W * 0.42 * k, a = Math.pow(1 - t, 1.2);
        ctx.save();
        const gr = ctx.createRadialGradient(e.at[0], e.at[1], 0, e.at[0], e.at[1], r);
        gr.addColorStop(0, fxRgba(e.col, 0.85 * a)); gr.addColorStop(0.55, fxRgba(e.col, 0.5 * a)); gr.addColorStop(1, fxRgba(e.col, 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(e.at[0], e.at[1], r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = fxRgba(e.col, 0.9 * a); ctx.lineWidth = 5 * (1 - t) + 1; ctx.beginPath(); ctx.arc(e.at[0], e.at[1], r * 0.62, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (e.kind === "uno") {
        const k = Math.min(t / 0.2, 1), sc = 1 + (1 - easeOutCubic(k)) * 1.6, a = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
        ctx.save();
        if (!fxReducedMotion() && t < 0.5) { ctx.fillStyle = `rgba(8,7,6,${0.4 * Math.sin(Math.PI * t / 0.5)})`; ctx.fillRect(0, 0, W, H); }   // 時間定格：短暫變暗
        ctx.strokeStyle = fxRgba("#f4d35e", 0.6 * (1 - Math.min(t / 0.5, 1))); ctx.lineWidth = 3;
        for (let i = 0; i < 14; i++) {                                                                                                     // 放射線
          const ang = (i / 14) * Math.PI * 2, r0 = 70 + 60 * easeOutCubic(Math.min(t / 0.5, 1)), r1 = r0 + 60;
          ctx.beginPath(); ctx.moveTo(e.at[0] + Math.cos(ang) * r0, e.at[1] + Math.sin(ang) * r0); ctx.lineTo(e.at[0] + Math.cos(ang) * r1, e.at[1] + Math.sin(ang) * r1); ctx.stroke();
        }
        ctx.globalAlpha = a; ctx.translate(e.at[0], e.at[1]); ctx.rotate(-0.12); ctx.scale(sc, sc);
        rrect(ctx, -112, -44, 112, 44, 14, T.SHU, T.GOLD, 5);
        text2(ctx, 0, 2, "UNO!", 66, "#fff4d6", "#3b0a10", "center", TITLE_FONT);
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
