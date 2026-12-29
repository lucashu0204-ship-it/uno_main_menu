// 傳說牌組的功能牌滿版插畫：跳過、迴轉、+2、變色、+4
import { COLOR_HEX, TITLE_FONT, UI_FONT } from '../config/constants.js';
import { rrect, text2 } from './primitives.js';

const QUADS = ['red', 'blue', 'green', 'yellow'];
const NAMES = { sakura: { Skip: '花傘・止', Reverse: '花筏・迴', '+2': '雙扇・二', Wild: '四季・彩', 'Wild+4': '月下・四' }, ice: { Skip: '冰封・止', Reverse: '雙刃・迴', '+2': '雙峰・二', Wild: '極晶・彩', 'Wild+4': '天墜・四' } };

const shape = (g, pts, fill, stroke, lw = 1) => {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
};
const disc = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const bloom = (g, x, y, r, fill, rot = 0) => {
  for (let i = 0; i < 5; i++) { const a = rot - Math.PI / 2 + (i * Math.PI * 2) / 5; g.fillStyle = fill; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52, r * 0.54, r * 0.38, a, 0, Math.PI * 2); g.fill(); }
  disc(g, x, y, r * 0.22, '#ffe27a');
};
const spike = (g, x, y, len, wid, ang, fill) => {
  const c = Math.cos(ang), s = Math.sin(ang), p = (u, v) => [x + c * u - s * v, y + s * u + c * v];
  shape(g, [p(0, -wid / 2), p(len * 0.7, -wid * 0.3), p(len, 0), p(len * 0.7, wid * 0.3), p(0, wid / 2)], fill, 'rgba(255,255,255,0.9)', 1);
};

// R：插畫半徑；d：變暗函式
export function drawActionArt(g, skin, v, cx, cy, R, color, d, label) {
  const ice = skin === 'ice', white = d(ice ? '#f4fcff' : '#fff3f6'), tint = d(ice ? '#9fdcff' : '#ffb7cd');
  disc(g, cx, cy, R * 1.12, 'rgba(10,6,16,0.34)');
  g.strokeStyle = white; g.lineWidth = Math.max(1, R * 0.04); g.beginPath(); g.arc(cx, cy, R * 1.12, 0, Math.PI * 2); g.stroke();
  if (v === 'Skip') {
    if (ice) {                                               // 六角冰盾＋交叉冰柱
      const hex = [0, 1, 2, 3, 4, 5].map((i) => [cx + Math.cos((i * Math.PI) / 3 - Math.PI / 2) * R * 0.9, cy + Math.sin((i * Math.PI) / 3 - Math.PI / 2) * R * 0.9]);
      shape(g, hex, d('#2f6f9e'), white, R * 0.08);
      for (const a of [Math.PI / 4, (Math.PI * 3) / 4]) spike(g, cx - Math.cos(a) * R, cy - Math.sin(a) * R, R * 2, R * 0.34, a, tint);
    } else {                                                 // 俯看的和傘＋禁行斜帶
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.fillStyle = i % 2 ? d(color) : white; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 0.94, a, a + Math.PI / 6); g.closePath(); g.fill(); }
      g.strokeStyle = d('#3a1c26'); g.lineWidth = R * 0.26; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - R * 0.66, cy - R * 0.66); g.lineTo(cx + R * 0.66, cy + R * 0.66); g.stroke();
      bloom(g, cx, cy, R * 0.34, tint);
    }
  } else if (v === 'Reverse') {
    for (const s of [0, Math.PI]) {
      g.strokeStyle = s ? tint : white; g.lineWidth = R * 0.26; g.lineCap = 'butt'; g.beginPath(); g.arc(cx, cy, R * 0.68, s + 0.35, s + Math.PI - 0.35); g.stroke();
      const a = s + Math.PI - 0.35, x = cx + Math.cos(a) * R * 0.68, y = cy + Math.sin(a) * R * 0.68, t = a + Math.PI / 2;
      shape(g, [[x + Math.cos(a) * R * 0.3, y + Math.sin(a) * R * 0.3], [x + Math.cos(t) * R * 0.46, y + Math.sin(t) * R * 0.46], [x - Math.cos(a) * R * 0.3, y - Math.sin(a) * R * 0.3]], s ? tint : white);
    }
    if (ice) for (let i = 0; i < 6; i++) spike(g, cx, cy, R * 0.36, R * 0.14, (i * Math.PI) / 3, tint); else bloom(g, cx, cy, R * 0.36, tint);
  } else if (v === '+2') {
    if (ice) for (const s of [-1, 1]) spike(g, cx + s * R * 0.3, cy + R * 0.85, R * 1.7, R * 0.6, -Math.PI / 2 + s * 0.24, tint);
    else for (const s of [-1, 1]) {                          // 兩把摺扇
      const px = cx + s * R * 0.12, py = cy + R * 0.62, mid = -Math.PI / 2 + s * 0.5;
      g.fillStyle = s < 0 ? white : tint; g.beginPath(); g.moveTo(px, py); g.arc(px, py, R * 1.35, mid - 0.55, mid + 0.55); g.closePath(); g.fill();
      g.strokeStyle = d('#7a2a44'); g.lineWidth = Math.max(0.8, R * 0.025);
      for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(mid + k * 0.22) * R * 1.35, py + Math.sin(mid + k * 0.22) * R * 1.35); g.stroke(); }
    }
    text2(g, cx, cy + R * 0.12, '+2', R * 0.95, white, d('#2a1020'), 'center', TITLE_FONT);
  } else {                                                   // 變色／+4：四色花瓣或四色晶柱
    QUADS.forEach((c, i) => {
      const a = -Math.PI / 4 - (i * Math.PI) / 2, col = d(COLOR_HEX[c]);
      if (ice) spike(g, cx, cy, R * 1.04, R * 0.72, a, col);
      else { g.fillStyle = col; g.strokeStyle = white; g.lineWidth = 1.2; g.beginPath(); g.ellipse(cx + Math.cos(a) * R * 0.52, cy + Math.sin(a) * R * 0.52, R * 0.52, R * 0.36, a, 0, Math.PI * 2); g.fill(); g.stroke(); }
    });
    if (v === 'Wild+4') { disc(g, cx, cy, R * 0.52, d('#140f22')); text2(g, cx, cy + 1, '+4', R * 0.68, white, null, 'center', TITLE_FONT); }
    else if (ice) { disc(g, cx, cy, R * 0.22, white); for (let i = 0; i < 4; i++) spike(g, cx, cy, R * 0.6, R * 0.16, (i * Math.PI) / 2, white); }
    else bloom(g, cx, cy, R * 0.34, white);
  }
  if (label) {                                               // 大張時加上牌名橫帶
    const y = label.y, w = label.w;
    rrect(g, cx - w / 2, y - w * 0.11, cx + w / 2, y + w * 0.11, w * 0.11, d(ice ? '#082238' : '#3a1020'), white, 1);
    text2(g, cx, y + 1, NAMES[skin][v], w * 0.14, white, null, 'center', UI_FONT);
  }
}
