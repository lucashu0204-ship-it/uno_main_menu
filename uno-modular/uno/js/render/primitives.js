// Canvas 基本繪圖：圓角矩形、描邊文字
import { UI_FONT } from '../config/constants.js';
import { T } from '../config/theme.js';

export function rrect(ctx, x1, y1, x2, y2, r, fill, stroke, lw = 1) {
  const w = x2 - x1, h = y2 - y1;
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x1 + r, y1);
  ctx.arcTo(x2, y1, x2, y2, r);
  ctx.arcTo(x2, y2, x1, y2, r);
  ctx.arcTo(x1, y2, x1, y1, r);
  ctx.arcTo(x1, y1, x2, y1, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function text2(ctx, x, y, s, px, fill, outline = T.INK, align = "center", family = UI_FONT, style = "bold") {
  ctx.font = `${style} ${Math.round(px)}px ${family}`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  if (outline) {
    ctx.lineWidth = Math.max(3, px * 0.12);
    ctx.strokeStyle = outline; ctx.lineJoin = "round";
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = fill; ctx.fillText(s, x, y);
}
