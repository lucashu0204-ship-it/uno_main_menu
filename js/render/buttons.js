// 手機友善的按鍵：立體外觀、按下回饋、圖示，以及「最小觸控尺寸」保證
// 畫面在手機上會縮小到約 0.5 倍，所以邏輯尺寸要夠大：高度至少 64、文字至少 22、點擊範圍再放大
import { T } from '../config/theme.js';
import { blend } from '../utils/math.js';
import { rrect, text2 } from './primitives.js';

export const MIN_H = 64, MIN_TEXT = 22, MIN_HIT_H = 80;
const estW = (s, px) => Array.from(String(s || '')).reduce((a, ch) => a + (/[\x00-\x7f]/.test(ch) ? px * 0.58 : px), 0);

// 畫出來的大小與點擊範圍（畫面與點擊判斷共用，確保所見即所點）
export function btnGeom(b) {
  if (b.style === 'card' || b.style === 'invisible' || b.shape === 'circle') {
    return { w: b.w, h: b.h, hitW: b.hitW || b.w, hitH: b.hitH || b.h, px: b.px };
  }
  const px = Math.max(b.px || 18, MIN_TEXT);
  const h = Math.max(b.h, b.compact ? 54 : MIN_H);       // compact：頂部列用，高度受限
  const w = Math.max(b.w, estW(b.text, px) + 52 + (b.icon ? px + 14 : 0), 120);
  return { w, h, hitW: Math.max(b.hitW || 0, w + 14), hitH: Math.max(b.hitH || 0, h + 16, MIN_HIT_H), px };
}

export function drawIcon(ctx, kind, x, y, s, color) {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, s * 0.22); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'gear') {
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.translate(x, y); ctx.rotate((i * Math.PI) / 4); ctx.fillRect(-s * 0.16, -s, s * 0.32, s * 0.4); ctx.restore(); }
    ctx.beginPath(); ctx.arc(x, y, s * 0.62, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, s * 0.22, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'full') {
    const a = s * 0.95, l = s * 0.5;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.moveTo(x + sx * a, y + sy * (a - l)); ctx.lineTo(x + sx * a, y + sy * a); ctx.lineTo(x + sx * (a - l), y + sy * a); ctx.stroke(); }
  } else if (kind === 'home') {
    ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y - s * 0.9); ctx.lineTo(x + s, y); ctx.stroke();
    ctx.beginPath(); ctx.rect(x - s * 0.62, y, s * 1.24, s * 0.9); ctx.stroke();
  } else if (kind === 'sort') {
    for (const [i, len] of [[0, 1], [1, 0.68], [2, 0.36]]) { ctx.beginPath(); ctx.moveTo(x - s, y + (i - 1) * s * 0.7); ctx.lineTo(x - s + 2 * s * len, y + (i - 1) * s * 0.7); ctx.stroke(); }
  } else if (kind === 'draw') {
    rrect(ctx, x - s * 0.9, y - s * 0.75, x + s * 0.2, y + s * 0.95, s * 0.2, null, color, ctx.lineWidth);
    rrect(ctx, x - s * 0.25, y - s * 0.95, x + s * 0.9, y + s * 0.75, s * 0.2, color, null);
  } else if (kind === 'chat') {
    rrect(ctx, x - s, y - s * 0.8, x + s, y + s * 0.5, s * 0.35, null, color, ctx.lineWidth);
    ctx.beginPath(); ctx.moveTo(x - s * 0.4, y + s * 0.5); ctx.lineTo(x - s * 0.6, y + s * 1.0); ctx.lineTo(x + s * 0.1, y + s * 0.5); ctx.stroke();
  } else if (kind === 'back') {
    ctx.beginPath(); ctx.moveTo(x + s * 0.45, y - s * 0.8); ctx.lineTo(x - s * 0.45, y); ctx.lineTo(x + s * 0.45, y + s * 0.8); ctx.stroke();
  }
  ctx.restore();
}

// press：0（沒按）~ 1（剛按下），按鍵會往下沉
export function drawBtn(ctx, b, press = 0) {
  const g = btnGeom(b), depth = 5, ghost = b.style === 'ghost';
  const x1 = b.cx - g.w / 2, x2 = b.cx + g.w / 2, top = b.cy - g.h / 2, bot = b.cy + g.h / 2;
  const sink = press * depth, r = Math.min(18, g.h * 0.28);
  let base = ghost ? blend(T.WOOD, T.INK, 0.1) : (b.color || T.SHU), line = ghost ? T.GOLD_DARK : T.GOLD, fg = T.PAPER;
  if (b.disabled) { base = blend(base, T.INK, 0.65); line = blend(base, T.GOLD, 0.15); fg = '#6e6559'; }
  rrect(ctx, x1, top + depth, x2, bot + depth, r, blend(base, '#000000', 0.6), null);            // 立體底邊
  const grad = ctx.createLinearGradient(0, top, 0, bot);
  grad.addColorStop(0, blend(base, '#ffffff', ghost ? 0.1 : 0.22)); grad.addColorStop(0.5, base); grad.addColorStop(1, blend(base, '#000000', 0.2));
  rrect(ctx, x1, top + sink, x2, bot + sink, r, grad, line, 2.4);
  if (!b.disabled) {                                                                               // 上緣高光
    ctx.strokeStyle = 'rgba(255,255,255,0.24)'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(x1 + r, top + sink + 3.5); ctx.lineTo(x2 - r, top + sink + 3.5); ctx.stroke();
  }
  if (b.pulse) {                                                                                   // 提示「現在該按」
    const k = 0.5 + 0.5 * Math.sin(performance.now() / 140);
    rrect(ctx, x1 - 7, top - 7 + sink, x2 + 7, bot + 7 + sink, r + 6, null, `rgba(244,211,94,${0.35 + 0.55 * k})`, 5);
  }
  const cy = b.cy + sink;
  if (b.text) {
    if (b.icon) {
      const s = g.px * 0.5, tw = estW(b.text, g.px), gap = g.px * 0.45, total = s * 2 + gap + tw, sx = b.cx - total / 2;
      drawIcon(ctx, b.icon, sx + s, cy, s, fg);
      text2(ctx, sx + s * 2 + gap + tw / 2, cy, b.text, g.px, fg, null);
    } else text2(ctx, b.cx, cy, b.text, g.px, fg, null);
  }
}
