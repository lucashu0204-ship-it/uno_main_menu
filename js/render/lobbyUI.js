// 多人連線畫面：連線選單、大廳、連線提示、結算排名、玩家頭像（印章風）
import { RULE_LIST, ruleSummary } from '../config/rules.js';
import { drawFace } from './avatar.js';
import { drawFramed } from './frames.js';
import { TITLE_FONT, UI_FONT } from '../config/constants.js';
import { H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { blend, easeOutBack } from '../utils/math.js';
import { rrect, text2 } from './primitives.js';
import { drawWashiBg, rgba } from './table.js';

export const SEAT_COLORS = ['#c83e37', '#d99b26', '#2b6e58', '#2b5b7e'];
export const seatColor = (seat) => SEAT_COLORS[((seat % 4) + 4) % 4];
const initial = (name) => Array.from(String(name || '?'))[0] || '?';
const dots = (now) => '.'.repeat(Math.floor(now / 380) % 4);

// 印章風頭像：圓形、米白內框、單字
export function drawSeal(ctx, x, y, r, ch, color, glow = 0) {
  if (glow > 0) {
    const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.9);
    g.addColorStop(0, rgba(color, 0.45 * glow)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(x + 2, y + 4, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color; ctx.strokeStyle = T.GOLD; ctx.lineWidth = Math.max(1.5, r * 0.07);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = rgba(T.PAPER, 0.55); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, Math.PI * 2); ctx.stroke();
  text2(ctx, x, y + r * 0.04, ch, r * 0.95, T.PAPER, null, 'center', TITLE_FONT);
}
export const drawAvatar = (ctx, x, y, r, name, seat, glow = 0) => drawSeal(ctx, x, y, r, initial(name), seatColor(seat), glow);

function backdrop(ctx, now) {
  drawWashiBg(ctx);
  ctx.fillStyle = 'rgba(8,7,6,0.6)'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, W * 0.5);
  g.addColorStop(0, 'rgba(255,190,110,0.17)'); g.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 24; i++) {                         // 飄升的金色光點（無狀態，由時間算出）
    const x = ((i * 211) % W) + Math.sin(now / 1800 + i) * 22;
    const y = H + 20 - ((now / 38 + i * 83) % (H + 40));
    ctx.fillStyle = rgba(T.GOLD, 0.2 + 0.35 * Math.abs(Math.sin(now / 700 + i)));
    ctx.beginPath(); ctx.arc(x, y, 1.3 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
  }
}

function heading(ctx, y, title, sub) {
  text2(ctx, W / 2, y, title, 54, T.GOLD, '#2a1a05', 'center', TITLE_FONT);
  const half = title.length * 27 + 34;
  ctx.strokeStyle = rgba(T.GOLD, 0.7); ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(W / 2 + s * half, y); ctx.lineTo(W / 2 + s * (half + 150), y); ctx.stroke();
    ctx.fillStyle = T.GOLD; ctx.beginPath(); ctx.moveTo(W / 2 + s * (half + 158), y); ctx.lineTo(W / 2 + s * (half + 150), y - 5); ctx.lineTo(W / 2 + s * (half + 142), y); ctx.lineTo(W / 2 + s * (half + 150), y + 5); ctx.fill();
  }
  if (sub) text2(ctx, W / 2, y + 54, sub, 18, T.MUTED, null, 'center', UI_FONT, 'normal');
}

function panel(ctx, x1, y1, x2, y2, border = T.GOLD) {
  rrect(ctx, x1 + 6, y1 + 10, x2 + 6, y2 + 10, 18, '#080706', null);
  rrect(ctx, x1, y1, x2, y2, 18, blend(T.WOOD, T.INK, 0.15), border, 3);
  rrect(ctx, x1 + 9, y1 + 9, x2 - 9, y2 - 9, 13, null, rgba(T.GOLD, 0.3), 1);
}

function pill(ctx, x, y, w, text, fill, fg) {
  rrect(ctx, x - w / 2, y - 13, x + w / 2, y + 13, 13, fill, null);
  text2(ctx, x, y, text, 14, fg, null, 'center', UI_FONT, 'bold');
}

