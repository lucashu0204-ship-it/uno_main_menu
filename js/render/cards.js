// 牌面、牌背與符號繪製
import { COLOR_HEX, DEEP, TITLE_FONT } from '../config/constants.js';
import { T } from '../config/theme.js';
import { rrect, text2 } from './primitives.js';
import { blend } from '../utils/math.js';

export function drawSymbol(ctx, kind, cx, cy, r, color) {
  const lw = Math.max(2.5, r * 0.24);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = "round";
  if (kind === "skip") {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    const d = r * 0.7;
    ctx.beginPath(); ctx.moveTo(cx - d, cy + d); ctx.lineTo(cx + d, cy - d); ctx.stroke();
  } else if (kind === "reverse") {
    const y1 = cy - r * 0.38, y2 = cy + r * 0.38;
    ctx.beginPath(); ctx.moveTo(cx - r, y1); ctx.lineTo(cx + r * 0.85, y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + r, y1); ctx.lineTo(cx + r * 0.45, y1 - r * 0.32); ctx.lineTo(cx + r * 0.45, y1 + r * 0.32); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + r, y2); ctx.lineTo(cx - r * 0.85, y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r, y2); ctx.lineTo(cx - r * 0.45, y2 - r * 0.32); ctx.lineTo(cx - r * 0.45, y2 + r * 0.32); ctx.fill();
  }
}
export function drawWildIcon(ctx, cx, cy, r, dim = 0) {
  const cols = ["red", "blue", "green", "yellow"];
  for (let i = 0; i < 4; i++) {
    let col = COLOR_HEX[cols[i]];
    if (dim) col = blend(col, T.INK, dim);
    ctx.fillStyle = col; ctx.strokeStyle = T.PAPER; ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, -Math.PI / 2 * (i + 1), -Math.PI / 2 * i);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
export function drawCard(ctx, x, y, w, h, card, dim = 0, glow = null) {
  const d = (c) => (dim ? blend(c, T.INK, dim) : c);
  const r = w * 0.10;
  if (glow) rrect(ctx, x - 6, y - 6, x + w + 6, y + h + 6, r + 4, glow, null);
  rrect(ctx, x + 2, y + 4, x + w + 2, y + h + 4, r, "#080706", null);
  rrect(ctx, x, y, x + w, y + h, r, d(T.PAPER), null);
  const face = COLOR_HEX[card.color];
  const pad = w * 0.065;
  rrect(ctx, x + pad, y + pad, x + w - pad, y + h - pad, r * 0.7, d(face), null);
  const ipad = w * 0.10;
  rrect(ctx, x + ipad, y + ipad, x + w - ipad, y + h - ipad, r * 0.5, null, d(blend(T.GOLD, face, 0.35)), 1);
  const cx = x + w / 2, cy = y + h / 2;
  const mr = Math.min(w, h) * 0.34;
  ctx.fillStyle = d(T.PAPER);
  ctx.strokeStyle = d(T.GOLD_DARK);
  ctx.lineWidth = Math.max(1.2, w * 0.02);
  ctx.beginPath(); ctx.arc(cx, cy, mr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const v = card.value;
  const deep = DEEP[card.color] || "#1c1a17";
  if (card.isWild()) {
    drawWildIcon(ctx, cx, cy, mr * 0.78, dim);
    if (v === "Wild+4") text2(ctx, cx, cy, "+4", h * 0.29, "#ffffff", T.INK, "center", TITLE_FONT);
  } else if (v === "Skip") {
    drawSymbol(ctx, "skip", cx, cy, mr * 0.62, d(deep));
  } else if (v === "Reverse") {
    drawSymbol(ctx, "reverse", cx, cy, mr * 0.62, d(deep));
  } else {
    ctx.font = `bold ${Math.round(h * 0.35)}px ${TITLE_FONT}`;
    ctx.fillStyle = d(deep); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(v, cx, cy);
  }
  for (const [qx, qy] of [[x + w * 0.19, y + h * 0.14], [x + w * 0.81, y + h * 0.86]]) {
    if (card.isWild()) {
      if (v === "Wild+4") {
        ctx.font = `bold ${Math.round(h * 0.13)}px ${TITLE_FONT}`;
        ctx.fillStyle = T.GOLD; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("+4", qx, qy);
      } else drawWildIcon(ctx, qx, qy, h * 0.052, dim);
    } else if (v === "Skip" || v === "Reverse") {
      drawSymbol(ctx, v === "Skip" ? "skip" : "reverse", qx, qy, h * 0.05, d(T.PAPER));
    } else {
      ctx.font = `bold ${Math.round(h * 0.13)}px ${TITLE_FONT}`;
      ctx.fillStyle = d(T.PAPER); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(v, qx, qy);
    }
  }
}
export function drawBack(ctx, x, y, w, h, dim = 0) {
  const d = (c) => (dim ? blend(c, T.INK, dim) : c);
  const r = w * 0.10;
  rrect(ctx, x + 2, y + 3, x + w + 2, y + h + 3, r, "#080706", null);
  rrect(ctx, x, y, x + w, y + h, r, d(T.PAPER), null);
  const pad = w * 0.06;
  rrect(ctx, x + pad, y + pad, x + w - pad, y + h - pad, r * 0.7, d("#1a1412"), null);
  const ipad = w * 0.11;
  rrect(ctx, x + ipad, y + ipad, x + w - ipad, y + h - ipad, r * 0.5, null, d(T.GOLD_DARK), 1);
  const cx = x + w / 2, cy = y + h / 2, mr = Math.min(w, h) * 0.30;
  ctx.fillStyle = d(T.SHU); ctx.strokeStyle = d(T.GOLD); ctx.lineWidth = Math.max(1, w * 0.025);
  ctx.beginPath(); ctx.arc(cx, cy, mr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (h >= 80) {
    ctx.font = `bold ${Math.round(h * 0.16)}px ${TITLE_FONT}`;
    ctx.fillStyle = d(T.GOLD); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("UNO", cx, cy);
  }
}
