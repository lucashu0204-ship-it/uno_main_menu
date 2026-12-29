// 牌面、牌背與符號繪製
import { drawSkinBack, drawSkinFace } from './skins.js';
import { COLOR_HEX, DEEP, TITLE_FONT } from '../config/constants.js';
import { T } from '../config/theme.js';
import { rrect, text2 } from './primitives.js';
import { blend } from '../utils/math.js';
import { A } from '../config/access.js';

// 色盲輔助：紅▲ 黃● 綠◆ 藍■
export function drawColorMark(ctx, color, cx, cy, r, fill = T.PAPER, stroke = T.INK) {
  ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, r * 0.22); ctx.lineJoin = 'round';
  ctx.beginPath();
  if (color === 'red') { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.95, cy + r * 0.8); ctx.lineTo(cx - r * 0.95, cy + r * 0.8); ctx.closePath(); }
  else if (color === 'yellow') ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  else if (color === 'green') { ctx.moveTo(cx, cy - r * 1.05); ctx.lineTo(cx + r * 0.9, cy); ctx.lineTo(cx, cy + r * 1.05); ctx.lineTo(cx - r * 0.9, cy); ctx.closePath(); }
  else if (color === 'blue') ctx.rect(cx - r * 0.8, cy - r * 0.8, r * 1.6, r * 1.6);
  else return;
  ctx.fill(); ctx.stroke();
}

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
  if (A.colorblind && r >= 12) {                       // 色盲輔助：每個色塊加上形狀
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 * (i + 0.5);
      drawColorMark(ctx, cols[i], cx + Math.cos(a) * r * 0.56, cy + Math.sin(a) * r * 0.56, r * 0.2, dim ? blend(T.PAPER, T.INK, dim) : T.PAPER);
    }
  }
}
export function drawCard(ctx, x, y, w, h, card, dim = 0, glow = null) {
  const d = (c) => (dim ? blend(c, T.INK, dim) : c);
  const r = w * 0.10;
  if (glow) rrect(ctx, x - 6, y - 6, x + w + 6, y + h + 6, r + 4, glow, null);
  if (BACK_STYLE.skin) { drawSkinFace(ctx, x, y, w, h, card, BACK_STYLE.skin, dim); return; }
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
  if (A.colorblind && !card.isWild()) {                // 色盲輔助：牌角加註形狀
    const mr = h * 0.052, fill = d(T.PAPER);
    drawColorMark(ctx, card.color, x + w * 0.19, y + h * 0.28, mr, fill);
    drawColorMark(ctx, card.color, x + w * 0.81, y + h * 0.72, mr, fill);
  }
}
// 牌背樣式（成就解鎖）：底色、內框、中央圓；pattern 為底紋
export const BACK_STYLE = { id: "classic" };
const BACK_LOOKS = {
  classic: { base: "#1a1412", disc: null, ring: null, text: null },
  sakura:  { base: "#5a1f36", disc: "#e58aa4", ring: "#fbe3ea", text: "#5a1f36", pattern: "petal" },
  wave:    { base: "#12355c", disc: "#1f5f8f", ring: "#e8f1f8", text: "#f3ead8", pattern: "wave" },
  enso:    { base: "#ece4d2", disc: "#1a1412", ring: "#8c1f1a", text: "#f3ead8" },
  asanoha: { base: "#1d4a3a", disc: "#c83e37", ring: "#e9dcae", text: "#fff4d6", pattern: "hemp" },
  gold:    { base: "#b8902f", disc: "#3b0a10", ring: "#fff0b8", text: "#f4d35e", pattern: "hemp" },
  moon:    { base: "#141a3a", disc: "#f3e2a0", ring: "#fff6cf", text: "#141a3a", pattern: "petal" },
  koi:     { base: "#e9e2d0", disc: "#c8372e", ring: "#1a1412", text: "#fff4d6", pattern: "wave" },
  bamboo:  { base: "#2f5a32", disc: "#e6efd0", ring: "#b9d27a", text: "#2f5a32", pattern: "hemp" },
  ember:   { base: "#3a0e0a", disc: "#f0703a", ring: "#ffd28a", text: "#3a0e0a", pattern: "wave" },
  violet:  { base: "#3c234d", disc: "#c59bff", ring: "#f0e4ff", text: "#2a1638", pattern: "petal" },
  legend:  { base: "#0c0b0a", disc: "#d4af37", ring: "#fff0b8", text: "#0c0b0a", pattern: "wave" }
};

export function drawBack(ctx, x, y, w, h, dim = 0, style = BACK_STYLE.id) {
  if (String(style).startsWith("skin:")) { drawSkinBack(ctx, x, y, w, h, style.slice(5), dim); return; }
  const look = BACK_LOOKS[style] || BACK_LOOKS.classic;
  const d = (c) => (dim ? blend(c, T.INK, dim) : c);
  const r = w * 0.10;
  rrect(ctx, x + 2, y + 3, x + w + 2, y + h + 3, r, "#080706", null);
  rrect(ctx, x, y, x + w, y + h, r, d(T.PAPER), null);
  const pad = w * 0.06;
  rrect(ctx, x + pad, y + pad, x + w - pad, y + h - pad, r * 0.7, d(look.base), null);
  const cx = x + w / 2, cy = y + h / 2, mr = Math.min(w, h) * 0.30;
  if (look.pattern && h >= 60) {
    ctx.save(); ctx.beginPath(); ctx.rect(x + pad * 1.5, y + pad * 1.5, w - pad * 3, h - pad * 3); ctx.clip();
    ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.fillStyle = "rgba(255,225,235,0.22)"; ctx.lineWidth = 1;
    const u = w / 4;
    for (let row = 0; row * u * 0.8 < h; row++) for (let col = 0; col <= 4; col++) {
      const px = x + col * u + (row % 2 ? u / 2 : 0), py = y + row * u * 0.8;
      if (look.pattern === "wave") { for (const k of [0.62, 0.4]) { ctx.beginPath(); ctx.arc(px, py, u * k, Math.PI, Math.PI * 2); ctx.stroke(); } }
      else if (look.pattern === "hemp") { for (let a = 0; a < 3; a++) { const t = (a * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(px - Math.cos(t) * u / 2, py - Math.sin(t) * u / 2); ctx.lineTo(px + Math.cos(t) * u / 2, py + Math.sin(t) * u / 2); ctx.stroke(); } }
      else if ((row + col) % 2 === 0) { for (let a = 0; a < 5; a++) { const t = (a * Math.PI * 2) / 5; ctx.beginPath(); ctx.arc(px + Math.cos(t) * u * 0.14, py + Math.sin(t) * u * 0.14, u * 0.09, 0, Math.PI * 2); ctx.fill(); } }
    }
    ctx.restore();
  }
  const ipad = w * 0.11;
  rrect(ctx, x + ipad, y + ipad, x + w - ipad, y + h - ipad, r * 0.5, null, d(T.GOLD_DARK), 1);
  ctx.fillStyle = d(look.disc || T.SHU); ctx.strokeStyle = d(look.ring || T.GOLD); ctx.lineWidth = Math.max(1, w * (style === "enso" ? 0.07 : 0.025));
  ctx.beginPath(); ctx.arc(cx, cy, mr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (h >= 80) {
    ctx.font = `bold ${Math.round(h * 0.16)}px ${TITLE_FONT}`;
    ctx.fillStyle = d(look.text || T.GOLD); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("UNO", cx, cy);
  }
}
