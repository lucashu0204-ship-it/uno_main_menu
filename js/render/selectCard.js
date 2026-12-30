// 模式選擇、難度選擇的大卡片
import { drawNailong } from './nailong.js';
import { DRAGON_GOLD, TITLE_FONT, UI_FONT } from '../config/constants.js';
import { T } from '../config/theme.js';
import { Card } from '../game/Card.js';
import { blend } from '../utils/math.js';
import { drawCard } from './cards.js';
import { rrect, text2 } from './primitives.js';

const ball = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const tri = (g, a, b, c, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fill(); };

function hand(g, cards, w) {
  cards.forEach((c, i) => {
    const k = i - (cards.length - 1) / 2;
    g.save(); g.translate(k * w * 0.62, Math.abs(k) * 10); g.rotate(k * 0.2); drawCard(g, -w / 2, -w * 0.71, w, w * 1.42, c); g.restore();
  });
}

const ART = {
  host: (g) => {                                             // 茶室屋子
    tri(g, [-92, -10], [0, -82], [92, -10], '#c9962c'); g.fillStyle = T.PAPER; g.fillRect(-64, -12, 128, 76);
    g.fillStyle = '#9e3a30'; g.fillRect(-22, 14, 44, 50); g.fillStyle = '#6a4a2a'; g.fillRect(-54, 4, 22, 26); g.fillRect(32, 4, 22, 26);
  },
  join: (g) => {                                             // 走進門
    g.fillStyle = '#6a4a2a'; g.fillRect(2, -76, 82, 144); g.fillStyle = T.PAPER; g.fillRect(12, -66, 62, 134); ball(g, 24, 4, 6, '#c9962c');
    g.fillStyle = '#4d8fbd'; g.fillRect(-90, -12, 62, 24); tri(g, [-34, -34], [4, 0], [-34, 34], '#4d8fbd');
  },
  solo: (g) => hand(g, [new Card('red', '7'), new Card('black', 'Wild'), new Card('blue', '2')], 76),
  multi: (g) => [[-70, 18, '#2b6e58'], [70, 18, '#8a5a14'], [0, -4, '#9e3a30']].forEach(([x, y, c]) => {
    ball(g, x, y - 28, 27, T.PAPER); g.fillStyle = c; g.beginPath(); g.arc(x, y + 52, 48, Math.PI, 0); g.fill(); ball(g, x, y - 28, 21, c);
  }),
  book: (g) => {
    for (const s of [-1, 1]) {
      g.fillStyle = T.PAPER; g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(s * 50, -66, s * 96, -44); g.lineTo(s * 96, 44); g.quadraticCurveTo(s * 50, 22, 0, 50); g.closePath(); g.fill();
      g.strokeStyle = '#8a7a60'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(s * 18, -22 + i * 16); g.lineTo(s * 78, -30 + i * 16); g.stroke(); }
    }
    g.fillStyle = '#c73e36'; g.fillRect(-4, -40, 8, 96);
  },
  dragon: (g) => drawNailong(g, 0, -4, 96),
  normal: (g) => hand(g, [new Card('yellow', 'Skip'), new Card('green', '5'), new Card('red', '+2'), new Card('blue', 'Reverse')], 66),
  hard: (g) => {
    tri(g, [-70, 20], [-30, -84], [-8, -20], '#e0453a'); tri(g, [70, 20], [30, -84], [8, -20], '#e0453a');
    tri(g, [-44, -20], [0, -92], [44, -20], '#f0903a');
    ball(g, 0, 10, 56, '#1c2438');
    for (const s of [-1, 1]) tri(g, [s * 40, -14], [s * 8, 4], [s * 34, 14], '#ff5a48');
    g.strokeStyle = '#ff5a48'; g.lineWidth = 6; g.beginPath(); g.moveTo(-24, 40); g.lineTo(-8, 30); g.lineTo(8, 40); g.lineTo(24, 30); g.stroke();
  }
};

const CARD_BG = '#2b1f18';

// 傳說主題：金邊換成該主題的顏色，四角再加裝飾
function legendEdge(g, x, y, x2, y2, now) {
  g.save(); g.shadowColor = T.GOLD; g.shadowBlur = 14 + 8 * Math.sin(now / 300);
  rrect(g, x, y, x2, y2, 22, null, T.GOLD, 3);
  g.strokeStyle = T.PAPER; g.fillStyle = T.GOLD; g.lineWidth = 2;
  for (const [cx, cy] of [[x + 6, y + 6], [x2 - 6, y + 6], [x + 6, y2 - 6], [x2 - 6, y2 - 6]]) {
    if (T.LEGEND === 'sakura') { for (let k = 0; k < 5; k++) ball(g, cx + Math.cos(k * 1.256 + now / 1400) * 9, cy + Math.sin(k * 1.256 + now / 1400) * 9, 7.5, '#ffb7cd'); ball(g, cx, cy, 4, '#ffe27a'); }
    else if (T.LEGEND === 'ice') { g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 + now / 1800; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17); } g.stroke(); }
    else { ball(g, cx, cy, 11, '#ffd25a'); ball(g, cx, cy, 5, '#b01a08'); }
  }
  g.restore();
}

// b：{ art, color, text, sub, stars, record }
export const CARD_PANEL = CARD_BG;
export function drawCardFrame(g, x, y, x2, y2, now, strong = true) {
  rrect(g, x + 5, y + 9, x2 + 5, y2 + 9, 18, 'rgba(0,0,0,0.5)', null);
  rrect(g, x, y, x2, y2, 18, CARD_BG, strong ? T.GOLD : T.GOLD_DARK, strong ? 3.5 : 2.5);
  rrect(g, x + 8, y + 8, x2 - 8, y2 - 8, 12, null, T.GOLD_DARK, 1.2);
  if (T.LEGEND && strong) legendEdge(g, x, y, x2, y2, now);
}

export function drawSelectCard(g, b, press, now) {
  const sink = press * 6, x = b.cx - b.w / 2, y = b.cy - b.h / 2 + sink, x2 = x + b.w, y2 = y + b.h, small = b.h < 380;
  rrect(g, x + 6, y + 10, x2 + 6, y2 + 10, 22, 'rgba(0,0,0,0.5)', null);
  rrect(g, x, y, x2, y2, 22, CARD_BG, T.GOLD, 4);                    // 全部同一個底色＋金邊
  rrect(g, x + 10, y + 10, x2 - 10, y2 - 10, 15, null, T.GOLD_DARK, 1.5);
  if (T.LEGEND) legendEdge(g, x, y, x2, y2, now);
  const ay = y + (small ? 92 : 140);
  g.save(); g.translate(b.cx, ay + Math.sin(now / 600 + b.cx) * 4); if (small) g.scale(0.68, 0.68); ART[b.art](g); g.restore();
  const ty = y + (small ? 196 : 288);
  text2(g, b.cx, ty, b.text, small ? 32 : 40, '#fff6dc', T.INK, 'center', TITLE_FONT);
  b.sub.split('\n').forEach((line, i) => text2(g, b.cx, ty + 40 + i * 27, line, small ? 18 : 21, '#f3e7cc', null, 'center', UI_FONT, 'normal'));
  if (b.stars) text2(g, b.cx, y2 - (b.record && !small ? 58 : 26), '★'.repeat(b.stars) + '☆'.repeat(3 - b.stars), 24, '#ffe27a', T.INK);
  if (b.record && !small) text2(g, b.cx, y2 - 28, b.record, 18, T.PAPER, null, 'center', UI_FONT, 'normal');
}