// 座位卡位置（畫面與點擊區域共用）
export function seatGeo(i) {
  const cw = 250, ch = 212, sg = 18, cy = 380, x1 = W / 2 - (4 * cw + 3 * sg) / 2 + i * (cw + sg);
  return { x1, x2: x1 + cw, y1: cy - ch / 2, y2: cy + ch / 2, cx: x1 + cw / 2, cy, cw, ch };
}

export function drawOnlineMenu(ctx, app, now) {
  backdrop(ctx, now);
  heading(ctx, 92, '多人連線', '邀請朋友，一起在茶室對戰');
  const cards = [
    { cx: W / 2 - 220, color: '#c83e37', seal: '主', title: '建立房間', lines: ['你當房主', '把 4 碼代碼分享給朋友'] },
    { cx: W / 2 + 220, color: '#2b5b7e', seal: '客', title: '加入房間', lines: ['輸入朋友給的', '4 碼房間代碼'] },
  ];
  cards.forEach((c, i) => {
    const w = 400, h = 290, cy = 335, x1 = c.cx - w / 2, y1 = cy - h / 2;
    const pulse = 0.5 + 0.5 * Math.sin(now / 650 + i * 1.8);
    ctx.globalAlpha = app.connecting ? 0.45 : 1;
    rrect(ctx, x1 + 6, y1 + 10, x1 + w + 6, y1 + h + 10, 18, '#080706', null);
    rrect(ctx, x1, y1, x1 + w, y1 + h, 18, blend(T.WOOD, T.INK, 0.2), blend(T.GOLD_DARK, T.GOLD, pulse), 3);
    rrect(ctx, x1 + 9, y1 + 9, x1 + w - 9, y1 + h - 9, 13, null, rgba(T.GOLD, 0.28), 1);
    rrect(ctx, x1 + 40, y1 + 26, x1 + w - 40, y1 + 33, 3, c.color, null);
    drawSeal(ctx, c.cx, y1 + 108, 50, c.seal, c.color, pulse * 0.6);
    text2(ctx, c.cx, y1 + 196, c.title, 32, T.PAPER, null, 'center', TITLE_FONT);
    c.lines.forEach((l, k) => text2(ctx, c.cx, y1 + 234 + k * 26, l, 17, T.MUTED, null, 'center', UI_FONT, 'normal'));
    ctx.globalAlpha = 1;
  });
  if (!window.UNO_SERVER) text2(ctx, W / 2, 528, '房主需保持畫面開啟，離開會讓所有人斷線', 15, T.MUTED, null, 'center', UI_FONT, 'normal');
  if (app.netNotice) {
    const busy = app.connecting, col = busy ? T.GOLD : '#f4acb7';
    if (busy) {
      ctx.strokeStyle = T.GOLD; ctx.lineWidth = 3; ctx.beginPath();
      ctx.arc(W / 2 - 150, 562, 9, now / 220, now / 220 + Math.PI * 1.4); ctx.stroke();
    }
    text2(ctx, W / 2 + (busy ? 10 : 0), 562, app.netNotice, 16, col, null, 'center', UI_FONT, 'normal');
  }
}

