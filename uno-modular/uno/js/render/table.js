// 背景（和紙紋）與圓形牌桌
import { H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { blend } from '../utils/math.js';

export function drawWashiBg(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, T.TATAMI_D);
  grad.addColorStop(1, T.TATAMI);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = blend(T.TATAMI, T.GOLD, 0.08);
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= W + 64; gx += 64) for (let gy = 0; gy <= H + 64; gy += 64) {
    ctx.beginPath(); ctx.arc(gx, gy, 32, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = blend(T.WOOD, T.GOLD, 0.25);
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, W - 12, H - 12);
}
export function drawTable(ctx) {
  const cx = W / 2, cy = 335;
  const rx = Math.min(W * 0.42, 620);
  const ry = 224;
  ctx.fillStyle = "#080a08";
  ctx.beginPath(); ctx.ellipse(cx, cy + 10, rx + 16, ry + 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = T.GOLD_DARK;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx + 10, ry + 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = T.INK;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx + 5, ry + 5, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, rx);
  grad.addColorStop(0, T.LACQUER);
  grad.addColorStop(1, T.LACQUER_IN);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = blend(T.GOLD, T.LACQUER, 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = blend(T.GOLD, T.LACQUER, 0.65);
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.91, ry * 0.91, 0, 0, Math.PI * 2); ctx.stroke();
}
