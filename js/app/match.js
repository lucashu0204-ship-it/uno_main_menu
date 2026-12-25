// 累計賽與戰績：賽制設定、每局結算、結算畫面、戰績畫面
import { sfx } from '../audio/sfx.js';
import { DIFF_FULL, DIFF_LABEL, H, TITLE_FONT, UI_FONT } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { STATS, loadMatchTarget, recordMatch, recordRound, resetStats, saveMatchTarget, statsRate, statsTotal } from '../config/stats.js';
import { ctx } from '../core/canvas.js';
import { MATCH_TARGETS, matchWinner, scoreRound } from '../game/scoring.js';
import { rrect, text2 } from '../render/primitives.js';
import { blend, easeOutBack } from '../utils/math.js';

export class MatchMixin {
  initMatch() { this.matchTarget = loadMatchTarget(); this.match = null; this.statsArm = false; this.advOpen = false; }

  setMatchTarget(t) {
    if (!MATCH_TARGETS.includes(t)) return;
    this.matchTarget = t; saveMatchTarget(t);
    sfx.play("click");
    this.buildDifficultyBtns();
  }

  // 新開一場（單局時 match 為 null）。教學與多人不使用累計賽
  beginMatch(difficulty) {
    const t = this.matchTarget;
    this.match = (difficulty === "tutorial" || difficulty === "online" || !t) ? null
      : { target: t, scores: [0, 0, 0, 0], round: 1, diff: difficulty, over: false, champion: -1, last: null };
  }

  startNextRound() {
    if (!this.match || this.match.over) return;
    this.match.round++;
    this.startNewGame(this.match.diff, { keepMatch: true });
  }

  // 這一局打完：算分、更新累計賽、記錄戰績（每個 game 只記一次）
  finishRound() {
    const g = this.game;
    if (!g || this.online || g.difficulty === "tutorial" || this.recordedGame === g) return;
    this.recordedGame = g;
    const r = scoreRound(g), humanWon = g.winner === 0;
    recordRound(g.difficulty, humanWon, humanWon ? r.points : 0);
    const m = this.match;
    if (!m) return;
    m.scores[r.winner] += r.points;
    m.last = { round: m.round, ...r };
    const champ = matchWinner(m.scores, m.target, r.winner);
    m.over = champ >= 0; m.champion = champ;
    if (m.over) recordMatch(g.difficulty, champ === 0);
  }

  matchResultView() {
    return this.match && this.match.last && !this.online && this.game && this.game.difficulty !== "tutorial" ? this.match : null;
  }

  // ---- 戰績畫面 ----
  openStats() {
    this.modal = "stats"; this.lockInput(200);
    const armed = !!this.statsArm;
    if (this.statsTab === "ach") { this.ovBtns = this.achBtns(); return; }
    if (this.statsTab === "col") { this.ovBtns = this.colBtns(); return; }
    this.ovBtns = [
      ...this.statsTabBtns(),
      { cx: W / 2 - 130, cy: H / 2 + 270, w: 240, h: 58, text: armed ? "再按一次確認重設" : "重設戰績", style: armed ? "solid" : "ghost", color: T.SHU, px: 20,
        cmd: () => { sfx.play("click"); if (this.statsArm) { resetStats(); this.statsArm = false; } else this.statsArm = true; this.openStats(); } },
      { cx: W / 2 + 130, cy: H / 2 + 270, w: 200, h: 58, text: "關閉", style: "solid", color: T.SHU, px: 22,
        cmd: () => { sfx.play("click"); this.closeStats(); } }
    ];
  }

