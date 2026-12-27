// 主畫面的標題與按鈕裝飾
import { TITLE_FONT, UI_FONT } from '../config/constants.js';
import { T } from '../config/theme.js';
import { blend } from '../utils/math.js';
import { drawIcon } from './buttons.js';
import { rrect, text2 } from './primitives.js';

const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
export function sakura(g, x, y, r, color, core = T.INK) {
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; dot(g, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.46, color); }
  dot(g, x, y, r * 0.24, core);
}

// 標題：金色 UNO ＋ 和風茶室
export function drawMenuTitle(g, x) {
  text2(g, x, 204, 'UNO', 164, blend(T.GOLD, T.PAPER, 0.12), T.INK, 'center', TITLE_FONT);
  text2(g, x, 312, '和風茶室', 40, T.PAPER, T.INK, 'center', TITLE_FONT);
  g.strokeStyle = T.GOLD_DARK; g.lineWidth = 2;
  for (const s of [-1, 1]) for (const dy of [-6, 6]) { g.beginPath(); g.moveTo(x + s * 108, 312 + dy); g.lineTo(x + s * 156, 312 + dy); g.stroke(); }
  sakura(g, x, 356, 12, T.GOLD);
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 22, 356); g.lineTo(x + s * 110, 356); g.stroke(); }
}

function fan(g, x, y, r) {
  g.fillStyle = T.GOLD; g.beginPath(); g.moveTo(x, y + r * 0.5); g.arc(x, y + r * 0.5, r, Math.PI * 1.17, Math.PI * 1.83); g.closePath(); g.fill();
  g.strokeStyle = T.WOOD; g.lineWidth = 2;
  for (let i = 1; i < 7; i++) { const a = Math.PI * (1.17 + (0.66 * i) / 7); g.beginPath(); g.moveTo(x, y + r * 0.5); g.lineTo(x + Math.cos(a) * r, y + r * 0.5 + Math.sin(a) * r); g.stroke(); }
}

// b.menu：start / ach / col / set
export function drawMenuDecor(g, b, sink) {
  const x = b.cx, y = b.cy + sink, hw = b.w / 2, hh = b.h / 2;
  rrect(g, x - hw + 8, y - hh + 8, x + hw - 8, y + hh - 8, 10, null, blend(T.GOLD, T.WOOD, 0.45), 1);
  if (b.menu === 'start') { sakura(g, x - 104, y, 24, T.GOLD, b.color); text2(g, x + 26, y, b.text, 42, T.PAPER, T.INK, 'center', TITLE_FONT); }
  else if (b.menu === 'set') { drawIcon(g, 'gear', x - 56, y, 18, T.GOLD); text2(g, x + 22, y, b.text, 32, T.PAPER, null, 'center', TITLE_FONT); }
  else {
    if (b.menu === 'ach') sakura(g, x, y - 26, 34, T.GOLD, T.WOOD); else fan(g, x, y - 30, 48);
    text2(g, x, y + 42, b.text, 30, T.PAPER, null, 'center', UI_FONT);
  }
}
