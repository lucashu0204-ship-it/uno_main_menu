// 動態氛圍：燈籠光暈呼吸 + 飄落櫻花瓣（畫在牌桌之後，不影響操作）
import { H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { blend } from '../utils/math.js';
import { LANTERNS, rgba } from './table.js';

const petals = [];
let last = 0;
const spawn = (anywhere) => ({
  x: Math.random() * W, y: anywhere ? Math.random() * H : -20,
  s: 7 + Math.random() * 7, vy: 18 + Math.random() * 26, vx: -6 + Math.random() * 14,
  rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.6, sway: 14 + Math.random() * 22,
  ph: Math.random() * 6.28, a: 0.35 + Math.random() * 0.4,
});

function petal(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.bezierCurveTo(s * 0.9, -s * 0.8, s * 0.8, s * 0.6, 0, s);
  ctx.bezierCurveTo(-s * 0.8, s * 0.6, -s * 0.9, -s * 0.8, 0, -s);
  ctx.fill();
}

export function drawAmbient(ctx, now, glow = true) {
  const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now;
  const pulse = 0.78 + 0.22 * Math.sin(now / 520) + 0.05 * Math.sin(now / 130);
  for (const [x, y] of glow ? LANTERNS() : []) {
    const g = ctx.createRadialGradient(x, y, 6, x, y, 150);
    g.addColorStop(0, `rgba(255,190,110,${0.30 * pulse})`); g.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 150, y - 150, 300, 300);
  }
  while (petals.length < 22) petals.push(spawn(true));
  const col = blend(T.SHU, T.PAPER, 0.55);
  for (let i = 0; i < petals.length; i++) {
    const p = petals[i];
    p.ph += dt * 1.4; p.rot += p.vr * dt;
    p.y += p.vy * dt; p.x += (p.vx + Math.cos(p.ph) * p.sway) * dt;
    if (p.y > H + 20 || p.x < -30 || p.x > W + 30) { petals[i] = spawn(false); continue; }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.ph)));
    ctx.fillStyle = rgba(col, p.a); petal(ctx, p.s); ctx.restore();
  }
}
