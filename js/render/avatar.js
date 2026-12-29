// 內建頭像：全部用畫布畫出來（不需要圖片檔）
import { drawNailong } from './nailong.js';
import { AVATARS } from '../config/profile.js';

const TAU = Math.PI * 2;
const AVATAR_ART = {
  sakura(c) { c.fillStyle = "#ffd3df"; for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5 - Math.PI / 2; c.beginPath(); c.arc(Math.cos(a) * 30, Math.sin(a) * 30, 22, 0, TAU); c.fill(); } c.fillStyle = "#e0567e"; c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.fill(); },
  moon(c, bg) { c.fillStyle = "#f6e7a8"; c.beginPath(); c.arc(-4, 2, 46, 0, TAU); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(18, -12, 40, 0, TAU); c.fill(); c.fillStyle = "#f6e7a8"; c.beginPath(); c.arc(38, 30, 6, 0, TAU); c.fill(); },
  fuji(c) { c.fillStyle = "#c83e37"; c.beginPath(); c.arc(30, -32, 16, 0, TAU); c.fill(); c.fillStyle = "#9fc0e0"; poly(c, [-62, 40, -14, -28, 14, -28, 62, 40]); c.fillStyle = "#ffffff"; poly(c, [-28, -8, -14, -28, 14, -28, 28, -8, 12, -16, 0, -4, -12, -16]); },
  wave(c) { c.strokeStyle = "#e8f4fb"; c.lineWidth = 7; for (const [y, ox] of [[-24, 0], [8, 22], [40, 0]]) for (let x = -66 + ox; x <= 66; x += 44) { c.beginPath(); c.arc(x, y, 20, Math.PI, TAU); c.stroke(); } },
  bamboo(c) { c.fillStyle = "#9bd07a"; for (const x of [-22, 16]) for (const y of [-58, -18, 22]) c.fillRect(x, y, 15, 36); c.fillStyle = "#cdeeb0"; poly(c, [-7, -16, 14, -34, 3, -8]); poly(c, [31, 24, 54, 6, 42, 32]); },
  tea(c) { c.fillStyle = "#f3ead8"; poly(c, [-38, -6, 38, -6, 26, 42, -26, 42]); c.fillStyle = "#6f9a4a"; c.fillRect(-32, -6, 64, 9); c.strokeStyle = "#f3ead8"; c.lineWidth = 5; for (const x of [-16, 8]) { c.beginPath(); c.moveTo(x, -18); c.bezierCurveTo(x - 12, -30, x + 14, -38, x, -52); c.stroke(); } },
  lantern(c) { c.fillStyle = "#2a2018"; c.fillRect(-20, -52, 40, 12); c.fillRect(-20, 40, 40, 12); c.fillStyle = "#e8603c"; c.beginPath(); c.ellipse(0, 0, 40, 44, 0, 0, TAU); c.fill(); c.strokeStyle = "#ffcf7a"; c.lineWidth = 3; for (const y of [-22, 0, 22]) { c.beginPath(); c.moveTo(-36, y); c.lineTo(36, y); c.stroke(); } },
  fan(c) { c.fillStyle = "#f3ead8"; c.beginPath(); c.moveTo(0, 36); c.arc(0, 36, 76, Math.PI * 1.18, Math.PI * 1.82); c.closePath(); c.fill(); c.strokeStyle = "#8c1f1a"; c.lineWidth = 3; for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.2 + i * 0.1); c.beginPath(); c.moveTo(0, 36); c.lineTo(Math.cos(a) * 72, 36 + Math.sin(a) * 72); c.stroke(); } c.fillStyle = "#8c1f1a"; c.beginPath(); c.arc(0, 36, 8, 0, TAU); c.fill(); },
  cat(c) { c.fillStyle = "#f3ead8"; poly(c, [-42, -4, -38, -50, -8, -28]); poly(c, [42, -4, 38, -50, 8, -28]); c.beginPath(); c.ellipse(0, 8, 44, 38, 0, 0, TAU); c.fill(); c.fillStyle = "#2a2a33"; for (const x of [-17, 17]) { c.beginPath(); c.arc(x, 0, 6, 0, TAU); c.fill(); } c.fillStyle = "#e58aa4"; poly(c, [-7, 14, 7, 14, 0, 22]); },
  fox(c) { c.fillStyle = "#f08a3c"; poly(c, [-48, -48, -12, -24, 12, -24, 48, -48, 44, 4, 0, 50, -44, 4]); c.fillStyle = "#fff3e0"; poly(c, [-40, 6, 0, 22, 40, 6, 0, 50]); c.fillStyle = "#2a1a10"; for (const x of [-17, 17]) { c.beginPath(); c.arc(x, -4, 5.5, 0, TAU); c.fill(); } c.beginPath(); c.arc(0, 40, 7, 0, TAU); c.fill(); },
  fish(c) { c.fillStyle = "#f4f1ea"; c.beginPath(); c.ellipse(-8, 0, 40, 25, 0, 0, TAU); c.fill(); poly(c, [24, 0, 56, -28, 50, 0, 56, 28]); c.fillStyle = "#e0523a"; c.beginPath(); c.ellipse(-4, -10, 20, 12, 0, 0, TAU); c.fill(); c.fillStyle = "#1a1a1a"; c.beginPath(); c.arc(-32, -4, 4.5, 0, TAU); c.fill(); },
  daruma(c) { c.fillStyle = "#c8342c"; c.beginPath(); c.ellipse(0, 4, 46, 50, 0, 0, TAU); c.fill(); c.fillStyle = "#f7ecd8"; c.beginPath(); c.ellipse(0, -10, 32, 24, 0, 0, TAU); c.fill(); c.fillStyle = "#1a1410"; for (const x of [-13, 13]) { c.beginPath(); c.arc(x, -10, 7, 0, TAU); c.fill(); } c.strokeStyle = "#f4d35e"; c.lineWidth = 5; c.beginPath(); c.arc(0, 18, 20, 0.2, Math.PI - 0.2); c.stroke(); },
  rabbit(c) { c.fillStyle = "#f6f1ea"; for (const x of [-18, 18]) { c.beginPath(); c.ellipse(x, -30, 11, 30, x / 120, 0, TAU); c.fill(); } c.beginPath(); c.ellipse(0, 16, 40, 34, 0, 0, TAU); c.fill(); c.fillStyle = "#e58aa4"; for (const x of [-18, 18]) { c.beginPath(); c.ellipse(x, -32, 4.5, 19, x / 120, 0, TAU); c.fill(); } poly(c, [-6, 20, 6, 20, 0, 28]); c.fillStyle = "#3a2430"; for (const x of [-16, 16]) { c.beginPath(); c.arc(x, 8, 5.5, 0, TAU); c.fill(); } },
  panda(c) { const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }; dot(-32, -28, 17, "#17151a"); dot(32, -28, 17, "#17151a"); dot(0, 6, 44, "#f6f4ef"); for (const s of [-1, 1]) { c.fillStyle = "#17151a"; c.beginPath(); c.ellipse(s * 18, 0, 11, 14, s * 0.6, 0, TAU); c.fill(); dot(s * 16, -2, 4, "#ffffff"); } dot(0, 20, 6, "#17151a"); },
  owl(c) { c.fillStyle = "#a9784a"; poly(c, [-44, -20, -36, -50, -12, -30]); poly(c, [44, -20, 36, -50, 12, -30]); c.beginPath(); c.ellipse(0, 6, 44, 46, 0, 0, TAU); c.fill(); for (const x of [-18, 18]) { c.fillStyle = "#f7ecd8"; c.beginPath(); c.arc(x, -6, 18, 0, TAU); c.fill(); c.fillStyle = "#1a1410"; c.beginPath(); c.arc(x, -6, 8, 0, TAU); c.fill(); } c.fillStyle = "#f4b63c"; poly(c, [-8, 8, 8, 8, 0, 24]); },
  frog(c) { const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }; dot(-23, -22, 18, "#8fcf5a"); dot(23, -22, 18, "#8fcf5a"); c.fillStyle = "#8fcf5a"; c.beginPath(); c.ellipse(0, 12, 48, 36, 0, 0, TAU); c.fill(); for (const x of [-23, 23]) { dot(x, -23, 10, "#ffffff"); dot(x, -23, 5, "#1a2a14"); } c.strokeStyle = "#1f4a20"; c.lineWidth = 5; c.beginPath(); c.arc(0, 4, 24, 0.35, Math.PI - 0.35); c.stroke(); },
  dango(c) { c.strokeStyle = "#d9b77a"; c.lineWidth = 6; c.beginPath(); c.moveTo(-36, 40); c.lineTo(34, -38); c.stroke(); for (const [x, y, col] of [[18, -20, "#f4a6bd"], [-2, 2, "#f8f4ea"], [-22, 24, "#a9cf7e"]]) { c.fillStyle = col; c.beginPath(); c.arc(x, y, 18, 0, TAU); c.fill(); } },
  maple(c) { c.fillStyle = "#f0703a"; poly(c, [0, -52, 10, -24, 28, -34, 22, -8, 50, -10, 32, 10, 40, 24, 10, 20, 0, 34, -10, 20, -40, 24, -32, 10, -50, -10, -22, -8, -28, -34, -10, -24]); c.strokeStyle = "#f0703a"; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 28); c.lineTo(0, 52); c.stroke(); },
  crane(c) { c.fillStyle = "#f6f4ef"; poly(c, [-56, -30, -6, -2, -16, 20]); poly(c, [56, -30, 6, -2, 16, 20]); c.beginPath(); c.ellipse(0, 14, 15, 26, 0, 0, TAU); c.fill(); c.strokeStyle = "#f6f4ef"; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -34); c.stroke(); c.beginPath(); c.arc(0, -36, 10, 0, TAU); c.fill(); c.fillStyle = "#d8342c"; c.beginPath(); c.arc(0, -42, 5, 0, TAU); c.fill(); c.fillStyle = "#1a1a1a"; poly(c, [-8, 36, 8, 36, 0, 54]); },
  onigiri(c) { c.fillStyle = "#f8f5ec"; c.strokeStyle = "#f8f5ec"; c.lineWidth = 16; c.lineJoin = "round"; c.beginPath(); c.moveTo(0, -38); c.lineTo(40, 30); c.lineTo(-40, 30); c.closePath(); c.stroke(); c.fill(); c.fillStyle = "#1d2b22"; c.fillRect(-18, 10, 36, 30); c.fillStyle = "#3a2a20"; for (const x of [-13, 13]) { c.beginPath(); c.arc(x, -6, 4.5, 0, TAU); c.fill(); } }
};function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); }

// 在 (x, y) 畫半徑 r 的頭像；沒有選頭像就什麼都不畫，回傳 false
export function drawFace(ctx, x, y, r, id, ring = "#d4a82c") {
  const a = AVATARS.find((v) => v.id === id);
  if (!a) return false;
  if (a.id === "nailong") drawNailong(ctx, x, y, r);
  else {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = a.bg; ctx.fill(); ctx.clip();
    ctx.translate(x, y); ctx.scale(r / 70, r / 70);
    AVATAR_ART[a.id](ctx, a.bg);
    ctx.restore();
  }
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.strokeStyle = ring; ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.stroke(); ctx.restore();
  return true;
}
