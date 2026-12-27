// 頭像框（收藏解鎖）
import { T } from '../config/theme.js';

const FRAME_LOOKS = { bronze: ['#b07a48', 0], silver: ['#cfd6de', 0], gold: ['#f0c75e', 0], sakura: ['#f4a6bd', 8], wave: ['#6fb4e8', 12], flame: ['#f0703a', 16], royal: ['#c59bff', 20] };
// 有框沒頭像時：先墊一個深色圓底
export function drawFramed(g, x, y, r, face, frame) {
  if (!face && frame) { g.fillStyle = T.INK; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  drawFrame(g, x, y, r, frame);
  return !!(face || frame);
}
export function drawFrame(g, x, y, r, id) {
  const look = FRAME_LOOKS[id];
  if (!look) return;
  const [color, n] = look;
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = Math.max(3, r * 0.12);
  g.beginPath(); g.arc(x, y, r + r * 0.1, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = T.PAPER; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r + r * 0.2, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < n; i++) { const a = (i * Math.PI * 2) / n - Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2, r * (n > 12 && i % 2 ? 0.07 : 0.12), 0, Math.PI * 2); g.fill(); }
  g.restore();
}
