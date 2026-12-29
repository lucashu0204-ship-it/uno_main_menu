// 頭像框（收藏解鎖）
import { T } from '../config/theme.js';

const FRAME_LOOKS = { bronze: ['#b07a48', 0], silver: ['#cfd6de', 0], gold: ['#f0c75e', 0], sakura: ['#f4a6bd', 8], wave: ['#6fb4e8', 12], flame: ['#f0703a', 16], royal: ['#c59bff', 20] };
// 有框沒頭像時：先墊一個深色圓底
// 傳說頭像框：會動
const orbit = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const ring = (g, x, y, r, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); };
const LEGEND_FRAMES = {
  hanami(g, x, y, r, t) {
    ring(g, x, y, r * 1.12, '#ffb7cd', r * 0.14); ring(g, x, y, r * 1.24, '#fff0f5', 1);
    for (let i = 0; i < 6; i++) {
      const a = t / 1500 + (i * Math.PI) / 3, cx = x + Math.cos(a) * r * 1.22, cy = y + Math.sin(a) * r * 1.22, s = r * (0.17 + 0.04 * Math.sin(t / 300 + i));
      for (let k = 0; k < 5; k++) orbit(g, cx + Math.cos(a + k * 1.256) * s * 0.75, cy + Math.sin(a + k * 1.256) * s * 0.75, s * 0.65, '#ff9fc0');
      orbit(g, cx, cy, s * 0.35, '#ffe27a');
    }
    for (let i = 0; i < 8; i++) { const a = -t / 900 + i * 0.8; orbit(g, x + Math.cos(a) * r * 1.42, y + Math.sin(a) * r * 1.42, r * 0.05, '#ffd3e2'); }
  },
  frost(g, x, y, r, t) {
    ring(g, x, y, r * 1.12, '#9fdcff', r * 0.12);
    g.fillStyle = 'rgba(220,245,255,0.92)';
    for (let i = 0; i < 12; i++) {
      const a = -t / 2600 + (i * Math.PI) / 6, len = r * (i % 2 ? 1.34 : 1.52), w = 0.11;
      g.beginPath(); g.moveTo(x + Math.cos(a - w) * r * 1.14, y + Math.sin(a - w) * r * 1.14); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.lineTo(x + Math.cos(a + w) * r * 1.14, y + Math.sin(a + w) * r * 1.14); g.fill();
    }
    const a = t / 700; orbit(g, x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12, r * 0.1, '#ffffff');
  },
  dragonring(g, x, y, r, t) {
    ring(g, x, y, r * 1.14, '#8c1408', r * 0.22); ring(g, x, y, r * 1.28, '#ffd25a', 1.5);
    const head = t / 800;
    for (let i = 22; i >= 0; i--) { const a = head - i * 0.17; orbit(g, x + Math.cos(a) * r * 1.16, y + Math.sin(a) * r * 1.16, r * 0.15 * (1 - i / 34), i % 2 ? '#ffd25a' : '#c9962c'); }
    const hx = x + Math.cos(head) * r * 1.16, hy = y + Math.sin(head) * r * 1.16;
    orbit(g, hx, hy, r * 0.21, '#ffd25a'); orbit(g, hx + Math.cos(head) * r * 0.08, hy + Math.sin(head) * r * 0.08, r * 0.07, '#b01a08');
  }
};

export function drawFramed(g, x, y, r, face, frame) {
  if (!face && frame) { g.fillStyle = T.INK; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  drawFrame(g, x, y, r, frame);
  return !!(face || frame);
}
export function drawFrame(g, x, y, r, id) {
  if (LEGEND_FRAMES[id]) { g.save(); LEGEND_FRAMES[id](g, x, y, r, performance.now()); g.restore(); return; }
  const look = FRAME_LOOKS[id];
  if (!look) return;
  const [color, n] = look;
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = Math.max(3, r * 0.12);
  g.beginPath(); g.arc(x, y, r + r * 0.1, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = T.PAPER; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r + r * 0.2, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < n; i++) { const a = (i * Math.PI * 2) / n - Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2, r * (n > 12 && i % 2 ? 0.07 : 0.12), 0, Math.PI * 2); g.fill(); }
  g.restore();
}
