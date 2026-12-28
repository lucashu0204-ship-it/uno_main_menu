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
    this.ovBtns = [
      { cx: W / 2 - 130, cy: H / 2 + 270, w: 240, h: 58, text: armed ? "再按一次確認重設" : "重設戰績", style: armed ? "solid" : "ghost", color: T.SHU, px: 20,
        cmd: () => { sfx.play("click"); if (this.statsArm) { resetStats(); this.statsArm = false; } else this.statsArm = true; this.openStats(); } },
      { cx: W / 2 + 130, cy: H / 2 + 270, w: 200, h: 58, text: "關閉", style: "solid", color: T.SHU, px: 22,
        cmd: () => { sfx.play("click"); this.closeStats(); } }
    ];
  }

  drawStats(x1, top, x2) {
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
      ctx.translate(W / 2, y1 + 80); ctx.rotate(t * 0.25);
      for (let i = 0; i < 14; i++) {
        ctx.rotate((Math.PI * 2) / 14); ctx.fillStyle = `rgba(244,211,94,${0.11 * Math.min(t, 1)})`;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-28, -320); ctx.lineTo(28, -320); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
}
