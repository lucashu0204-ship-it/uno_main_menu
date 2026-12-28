// 結算畫面：單局、累計賽、多人、連續對戰共用一套版面
import { drawMenuBg } from '../render/menuBg.js';
import { drawWashiBg } from '../render/table.js';
import { DIFF_FULL, DIFF_LABEL, TITLE_FONT, UI_FONT } from '../config/constants.js';
import { W } from '../config/layout.js';
import { STATS, statsRate } from '../config/stats.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { scoreRound } from '../game/scoring.js';
import { drawFace } from '../render/avatar.js';
import { drawBack, drawCard } from '../render/cards.js';
import { drawFramed } from '../render/frames.js';
import { rrect, text2 } from '../render/primitives.js';
import { blend, easeOutBack } from '../utils/math.js';

const MEDAL = ['#d4af37', '#b8bcc4', '#b87333', '#6a6256'];
const ease = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);

export class ResultMixin {
  // 把四種模式整理成同一份資料
  resultData() {
    const g = this.game, m = this.matchResultView(), sr = this.seriesResultView();
    const round = m ? m.last : (g.round || scoreRound(g));
    const winner = g.winner, tut = g.difficulty === 'tutorial';
    const slots = [0, 1, 2, 3].filter((l) => !(g.absent && g.absent[l]));
    const left = (p) => (round.per[p] ? round.per[p].cards : g.hands[p].length);
    slots.sort((a, b) => (a === winner ? -1 : b === winner ? 1 : left(a) - left(b)));
    const series = m || sr, champ = series && series.over ? series.champion : -1;
    const good = tut || (champ >= 0 ? champ === 0 : winner === 0);
    return { g, m, sr, round, winner, tut, slots, left, champ, good };
  }

  renderResult(now) {
    const d = this.resultData(), { g, m, sr, round, winner, tut, champ, good } = d;
    const t = (now - this.vicT0) / 1000;
    const x1 = W / 2 - 560, x2 = W / 2 + 560;
    // 整頁：不透明背景，看不到後面的牌桌
    if (!drawMenuBg(ctx)) drawWashiBg(ctx);
    ctx.fillStyle = 'rgba(8,10,14,0.55)'; ctx.fillRect(0, 0, W, 720);
    this.drawVictoryFx(t, 0, 0, W, 720, good);

    const over = champ >= 0;
    const big = tut ? '教學完成' : over ? (champ === 0 ? '奪冠' : '落敗') : (m || sr) ? (winner === 0 ? '本局勝利' : '本局惜敗') : (winner === 0 ? '勝利' : '惜敗');
    const s = Math.max(easeOutBack(Math.min(t / 0.7, 1)), 0.05);
    text2(ctx, W / 2, 92, big, 92 * s, good ? T.GOLD : T.PAPER, good ? '#3a2a08' : T.INK, 'center', TITLE_FONT);
    const mode = this.online ? (sr ? `連續對戰 第 ${sr.played} / ${sr.total} 場` : `房間 ${this.roomCode}`)
      : m ? `累計賽 第 ${round.round} 局・目標 ${m.target} 分` : (DIFF_FULL[g.difficulty] || '普通模式');
    let sub = winner === 0 ? '你最先把手牌出完了' : `${g.nameOf(winner)} 先出完手牌`;
    if (tut) sub = '你已經學會基本規則，去挑戰電腦吧！';
    else if (over) sub = champ === 0 ? '恭喜拿下整場比賽！' : `冠軍是 ${g.nameOf(champ)}`;
    else if (sr) sub += `・${this.nextAt ? Math.max(0, Math.ceil((this.nextAt - now) / 1000)) : 0} 秒後下一場`;
    text2(ctx, W / 2, 156, `${mode}　｜　${sub}`, 24, T.PAPER, null, 'center', UI_FONT, 'normal');

    this.drawResultWinner(d, x1 + 24, t);
    d.slots.forEach((p, i) => this.drawResultRow(d, p, i, x1 + 334, 204 + i * 92, x2 - 24, t));
    this.drawResultStats(d, x1 + 24, x2 - 24);
    if (this.boardOpen) this.drawBoard();
  }

  drawResultWinner(d, x, t) {
    const { g, winner, round, tut } = d, cx = x + 145;
    rrect(ctx, x, 196, x + 290, 568, 16, '#3a2c0c', T.GOLD, 2.5);
    const y = 318, pop = Math.max(0.05, easeOutBack(Math.min(t / 0.8, 1)));
    ctx.save(); ctx.translate(cx, y); ctx.scale(pop, pop);
    if (!drawFramed(ctx, 0, 0, 58, drawFace(ctx, 0, 0, 58, this.faceOf(winner), T.GOLD), this.frameOf(winner))) {
      ctx.fillStyle = T.INK; ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
      text2(ctx, 0, 2, String(g.nameOf(winner)).slice(0, 1), 56, T.GOLD, null, 'center', TITLE_FONT);
    }
    ctx.fillStyle = T.GOLD; ctx.strokeStyle = T.INK; ctx.lineWidth = 2; ctx.beginPath();      // 王冠
    [[-34, -72], [-42, -108], [-18, -90], [0, -114], [18, -90], [42, -108], [34, -72]].forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    text2(ctx, cx, 418, String(g.nameOf(winner)).slice(0, 7), 34, T.PAPER, null);
    const title = winner === 0 && !this.online ? this.myTitle() : g.titles && g.titles[winner];
    if (title) text2(ctx, cx, 450, title, 20, T.GOLD, null, 'center', UI_FONT, 'normal');
    if (tut) return;
    text2(ctx, cx, 502, `+${Math.round(round.points * ease((t - 0.4) / 1.2))}`, 62, T.GOLD, T.INK, 'center', TITLE_FONT);
    const record = winner === 0 && round.points > 0 && round.points >= STATS.bestRound;
    text2(ctx, cx, 545, record ? '★ 個人單局最高分' : '本局得分', 20, record ? T.GOLD : T.MUTED, null, 'center', UI_FONT, 'normal');
  }

