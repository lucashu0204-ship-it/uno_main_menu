// 傳說牌組：櫻吹雪、玄冰（牌面與牌背都重新設計）
import { drawActionArt } from './skinArt.js';
import { A } from '../config/access.js';
import { COLOR_HEX, DEEP, TITLE_FONT } from '../config/constants.js';
import { blend } from '../utils/math.js';
import { drawColorMark } from './cards.js';
import { text2 } from './primitives.js';

const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const paint = (g, fill, stroke, lw = 1) => { if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
const hex = (cx, cy, r) => [0, 1, 2, 3, 4, 5].map((i) => [cx + r * Math.cos((i * Math.PI) / 3 - Math.PI / 2), cy + r * Math.sin((i * Math.PI) / 3 - Math.PI / 2)]);
const cut = (x, y, w, h, c) => [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]];

function fivePetals(g, cx, cy, r, fill, line) {
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    g.beginPath(); g.ellipse(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, r * 0.56, r * 0.42, a, 0, Math.PI * 2); paint(g, fill, line);
  }
  g.beginPath(); g.arc(cx, cy, r * 0.62, 0, Math.PI * 2); paint(g, fill);
}

function flake(g, cx, cy, r, color) {
  g.strokeStyle = color; g.lineWidth = Math.max(1, r * 0.16); g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, x = Math.cos(a), y = Math.sin(a);
    g.moveTo(cx, cy); g.lineTo(cx + x * r, cy + y * r);
    for (const s of [-0.7, 0.7]) { g.moveTo(cx + x * r * 0.55, cy + y * r * 0.55); g.lineTo(cx + x * r * 0.55 + Math.cos(a + s) * r * 0.32, cy + y * r * 0.55 + Math.sin(a + s) * r * 0.32); }
  }
  g.stroke();
}

function frame(g, skin, x, y, w, h, top, bottom, d) {
  const ice = skin === 'ice', c = w * (ice ? 0.16 : 0.12);
  path(g, cut(x + 2, y + 4, w, h, c)); paint(g, '#080706');
  path(g, cut(x, y, w, h, c)); paint(g, d(ice ? '#e6f6ff' : '#f2c6a0'));
  const p = w * 0.05, grad = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  grad.addColorStop(0, d(top)); grad.addColorStop(1, d(bottom));
  path(g, cut(x + p, y + p, w - p * 2, h - p * 2, c * 0.8)); paint(g, grad, d(ice ? '#8fd4ff' : '#7a2a44'), Math.max(1, w * 0.012));
}

function decor(g, skin, x, y, w, h, d) {
  if (skin === 'ice') {                                     // 冰裂切面與角落雪花
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = Math.max(0.6, w * 0.008);
    for (const [a, b, c, e] of [[0.08, 0.3, 0.6, 0.06], [0.06, 0.62, 0.42, 0.94], [0.94, 0.36, 0.55, 0.08], [0.94, 0.66, 0.5, 0.95], [0.1, 0.45, 0.3, 0.5], [0.9, 0.52, 0.7, 0.5]]) { g.beginPath(); g.moveTo(x + w * a, y + h * b); g.lineTo(x + w * c, y + h * e); g.stroke(); }
    flake(g, x + w * 0.78, y + h * 0.15, w * 0.11, d('#ffffff'));
    flake(g, x + w * 0.22, y + h * 0.85, w * 0.11, d('#ffffff'));
    return;
  }
  g.strokeStyle = d('#3a1c26'); g.lineCap = 'round'; g.lineWidth = Math.max(1, w * 0.035);   // 櫻枝
  g.beginPath(); g.moveTo(x + w * 0.95, y + h * 0.07); g.quadraticCurveTo(x + w * 0.7, y + h * 0.1, x + w * 0.52, y + h * 0.22); g.stroke();
  for (const [a, b, r] of [[0.77, 0.12, 0.1], [0.56, 0.2, 0.07], [0.86, 0.22, 0.06], [0.2, 0.86, 0.1], [0.38, 0.91, 0.06]]) {
    fivePetals(g, x + w * a, y + h * b, w * r, d('#ffc4d8'));
    g.beginPath(); g.arc(x + w * a, y + h * b, w * r * 0.25, 0, Math.PI * 2); paint(g, d('#ffe27a'));
  }
}

