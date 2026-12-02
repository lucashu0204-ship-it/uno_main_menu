// 背景（青海波、燈籠、暗角、邊框）與圓形漆器牌桌；靜態內容畫在離屏快取，只在尺寸/主題改變時重畫
import { H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { blend, hexToRgb } from '../utils/math.js';

export const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };
export const LANTERNS = () => [[64, 132], [W - 64, 132]];

const caches = {};
function cached(name, key, paint) {
  let c = caches[name];
  if (!c || c.key !== key) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cv = document.createElement('canvas');
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(g);
    c = caches[name] = { key, cv };
  }
  return c.cv;
}
const themeKey = () => `${W}|${T.TATAMI}|${T.GOLD}|${T.LACQUER}`;

function seigaiha(g) {
  const r = 28;
  g.lineWidth = 1;
  for (let row = 0, y = H + r; y > -r; row++, y -= r * 0.5) {
    for (let x = (row % 2) * r; x < W + 2 * r; x += 2 * r) {
      g.fillStyle = rgba(T.TATAMI_D, 0.45);
      g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill();
      for (let k = 3; k >= 1; k--) {
        g.strokeStyle = rgba(T.GOLD, 0.035 + 0.025 * k);
        g.beginPath(); g.arc(x, y, (r * k) / 3, Math.PI, 0); g.stroke();
      }
    }
  }
}

function lantern(g, x, y) {
  g.strokeStyle = rgba(T.GOLD_DARK, 0.9); g.lineWidth = 2;
  g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y - 40); g.stroke();
  const body = g.createRadialGradient(x - 8, y - 8, 4, x, y, 34);
  body.addColorStop(0, blend(T.SHU, '#ffd9a0', 0.55)); body.addColorStop(1, blend(T.SHU, T.INK, 0.35));
  g.fillStyle = T.WOOD; g.fillRect(x - 13, y - 42, 26, 8);
  g.fillStyle = body; g.beginPath(); g.ellipse(x, y, 26, 33, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = rgba(T.INK, 0.35); g.lineWidth = 1;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(x, y, Math.abs(i) * 6.5 + 0.1, 33, 0, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = T.WOOD; g.fillRect(x - 13, y + 34, 26, 8);
  g.strokeStyle = T.GOLD; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 42); g.lineTo(x, y + 62); g.stroke();
  g.fillStyle = T.GOLD; g.beginPath(); g.arc(x, y + 64, 3, 0, Math.PI * 2); g.fill();
}

function corner(g, x, y, sx, sy) {
  g.strokeStyle = rgba(T.GOLD, 0.75); g.lineWidth = 2;
  g.beginPath(); g.moveTo(x, y + sy * 46); g.lineTo(x, y); g.lineTo(x + sx * 46, y); g.stroke();
  g.fillStyle = T.GOLD; g.beginPath(); g.arc(x + sx * 9, y + sy * 9, 3, 0, Math.PI * 2); g.fill();
}

export function drawWashiBg(ctx) {
  ctx.drawImage(cached('bg', themeKey(), (g) => {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, T.TATAMI_D); grad.addColorStop(1, T.TATAMI);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    seigaiha(g);
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    LANTERNS().forEach(([x, y]) => lantern(g, x, y));
    g.strokeStyle = blend(T.WOOD, T.GOLD, 0.25); g.lineWidth = 2; g.strokeRect(6, 6, W - 12, H - 12);
    g.strokeStyle = rgba(T.GOLD, 0.3); g.lineWidth = 1; g.strokeRect(14, 14, W - 28, H - 28);
    corner(g, 18, 18, 1, 1); corner(g, W - 18, 18, -1, 1); corner(g, 18, H - 18, 1, -1); corner(g, W - 18, H - 18, -1, -1);
  }), 0, 0, W, H);
}

function paintTable(g) {
  const cx = W / 2, cy = 335, rx = Math.min(W * 0.42, 620), ry = 224;
  const ell = (a, b, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(cx, cy, a, b, 0, 0, Math.PI * 2); g.fill(); };
  const ring = (k, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2); g.stroke(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 36; g.shadowOffsetY = 16;
  ell(rx + 18, ry + 18, '#080a08'); g.restore();
  const rim = g.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  rim.addColorStop(0, blend(T.WOOD, T.GOLD, 0.28)); rim.addColorStop(0.5, T.WOOD); rim.addColorStop(1, blend(T.WOOD, T.INK, 0.5));
  ell(rx + 16, ry + 16, rim);
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const k = 1.005 + rnd() * 0.07;
    g.strokeStyle = rgba(i % 2 ? '#000000' : T.GOLD, 0.05 + rnd() * 0.07); g.lineWidth = 0.6 + rnd();
    g.beginPath(); g.ellipse(cx, cy, rx * k, ry * k, 0, rnd() * 6.28, rnd() * 6.28 + 2.6); g.stroke();
  }
  ell(rx + 5, ry + 5, T.GOLD_DARK); ell(rx + 2, ry + 2, T.INK);
  const lac = g.createRadialGradient(cx, cy - 40, 20, cx, cy, rx);
  lac.addColorStop(0, blend(T.LACQUER, T.PAPER, 0.08)); lac.addColorStop(0.55, T.LACQUER); lac.addColorStop(1, T.LACQUER_IN);
  ell(rx, ry, lac);
  g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.clip();
  const sheen = g.createRadialGradient(cx - rx * 0.35, cy - ry * 0.55, 10, cx - rx * 0.35, cy - ry * 0.55, rx * 0.7);
  sheen.addColorStop(0, 'rgba(255,255,255,0.13)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) {                       // 中央菊花紋
    g.save(); g.translate(cx, cy); g.rotate((i * Math.PI) / 4);
    g.strokeStyle = rgba(T.GOLD, 0.16); g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(0, -118, 34, 82, 0, 0, Math.PI * 2); g.stroke(); g.restore();
  }
  [150, 190].forEach((r) => { g.strokeStyle = rgba(T.GOLD, 0.14); g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); });
  g.restore();
  ring(0.94, blend(T.GOLD, T.LACQUER, 0.35), 2); ring(0.91, blend(T.GOLD, T.LACQUER, 0.65), 1);
  g.fillStyle = rgba(T.GOLD, 0.55);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    g.beginPath(); g.arc(cx + Math.cos(a) * rx * 0.975, cy + Math.sin(a) * ry * 0.975, i % 4 ? 1.6 : 3, 0, Math.PI * 2); g.fill();
  }
}

export function drawTable(ctx) {
  ctx.drawImage(cached('table', themeKey(), (g) => { paintTable(g); }), 0, 0, W, H);
}
