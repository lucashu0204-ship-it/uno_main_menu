// 傳說主題的動態特效：金龍御殿（雙龍、金塵）、櫻吹雪（花瓣漩渦、夜櫻、月光）
import { H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';

const orb = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const tableRx = () => Math.min(W * 0.42, 620);

function dragon(g, now, phase) {
  const cx = W / 2, cy = 335, rx = tableRx() + 6, ry = 230;
  const at = (i) => {
    const a = now / 3200 + phase - i * 0.032, w = 1 + 0.035 * Math.sin(now / 260 - i * 0.55);
    return [cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w];
  };
  for (let i = 34; i >= 1; i--) {
    const [x, y] = at(i), r = 14 * (1 - i / 44);
    if (i % 3 === 0) orb(g, x, y - r, r * 0.55, '#ff8a3c');       // 背鰭
    orb(g, x, y, r, i % 2 ? '#f0c75e' : '#c9962c');
  }
  const [x, y] = at(0), [px, py] = at(2), a = Math.atan2(y - py, x - px);
  g.save(); g.translate(x, y); g.rotate(a);
  g.strokeStyle = '#ffe9a8'; g.lineWidth = 4; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(-4, s * 9); g.quadraticCurveTo(-22, s * 28, -36, s * 20); g.stroke();   // 角
    g.beginPath(); g.moveTo(20, s * 6); g.quadraticCurveTo(38, s * 26, 18 + Math.sin(now / 180) * 5, s * 34); g.stroke();   // 鬚
  }
  g.fillStyle = '#f0c75e'; g.beginPath(); g.ellipse(4, 0, 22, 14, 0, 0, Math.PI * 2); g.fill();
  for (const s of [-1, 1]) { orb(g, 10, s * 6, 4, '#ffffff'); orb(g, 11, s * 6, 2, '#b01a10'); }
  g.restore();
}

function dragonHall(g, now) {
  const cx = W / 2, cy = 335, rx = tableRx(), ry = 224;
  g.shadowColor = '#ffd25a'; g.shadowBlur = 24; g.strokeStyle = '#ffe9a8'; g.lineWidth = 4; g.lineCap = 'round';
  for (let k = 0; k < 3; k++) { const a = -now / 1400 + (k * Math.PI * 2) / 3; g.beginPath(); g.ellipse(cx, cy, rx - 14, ry - 14, 0, a, a + 0.45); g.stroke(); }
  g.shadowBlur = 16;
  dragon(g, now, 0); dragon(g, now, Math.PI);
  g.shadowBlur = 8;
  for (let i = 0; i < 36; i++) {                                   // 上升的金塵
    const x = ((i * 197) % W) + Math.sin(now / 700 + i) * 14, y = H - ((now * (0.018 + (i % 5) * 0.006) + i * 83) % H);
    g.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(now / 400 + i)); orb(g, x, y, 1.6 + (i % 3), '#ffe27a');
  }
}

// 一片帶缺口的櫻花瓣；flip 讓它像在空中翻面
function sakuraPetal(g, x, y, r, rot, flip, color) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, 0.35 + 0.65 * Math.abs(flip));
  g.fillStyle = color; g.beginPath(); g.moveTo(0, r);
  g.bezierCurveTo(r, r * 0.35, r * 0.8, -r * 0.9, r * 0.22, -r);
  g.lineTo(0, -r * 0.65); g.lineTo(-r * 0.22, -r);
  g.bezierCurveTo(-r * 0.8, -r * 0.9, -r, r * 0.35, 0, r); g.fill(); g.restore();
}

function blossom(g, x, y, r, rot) {
  for (let i = 0; i < 5; i++) { const a = rot + (i * Math.PI * 2) / 5; sakuraPetal(g, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, a + Math.PI / 2, 1, i % 2 ? '#ffd1de' : '#ffb7cd'); }
  orb(g, x, y, r * 0.18, '#ffe27a');
}