export function drawLobby(ctx, app, now) {
  backdrop(ctx, now);
  if (app.rulesOpen) {                                              // 進階選項（房規）面板
    text2(ctx, W / 2, 74, '進階選項', 34, T.GOLD, null, 'center', UI_FONT, 'bold');
    RULE_LIST.forEach((r, i) => text2(ctx, W / 2 + (i % 2 ? 275 : -275), 156 + Math.floor(i / 2) * 104 + 46, r.desc, 16, T.MUTED, null, 'center', UI_FONT, 'normal'));
    return;
  }
  const lobby = app.lobby || [];
  // 房間代碼牌
  text2(ctx, W / 2, 46, '房間代碼', 16, T.MUTED, null, 'center', UI_FONT, 'normal');
  const code = String(app.roomCode || '').padEnd(4, '？').slice(0, 4), tw = 78, th = 96, gap = 14, x0 = W / 2 - (4 * tw + 3 * gap) / 2;
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * (tw + gap), y = 68;
    rrect(ctx, x + 4, y + 8, x + tw + 4, y + th + 8, 12, '#080706', null);
    rrect(ctx, x, y, x + tw, y + th, 12, T.PAPER, T.GOLD_DARK, 3);
    rrect(ctx, x + 6, y + 6, x + tw - 6, y + th - 6, 8, null, rgba(T.GOLD_DARK, 0.5), 1);
    text2(ctx, x + tw / 2, y + th / 2 + 2, code[i], 68, '#9e2520', null, 'center', TITLE_FONT);
  }
  const toast = app.toast && now - app.toast.t0 < 1800 ? app.toast.text : null;
  text2(ctx, W / 2, 188, toast || '把代碼傳給朋友，請他們選「加入房間」輸入', 16, toast ? T.GOLD : T.MUTED, null, 'center', UI_FONT, 'normal');

  // 四個座位
  const st = app.settings || { turnLimit: 30000, fillBots: true, games: 1 };
  const meP = lobby.find((p) => p && p.seat === app.mySeat), host = !!(meP && meP.host);
  let humans = 0;
  for (let i = 0; i < 4; i++) {
    const p = lobby[i], { x1, x2, y1, y2, cx, cy } = seatGeo(i);
    ctx.save();
    if (p) {
      humans++;
      const t = app.seatT && app.seatT[i], k = t ? easeOutBack(Math.min((now - t) / 520, 1)) : 1;
      ctx.translate(cx, cy); ctx.scale(Math.max(k, 0.05), Math.max(k, 0.05)); ctx.translate(-cx, -cy);
      const me = i === app.mySeat;
      rrect(ctx, x1 + 5, y1 + 9, x2 + 5, y2 + 9, 16, '#080706', null);
      rrect(ctx, x1, y1, x2, y2, 16, blend(T.WOOD, T.INK, 0.2), me ? T.GOLD : T.GOLD_DARK, me ? 3.5 : 2);
      rrect(ctx, x1 + 8, y1 + 8, x2 - 8, y2 - 8, 11, null, rgba(T.GOLD, me ? 0.4 : 0.2), 1);
      rrect(ctx, x1 + 32, y1 + 22, host && !p.host ? x2 - 84 : x2 - 32, y1 + 28, 3, seatColor(i), null);
      drawFramed(ctx, cx, y1 + 78, 44, drawFace(ctx, cx, y1 + 78, 44, p.avatar, me ? T.GOLD : T.GOLD_DARK), p.frame);
      if (host && !p.host) pill(ctx, x2 - 44, y1 + 26, 60, '踢出', '#7a1d18', T.PAPER);
      text2(ctx, cx, y1 + (p.title ? 141 : 146), String(p.name).slice(0, 8), 26, T.PAPER, null);
      if (p.title) text2(ctx, cx, y1 + 165, p.title, 13, T.GOLD, null, 'center', UI_FONT, 'normal');
      if (p.away) pill(ctx, cx, y1 + 184, 128, '離線・保留座位', '#7a1d18', T.PAPER);
      else if (p.host && me) { pill(ctx, cx - 36, y1 + 184, 60, '房主', T.GOLD, '#3a2a08'); pill(ctx, cx + 36, y1 + 184, 60, '你', T.SHU, T.PAPER); }
      else if (p.host) pill(ctx, cx, y1 + 184, 64, '房主', T.GOLD, '#3a2a08');
      else if (me) pill(ctx, cx, y1 + 194, 60, '你', T.SHU, T.PAPER);
      else pill(ctx, cx, y1 + 184, 74, '已加入', rgba(T.PAPER, 0.16), T.PAPER);
    } else {
      const a = 0.45 + 0.35 * Math.sin(now / 500 + i);
      ctx.setLineDash([9, 8]);
      rrect(ctx, x1, y1, x2, y2, 16, rgba(T.INK, 0.35), rgba(T.GOLD_DARK, 0.75), 2);
      ctx.strokeStyle = rgba(T.GOLD, a * 0.8); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, y1 + 84, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      text2(ctx, cx, y1 + 86, '？', 46, rgba(T.GOLD, a), null, 'center', TITLE_FONT);
      text2(ctx, cx - 4, y1 + 146, '等待加入', 22, T.MUTED, null, 'center', UI_FONT, 'normal');
      text2(ctx, cx + 48, y1 + 146, dots(now), 22, T.GOLD, null, 'left', UI_FONT, 'normal');
      text2(ctx, cx, y1 + 182, st.fillBots ? '空位由電腦補上' : '不補電腦（空位不參賽）', 14, T.MUTED, null, 'center', UI_FONT, 'normal');
    }
    ctx.restore();
  }
  if (!host) text2(ctx, W / 2, 536, `房主設定：回合 ${st.turnLimit ? st.turnLimit / 1000 + ' 秒' : '不限時'}　·　電腦補位 ${st.fillBots ? '開' : '關'}　·　連續對戰 ${st.games || 1} 場${ruleSummary(st.rules) ? '　·　房規：' + (ruleSummary(st.rules).split('、').length > 3 ? ruleSummary(st.rules).split('、').length + ' 項（見進階選項）' : ruleSummary(st.rules)) : ''}`, 17, T.PAPER, null, 'center', UI_FONT, 'normal');
  const hint = host ? (st.fillBots ? '沒坐滿的位置由電腦補上' : '不補電腦，至少 2 位玩家才能開始') : `等待房主開始遊戲${dots(now)}`;
  text2(ctx, W / 2, 598, `已加入 ${humans} / 4 位玩家　·　${hint}`, 16, T.GOLD, null, 'center', UI_FONT, 'normal');
  if (app.netNotice) text2(ctx, W / 2, 626, app.netNotice, 16, '#f4acb7', null, 'center', UI_FONT, 'normal');
}

