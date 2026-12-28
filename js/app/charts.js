// 個人數據圖表
import { sfx } from '../audio/sfx.js';
import { TITLE_FONT, UI_FONT } from '../config/constants.js';
import { loadHistory } from '../config/history.js';
import { EDGE, W } from '../config/layout.js';
import { STATS, statsRate } from '../config/stats.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { rrect, text2 } from '../render/primitives.js';

const small = (x, y, s, color = T.MUTED, align = 'center', px = 20) => text2(ctx, x, y, s, px, color, null, align, UI_FONT, 'normal');
const box = (x, y, w, h, title) => {
  rrect(ctx, x, y, x + w, y + h, 16, T.WOOD, T.GOLD_DARK, 1.5);
  text2(ctx, x + 20, y + 30, title, 26, T.GOLD, null, 'left');
};

export class ChartsMixin {
  openCharts() {
    this.screen = 'chart'; this.modal = null; this.ovBtns = []; this.history = loadHistory();
    this.buildChartButtons(); this.lockInput(240);
  }

  buildChartButtons() {
    this.btns = [{ cx: 90 + EDGE * 2, cy: 46, w: 140, h: 54, compact: true, text: '返回', icon: 'back', style: 'ghost', px: 22, cmd: () => { sfx.play('click'); this.showMainMenu(); this.openProfile(); } }];
  }

  renderCharts() {
    const H = this.history || [], x = W / 2 - 560;
    ctx.fillStyle = 'rgba(8,10,14,0.45)'; ctx.fillRect(0, 0, W, 720);
    text2(ctx, W / 2, 46, '數據圖表', 40, T.GOLD, T.INK, 'center', TITLE_FONT);

    // 勝率走勢：每一點是到那局為止最近 10 局的勝率
    box(x, 90, 552, 300, '勝率走勢');
    small(x + 532, 120, '最近 10 局平均', T.MUTED, 'right', 18);
    const gx = x + 66, gw = 460, gy = 150, gh = 200;
    [0, 50, 100].forEach((v) => { const y = gy + gh - (v / 100) * gh; ctx.fillStyle = T.GOLD_DARK; ctx.fillRect(gx, y, gw, 1); small(gx - 10, y, `${v}%`, T.MUTED, 'right', 18); });
    if (H.length < 2) small(gx + gw / 2, gy + gh / 2 - 24, '再打幾局就會畫出走勢', T.PAPER, 'center', 22);
    else {
      ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath();
      H.forEach((_, i) => {
        const part = H.slice(Math.max(0, i - 9), i + 1), rate = part.filter((r) => r.w).length / part.length;
        const px = gx + (i / (H.length - 1)) * gw, py = gy + gh - rate * gh;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      });
      ctx.stroke();
    }

    // 出牌顏色
    box(x + 568, 90, 552, 300, '出牌顏色');
    const totals = [0, 1, 2, 3, 4].map((i) => H.reduce((a, r) => a + (r.c[i] || 0), 0)), max = Math.max(1, ...totals), sum = totals.reduce((a, b) => a + b, 0);
    [['紅', '#d0473c'], ['黃', '#e0a92a'], ['綠', '#3a8f68'], ['藍', '#3f7fb4'], ['變色', '#8a6ab8']].forEach(([name, color], i) => {
      const cx = x + 632 + i * 106, h = (totals[i] / max) * 160;
      rrect(ctx, cx - 30, 340 - Math.max(4, h), cx + 30, 340, 6, color, null);
      small(cx, 320 - h, sum ? `${Math.round((totals[i] / sum) * 100)}%` : '—', T.PAPER);
      small(cx, 366, name, T.PAPER);
    });

    // 各模式勝率（全部戰績）
    box(x, 406, 552, 290, '各模式勝率');
    [['easy', '奶龍'], ['normal', '普通'], ['hard', '困難'], ['online', '多人']].forEach(([key, name], i) => {
      const r = STATS.rounds[key], y = 470 + i * 56, rate = r.g ? statsRate(r) : 0;
      small(x + 24, y, name, T.PAPER, 'left', 24);
      rrect(ctx, x + 96, y - 11, x + 386, y + 11, 11, T.INK, null);
      if (rate) rrect(ctx, x + 96, y - 11, x + 96 + Math.max(22, 2.9 * rate), y + 11, 11, T.GOLD, null);
      small(x + 532, y, r.g ? `${rate}%（${r.g} 局）` : '—', T.PAPER, 'right');
    });

    // 最近 20 局
    box(x + 568, 406, 552, 290, '最近 20 局');
    const last = H.slice(-20);
    for (let i = 0; i < 20; i++) {
      const cx = x + 618 + (i % 10) * 50, cy = 480 + Math.floor(i / 10) * 56, r = last[i];
      ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fillStyle = r ? (r.w ? T.GOLD : '#7a3a34') : T.INK; ctx.fill();
      if (r) text2(ctx, cx, cy + 1, r.w ? '勝' : '敗', 20, r.w ? T.INK : T.PAPER, null);
    }
    const avg = (k) => (H.length ? (H.reduce((a, r) => a + (r[k] || 0), 0) / H.length).toFixed(1) : '—');
    small(x + 844, 610, `平均每局抽牌 ${avg('dr')} 張`, T.PAPER, 'center', 24);
    small(x + 844, 660, `走勢與顏色取最近 ${H.length} 局紀錄`, T.MUTED, 'center', 18);
    this.btns.forEach((b) => this.drawButton(b));
  }
}