// 上方兩角垂下的花枝（side：1 左、-1 右）
function bough(g, now, side) {
  const x0 = side > 0 ? 0 : W, sway = Math.sin(now / 1100 + side) * 5;
  g.strokeStyle = '#3a1c26'; g.lineCap = 'round';
  for (const [lw, ax, ay, bx, by, ex, ey] of [[15, 0, 74, 120, 100, 238, 82], [8, 90, 96, 130, 150, 168, 196], [6, 150, 98, 220, 130, 300, 122]]) {
    g.lineWidth = lw; g.beginPath(); g.moveTo(x0 + side * ax, ay); g.quadraticCurveTo(x0 + side * bx, by + sway, x0 + side * ex, ey + sway); g.stroke();
  }
  [[62, 86, 24], [118, 108, 18], [168, 196, 23], [146, 160, 15], [238, 82, 21], [200, 70, 14], [300, 122, 19], [262, 140, 13], [28, 122, 20], [96, 62, 14]]
    .forEach(([x, y, r], i) => blossom(g, x0 + side * x, y + sway * (x / 200), r, i + Math.sin(now / 900 + i) * 0.15));
}

function sakuraStorm(g, now) {
  const cx = W / 2, cy = 335, rx = tableRx(), ry = 224;
  const beat = (Math.sin(now / 900) + 1) / 2;

  const moon = g.createRadialGradient(cx, cy, 40, cx, cy, rx);      // 桌面月光
  moon.addColorStop(0, `rgba(255,214,232,${0.16 + 0.1 * beat})`); moon.addColorStop(1, 'rgba(255,150,190,0)');
  g.fillStyle = moon; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();

  g.shadowColor = '#ff9ec2'; g.shadowBlur = 18; g.strokeStyle = '#ffd1de'; g.lineWidth = 3; g.lineCap = 'round';
  for (let k = 0; k < 4; k++) { const a = now / 1100 + (k * Math.PI) / 2; g.beginPath(); g.ellipse(cx, cy, rx - 12, ry - 12, 0, a, a + 0.6); g.stroke(); }
  for (let i = 0; i < 12; i++) {                                    // 桌緣開合的櫻花
    const a = (i * Math.PI) / 6, bloom = 0.65 + 0.35 * Math.sin(now / 600 + i * 0.9);
    blossom(g, cx + Math.cos(a) * (rx + 4), cy + Math.sin(a) * (ry + 4), 17 * bloom, now / 2600 + i);
  }

  g.shadowBlur = 10;
  for (let i = 0; i < 70; i++) {                                    // 繞桌旋轉的花瓣漩渦
    const k = 0.5 + ((i * 37) % 60) / 100, a = now / (1500 + (i % 7) * 260) + i * 0.83;
    const x = cx + Math.cos(a) * rx * k * 1.12, y = cy + Math.sin(a) * ry * k * 1.12 + Math.sin(now / 420 + i) * 9;
    g.globalAlpha = 0.35 + 0.4 * ((i % 4) / 3);
    sakuraPetal(g, x, y, 5 + (i % 4) * 2, a * 2 + i, Math.sin(now / 300 + i), i % 3 ? '#ffb7cd' : '#ffe3ec');
  }

  g.shadowBlur = 6;
  const gust = 1 + 1.6 * Math.max(0, Math.sin(now / 2400)) ** 6;    // 偶爾一陣強風
  for (let i = 0; i < 80; i++) {                                    // 三層漫天落櫻
    const layer = i % 3, fall = (now * (0.035 + layer * 0.03) + i * 131) % (H + 60);
    const x = (((i * 211 - now * (0.02 + layer * 0.018)) % (W + 80)) + W + 80) % (W + 80) - 40 + Math.sin(now / 500 + i) * 26 * gust;
    g.globalAlpha = 0.45 + layer * 0.25;
    sakuraPetal(g, x, fall - 30, 5 + layer * 4, now / 500 + i, Math.sin(now / 260 + i * 2), ['#e88aac', '#ffb7cd', '#ffe3ec'][layer]);
  }

  g.globalAlpha = 1; g.shadowBlur = 14;
  bough(g, now, 1); bough(g, now, -1);
}

export function drawLegendFx(g, now) {
  if (!T.LEGEND) return;
  g.save();
  if (T.LEGEND === 'sakura') sakuraStorm(g, now); else dragonHall(g, now);
  g.restore();
}