  drawStats(x1, top, x2) {
    if (this.statsTab === "ach") return this.drawAchievements(x1, top);
    if (this.statsTab === "col") return this.drawCollection(x1, top);
    const y1 = top + 44;                                        // 上面留給分頁按鈕
    const cols = [x1 + 50, x1 + 270, x1 + 360, x1 + 450, x1 + 560];
    ctx.strokeStyle = blend(T.GOLD, T.WOOD, 0.55); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1 + 40, y1 + 118); ctx.lineTo(x2 - 40, y1 + 118); ctx.stroke();
    text2(ctx, cols[0], y1 + 96, "模式", 17, T.MUTED, null, "left", UI_FONT, "normal");
    ["局數", "勝場", "勝率"].forEach((s, i) => text2(ctx, cols[i + 1], y1 + 96, s, 17, T.MUTED, null, "center", UI_FONT, "normal"));
    text2(ctx, cols[4], y1 + 96, "整場 勝/場", 17, T.MUTED, null, "center", UI_FONT, "normal");
    ["easy", "normal", "hard", "online"].forEach((d, i) => this.drawStatsRow(cols, y1 + 146 + i * 40, DIFF_LABEL[d], STATS.rounds[d], STATS.matches[d], T.PAPER));
    const tr = statsTotal("rounds"), tm = statsTotal("matches");
    ctx.beginPath(); ctx.moveTo(x1 + 40, y1 + 288); ctx.lineTo(x2 - 40, y1 + 288); ctx.stroke();
    this.drawStatsRow(cols, y1 + 316, "合計", tr, tm, T.GOLD);
    text2(ctx, W / 2 - 150, y1 + 386, `目前連勝　${STATS.streak}`, 22, T.PAPER, null);
    text2(ctx, W / 2 + 150, y1 + 386, `最高連勝　${STATS.best}`, 22, T.PAPER, null);
    text2(ctx, W / 2 - 150, y1 + 428, `累計得分　${STATS.points}`, 22, T.PAPER, null);
    text2(ctx, W / 2 + 150, y1 + 428, `單局最高　${STATS.bestRound}`, 22, T.PAPER, null);
    text2(ctx, W / 2, y1 + 480, "單機與多人都會計入，教學不計。資料存在這台裝置上。", 15, T.MUTED, null, "center", UI_FONT, "normal");
  }

  drawStatsRow(cols, y, label, r, m, color) {
    text2(ctx, cols[0], y, label, 21, color, null, "left");
    text2(ctx, cols[1], y, String(r.g), 21, color, null);
    text2(ctx, cols[2], y, String(r.w), 21, color, null);
    text2(ctx, cols[3], y, r.g ? `${statsRate(r)}%` : "—", 21, color, null);
    text2(ctx, cols[4], y, `${m.w} / ${m.g}`, 21, color, null);
  }

  // 彩紙與旋轉光芒（單機累計賽與多人連續對戰的結算畫面共用）
  drawVictoryFx(t, x1, y1, x2, y2, good) {
    if (good && this.parts.length < 100 && Math.random() < 0.4) this.spawnConfetti(false);
    this.parts = this.parts.filter(p => {
      p.vx *= 0.985; p.vy = Math.min(p.vy + 0.35, 4.2); p.ph += 0.2;
      p.x += p.vx + Math.sin(p.ph) * 0.8; p.y += p.vy;
      if (p.y > H + 20) return false;
      ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s * 0.6, p.s * 0.35, p.ph, 0, Math.PI * 2); ctx.fill();
      return true;
    });
    if (good) {
      ctx.save(); ctx.beginPath(); ctx.rect(x1, y1, x2 - x1, y2 - y1); ctx.clip();
      ctx.translate(W / 2, y1 + 112); ctx.rotate(t * 0.25);
      for (let i = 0; i < 14; i++) {
        ctx.rotate((Math.PI * 2) / 14); ctx.fillStyle = `rgba(244,211,94,${0.11 * Math.min(t, 1)})`;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-28, -320); ctx.lineTo(28, -320); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }

  // ---- 多人連續對戰的每場結算畫面 ----
  drawSeriesResult(now, x1, y1, x2, y2) {
    const g = this.game, sr = g.series, R = g.round, t = (now - this.vicT0) / 1000;
    const won = g.winner === 0, champ = sr.over ? sr.champion : -1, good = sr.over ? champ === 0 : won;
    this.drawVictoryFx(t, x1, y1, x2, y2, good);

    text2(ctx, W / 2, y1 + 40, `連續對戰・第 ${sr.played} / ${sr.total} 場結束`, 18, T.GOLD, null);
    const s = Math.max(easeOutBack(Math.min(t / 0.9, 1)), 0.05);
    const big = sr.over ? (champ === 0 ? "奪冠" : "落敗") : (won ? "本場勝利" : "本場惜敗");
    text2(ctx, W / 2, y1 + 108, big, 84 * s, good ? T.GOLD : T.MUTED, good ? "#3a2a08" : T.INK, "center", TITLE_FONT);
    let sub;
    if (sr.over) sub = champ === 0 ? `恭喜！你拿下整場連續對戰（${sr.wins[0]} 勝）` : `冠軍：${g.nameOf(champ)}（${sr.wins[champ]} 勝・${sr.points[champ]} 分）`;
    else { const secs = this.nextAt ? Math.max(0, Math.ceil((this.nextAt - now) / 1000)) : 0; sub = `${secs} 秒後自動開始第 ${sr.played + 1} 場${g.isHost ? "（可按「馬上開始」）" : "（等房主或倒數結束）"}`; }
    text2(ctx, W / 2, y1 + 176, sub, 21, good ? T.PAPER : T.MUTED, null, "center", UI_FONT, "normal");

    const c = { name: x1 + 48, cards: x1 + 268, pts: x1 + 372, dots: x1 + 404 };
    const hy = y1 + 214;
    text2(ctx, c.name, hy, "玩家", 16, T.MUTED, null, "left", UI_FONT, "normal");
    text2(ctx, c.cards, hy, "剩牌", 16, T.MUTED, null, "center", UI_FONT, "normal");
    text2(ctx, c.pts, hy, "本場", 16, T.MUTED, null, "center", UI_FONT, "normal");
    text2(ctx, c.dots + 90, hy, "勝場", 16, T.MUTED, null, "center", UI_FONT, "normal");
    text2(ctx, x2 - 44, hy, "累計分", 16, T.MUTED, null, "right", UI_FONT, "normal");
    const slots = [0, 1, 2, 3].filter((l) => !(g.absent && g.absent[l]));
    slots.forEach((seat, i) => {
      const y = y1 + 262 + i * 46, per = R && R.per[seat], isW = seat === g.winner;
      if (isW) rrect(ctx, x1 + 28, y - 20, x2 - 28, y + 20, 8, blend(T.WOOD, T.GOLD, 0.2), null);
      text2(ctx, c.name, y, `${sr.over && seat === champ ? "★ " : ""}${String(g.nameOf(seat)).slice(0, 5)}${seat === 0 ? "（你）" : ""}`, 21, seat === 0 ? T.GOLD : T.PAPER, null, "left");
      const title = g.titles && g.titles[seat];
      if (title) text2(ctx, c.name, y + 15, title, 11, T.GOLD, null, "left", UI_FONT, "normal");
      text2(ctx, c.cards, y, isW ? "出完" : (per ? `${per.cards} 張・${per.pts} 分` : "—"), isW ? 20 : 17, isW ? T.GOLD : T.MUTED, null, "center", UI_FONT, "normal");
      text2(ctx, c.pts, y, isW && R ? `+${R.points}` : "—", 22, isW ? T.GOLD : T.MUTED, null);
      for (let k = 0; k < sr.total; k++) {                       // 勝場：每場一顆圓點，贏的那顆點亮
        const cx = c.dots + 90 + (k - (sr.total - 1) / 2) * 36, filled = k < sr.wins[seat];
        ctx.beginPath(); ctx.arc(cx, y, 10, 0, Math.PI * 2);
        if (filled) { ctx.fillStyle = seat === 0 ? T.GOLD : "#d9d4c4"; ctx.fill(); }
        else { ctx.strokeStyle = blend(T.WOOD, T.PAPER, 0.4); ctx.lineWidth = 2; ctx.stroke(); }
      }
      text2(ctx, x2 - 44, y, `${sr.points[seat]}`, 21, T.PAPER, null, "right");
    });
    const so = STATS.rounds.online;
    text2(ctx, W / 2, y2 - 106, `戰績・多人 ${so.w} 勝 / ${so.g} 局（${statsRate(so)}%）・目前連勝 ${STATS.streak}`, 15, T.MUTED, null, "center", UI_FONT, "normal");
  }

  // ---- 累計賽的每局結算畫面 ----
  drawMatchResult(now, x1, y1, x2, y2) {
    const m = this.match, g = this.game, L = m.last, t = (now - this.vicT0) / 1000;
    const won = L.winner === 0, champ = m.over ? m.champion : -1, good = m.over ? champ === 0 : won;

    this.drawVictoryFx(t, x1, y1, x2, y2, good);

    text2(ctx, W / 2, y1 + 40, `累計賽・第 ${L.round} 局・目標 ${m.target} 分・${DIFF_FULL[m.diff] || ""}`, 18, T.GOLD, null);
    const s = Math.max(easeOutBack(Math.min(t / 0.9, 1)), 0.05);
    const big = m.over ? (champ === 0 ? "奪冠" : "落敗") : (won ? "本局勝利" : "本局惜敗");
    text2(ctx, W / 2, y1 + 108, big, 84 * s, good ? T.GOLD : T.MUTED, good ? "#3a2a08" : T.INK, "center", TITLE_FONT);
    const sub = m.over ? (champ === 0 ? "恭喜！你拿下整場累計賽" : `${g.nameOf(champ)} 先累計到 ${m.target} 分`)
      : (won ? `你本局得 ${L.points} 分` : `${g.nameOf(L.winner)} 本局得 ${L.points} 分`);
    text2(ctx, W / 2, y1 + 176, sub, 21, good ? T.PAPER : T.MUTED, null, "center", UI_FONT, "normal");

    const c = { name: x1 + 48, cards: x1 + 250, pts: x1 + 360, bar0: x1 + 430, bar1: x1 + 640 };
    const hy = y1 + 214;
    text2(ctx, c.name, hy, "玩家", 16, T.MUTED, null, "left", UI_FONT, "normal");
    text2(ctx, c.cards, hy, "剩牌", 16, T.MUTED, null, "center", UI_FONT, "normal");
    text2(ctx, c.pts, hy, "本局", 16, T.MUTED, null, "center", UI_FONT, "normal");
    text2(ctx, (c.bar0 + c.bar1) / 2, hy, "累計", 16, T.MUTED, null, "center", UI_FONT, "normal");
    for (let seat = 0; seat < 4; seat++) {
      const y = y1 + 262 + seat * 46, per = L.per[seat], isW = seat === L.winner;
      if (isW) rrect(ctx, x1 + 28, y - 20, x2 - 28, y + 20, 8, blend(T.WOOD, T.GOLD, 0.2), null);
      text2(ctx, c.name, y, g.nameOf(seat), 21, seat === 0 ? T.GOLD : T.PAPER, null, "left");
      text2(ctx, c.cards, y, isW ? "出完" : `${per.cards} 張・${per.pts} 分`, isW ? 20 : 17, isW ? T.GOLD : T.MUTED, null, "center", UI_FONT, "normal");
      text2(ctx, c.pts, y, isW ? `+${L.points}` : "—", 22, isW ? T.GOLD : T.MUTED, null);
      rrect(ctx, c.bar0, y - 8, c.bar1, y + 8, 8, blend(T.WOOD, T.INK, 0.45), null);
      const frac = Math.min(1, m.scores[seat] / m.target);
      if (frac > 0) rrect(ctx, c.bar0, y - 8, c.bar0 + Math.max(16, (c.bar1 - c.bar0) * frac), y + 8, 8, seat === 0 ? T.GOLD : "#2b5b7e", null);
      text2(ctx, x2 - 44, y, `${m.scores[seat]} / ${m.target}`, 19, T.PAPER, null, "right");
    }
    const st = STATS.rounds[m.diff];
    if (st) text2(ctx, W / 2, y2 - 106, `戰績・${DIFF_LABEL[m.diff]} ${st.w} 勝 / ${st.g} 局（${statsRate(st)}%）・目前連勝 ${STATS.streak}`, 15, T.MUTED, null, "center", UI_FONT, "normal");
  }
}