  drawResultRow(d, p, rank, x, y, x2, t) {
    const { g, m, sr, round, winner } = d, k = ease((t - 0.2 - rank * 0.18) / 0.45);
    if (!k) return;
    const win = p === winner, me = p === 0, per = round.per[p];
    ctx.save(); ctx.globalAlpha = k; ctx.translate((1 - k) * 90, 0);
    rrect(ctx, x, y, x2, y + 84, 14, win ? '#4a3810' : me ? blend(T.WOOD, '#2b5b7e', 0.45) : T.WOOD, win || me ? T.GOLD : T.GOLD_DARK, win ? 2.5 : 1.2);
    ctx.fillStyle = MEDAL[rank]; ctx.beginPath(); ctx.arc(x + 32, y + 42, 19, 0, Math.PI * 2); ctx.fill();
    text2(ctx, x + 32, y + 43, String(rank + 1), 24, rank < 3 ? '#2a1a05' : T.PAPER, null);
    const face = drawFramed(ctx, x + 92, y + 42, 26, drawFace(ctx, x + 92, y + 42, 26, this.faceOf(p)), this.frameOf(p));
    const nx = x + (face ? 134 : 66);
    text2(ctx, nx, y + 29, String(g.nameOf(p)).slice(0, 5) + (me && this.online ? '（你）' : ''), 26, win ? T.GOLD : T.PAPER, null, 'left');
    text2(ctx, nx, y + 62, win ? '出完手牌！' : `剩 ${d.left(p)} 張${per ? `・${per.pts} 分` : ''}`, 19, win ? T.GOLD : T.MUTED, null, 'left', UI_FONT, 'normal');

    // 攤開剩牌（最多 7 張，其餘用數字表示）
    if (!win) {
      const n = d.left(p), show = Math.min(n, 6);
      for (let i = 0; i < show; i++) {
        if (t < 0.6 + rank * 0.18 + i * 0.07) break;
        const card = g.hands[p][i], cx = x + 290 + i * 44;
        if (card && card.color) drawCard(ctx, cx, y + 5, 52, 74, card); else drawBack(ctx, cx, y + 5, 52, 74, 0);
      }
      if (n > show) text2(ctx, x + 300 + show * 44, y + 43, `+${n - show}`, 24, T.PAPER, null, 'left');
    }

    const rx = x2 - 20;
    if (m) {
      const bw = 130, frac = Math.min(1, m.scores[p] / m.target) * ease((t - 0.8) / 0.9);
      text2(ctx, rx, y + 28, `${m.scores[p]} / ${m.target}`, 22, T.PAPER, null, 'right');
      rrect(ctx, rx - bw, y + 54, rx, y + 68, 7, T.INK, null);
      if (frac > 0) rrect(ctx, rx - bw, y + 54, rx - bw + Math.max(14, bw * frac), y + 68, 7, me ? T.GOLD : '#4d8fbd', null);
    } else if (sr) {
      text2(ctx, rx, y + 28, `累計 ${sr.points[p]} 分`, 22, T.PAPER, null, 'right');
      for (let i = 0; i < sr.total; i++) {
        ctx.beginPath(); ctx.arc(rx - 10 - (sr.total - 1 - i) * 26, y + 60, 9, 0, Math.PI * 2);
        ctx.fillStyle = i < sr.wins[p] ? T.GOLD : T.INK; ctx.fill();
      }
    }
    ctx.restore();
  }

  // 本局數據、戰績與新解鎖
  drawResultStats(d, x, x2) {
    const { g, tut } = d, a = g.ach;
    if (!tut && a) {
      const sec = Math.max(0, Math.round(((a.t1 || performance.now()) - a.t0) / 1000));
      const chips = [['出牌', a.played], ['抽牌', a.drew], ['最多手牌', a.maxHand], ['用時', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`]];
      chips.forEach(([label, v], i) => {
        const cx = x + i * 150;
        rrect(ctx, cx, 578, cx + 140, 624, 10, T.INK, T.GOLD_DARK, 1);
        text2(ctx, cx + 12, 602, label, 18, T.MUTED, null, 'left', UI_FONT, 'normal');
        text2(ctx, cx + 128, 602, String(v), 23, T.PAPER, null, 'right');
      });
    }
    const st = STATS.rounds[this.online ? 'online' : g.difficulty];
    if (!tut && st) text2(ctx, x2, 590, `${this.online ? '多人' : DIFF_LABEL[g.difficulty]} ${st.w} 勝 / ${st.g} 局（${statsRate(st)}%）`, 18, T.PAPER, null, 'right', UI_FONT, 'normal');
    if (!tut) text2(ctx, x2, 616, `目前連勝 ${STATS.streak}`, 18, T.GOLD, null, 'right', UI_FONT, 'normal');
    const u = this.roundUnlocks;
    if (u.length) text2(ctx, W / 2, 185, `🏆 本局解鎖：${u.slice(0, 3).join('、')}${u.length > 3 ? ` 等 ${u.length} 項` : ''}`, 19, T.GOLD, T.INK, 'center', UI_FONT);
  }
}