export function drawSkinFace(g, x, y, w, h, card, skin, dim = 0) {
  const d = (c) => (dim ? blend(c, '#14100f', dim) : c);
  const wild = card.isWild(), v = card.value, base = wild ? '#241c30' : COLOR_HEX[card.color], deep = wild ? '#0d0a14' : DEEP[card.color];
  const cx = x + w / 2, cy = y + h / 2, ice = skin === 'ice';
  g.save();
  frame(g, skin, x, y, w, h, blend(base, '#ffffff', 0.18), deep, d);
  decor(g, skin, x, y, w, h, d);
  const corner = wild ? (v === 'Wild+4' ? '+4' : '✦') : v === 'Skip' ? '⊘' : v === 'Reverse' ? '⇄' : v;
  if (wild || v === 'Skip' || v === 'Reverse' || v === '+2') {     // 功能牌：滿版插畫
    drawActionArt(g, skin, v, cx, h > 100 ? cy - h * 0.03 : cy, w * (h > 100 ? 0.36 : 0.34), base, d, h > 100 ? { y: y + h * 0.77, w: w * 0.66 } : null);
    for (const [qx, qy] of [[x + w * 0.19, y + h * 0.12], [x + w * 0.81, y + h * 0.9]]) text2(g, qx, qy, corner, h * 0.13, d('#ffffff'), d(deep), 'center', TITLE_FONT);
    if (A.colorblind && !wild) drawColorMark(g, card.color, x + w * 0.19, y + h * 0.25, h * 0.045, d('#ffffff'));
    g.restore();
    return;
  }
  const r = w * 0.34, window = () => (ice ? path(g, hex(cx, cy, r * 1.08)) : fivePetals(g, cx, cy, r * 1.05, d('#fff3f6')));
  if (ice) { window(); paint(g, d('#f1fbff'), d('#7fc8f5'), Math.max(1.5, w * 0.028)); path(g, hex(cx, cy, r * 0.86)); paint(g, null, d(blend(base, '#ffffff', 0.45)), 1); } else window();
  text2(g, cx, cy + h * 0.008, v, h * 0.3, d(deep), null, 'center', TITLE_FONT);
  const mark = wild ? (v === 'Wild+4' ? '+4' : '✦') : v === 'Skip' ? '⊘' : v === 'Reverse' ? '⇄' : v;
  for (const [qx, qy] of [[x + w * 0.2, y + h * 0.13], [x + w * 0.8, y + h * 0.87]]) text2(g, qx, qy, mark, h * 0.135, d('#ffffff'), d(deep), 'center', TITLE_FONT);
  if (A.colorblind && !wild) { drawColorMark(g, card.color, x + w * 0.2, y + h * 0.26, h * 0.045, d('#ffffff')); drawColorMark(g, card.color, x + w * 0.8, y + h * 0.74, h * 0.045, d('#ffffff')); }
  g.restore();
}

export function drawSkinBack(g, x, y, w, h, skin, dim = 0) {
  const d = (c) => (dim ? blend(c, '#14100f', dim) : c), ice = skin === 'ice', cx = x + w / 2, cy = y + h / 2;
  g.save();
  frame(g, skin, x, y, w, h, ice ? '#2f6f9e' : '#6a2244', ice ? '#061a30' : '#1c0712', d);
  if (ice) {
    for (const [r, c] of [[0.42, '#8fd4ff'], [0.3, '#cdeeff']]) { path(g, hex(cx, cy, w * r)); paint(g, null, d(c), Math.max(1, w * 0.018)); }
    flake(g, cx, cy, w * 0.27, d('#ffffff'));
    for (const [a, b] of [[0.2, 0.14], [0.8, 0.14], [0.2, 0.86], [0.8, 0.86]]) flake(g, x + w * a, y + h * b, w * 0.09, d('#bfe8ff'));
  } else {
    g.beginPath(); g.arc(cx, cy, w * 0.36, 0, Math.PI * 2); paint(g, d('#fbe3ea'), d('#f2c6a0'), Math.max(1.5, w * 0.03));
    fivePetals(g, cx, cy, w * 0.28, d('#e96f98'), d('#ffffff'));
    g.beginPath(); g.arc(cx, cy, w * 0.07, 0, Math.PI * 2); paint(g, d('#ffe27a'));
    for (const [a, b, r] of [[0.22, 0.14, 0.11], [0.74, 0.1, 0.07], [0.82, 0.22, 0.09], [0.18, 0.8, 0.07], [0.3, 0.9, 0.09], [0.8, 0.85, 0.12]]) fivePetals(g, x + w * a, y + h * b, w * r, d('#ffb7cd'));
  }
  g.restore();
}