export function drawNetInfo(ctx, app, now) {
  backdrop(ctx, now);
  const x1 = W / 2 - 290, y1 = H / 2 - 140, x2 = W / 2 + 290, y2 = H / 2 + 140;
  panel(ctx, x1, y1, x2, y2, T.SHU);
  ctx.fillStyle = rgba(T.SHU, 0.9); ctx.strokeStyle = T.GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(W / 2, y1 + 66, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text2(ctx, W / 2, y1 + 68, '！', 44, T.PAPER, null, 'center', TITLE_FONT);
  text2(ctx, W / 2, y1 + 138, app.netNotice, 24, T.GOLD, null);
}

// 結算：依名次排列的四家排名（冠軍在前，其餘依剩牌數）
export function drawRanking(ctx, g, y) {
  const slots = [0, 1, 2, 3].filter((l) => !(g.absent && g.absent[l]));
  const order = slots.sort((a, b) => (a === g.winner ? -1 : b === g.winner ? 1 : g.hands[a].length - g.hands[b].length));
  const cw = 152, gap = 8, x0 = W / 2 - (order.length * cw + (order.length - 1) * gap) / 2, medal = ['#d4af37', '#b8bcc4', '#b87333', '#5a5348'];
  order.forEach((p, rank) => {
    const x = x0 + rank * (cw + gap), win = p === g.winner;
    rrect(ctx, x, y, x + cw, y + 64, 10, win ? '#5a4210' : T.WOOD, win ? T.GOLD : T.GOLD_DARK, win ? 2.5 : 1.2);
    const face = drawFramed(ctx, x + 32, y + 33, 18, drawFace(ctx, x + 32, y + 33, 18, g.avatars && g.avatars[p]), g.frames && g.frames[p]), tx = x + (face ? 58 : 14);
    text2(ctx, tx, y + 23, String(g.nameOf(p) || '').slice(0, 5) + (p === 0 ? '（你）' : ''), 15, win ? T.GOLD : T.PAPER, null, 'left', UI_FONT, 'normal');
    text2(ctx, tx, y + 46, win ? '冠軍' : `剩 ${g.hands[p].length} 張`, 14, win ? T.GOLD : T.MUTED, null, 'left', UI_FONT, 'normal');
    ctx.fillStyle = medal[rank]; ctx.strokeStyle = T.INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x + 9, y + 9, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text2(ctx, x + 9, y + 10, String(rank + 1), 14, rank < 3 ? '#2a1a05' : T.PAPER, null);
  });
}
