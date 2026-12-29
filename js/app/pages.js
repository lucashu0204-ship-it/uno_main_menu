// 成就頁與收藏頁（獨立畫面）
import { sfx } from '../audio/sfx.js';
import { ACHIEVEMENTS, ACH_CATS, BACKS, BONUS_THEMES, HIDDEN_EMOTES, FRAMES, SKINS, TITLES, achValue } from '../config/achievements.js';
import { TITLE_FONT, UI_FONT } from '../config/constants.js';
import { EDGE, W } from '../config/layout.js';
import { PROFILE } from '../config/profile.js';
import { PROGRESS, doneCount, equipped, progressValues, rewardOpen, saveProgress } from '../config/progress.js';
import { BASE_THEMES, T, THEMES, saveBaseTheme } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { drawFace } from '../render/avatar.js';
import { drawBack } from '../render/cards.js';
import { drawSkinBack, drawSkinFace } from '../render/skins.js';
import { Card } from '../game/Card.js';
import { drawFrame } from '../render/frames.js';
import { rrect, text2 } from '../render/primitives.js';

const COL_TABS = [['back', '牌背'], ['frame', '頭像框'], ['theme', '牌桌主題'], ['title', '稱號'], ['emote', '隱藏語錄']];
const colTabs = () => COL_TABS.filter(([id]) => id !== 'emote' || PROGRESS.hidden);
const ALL_REWARDS = [['牌背', BACKS], ['頭像框', FRAMES], ['牌背', SKINS], ['主題', BONUS_THEMES], ['稱號', TITLES]];
const needLabel = (r) => (r.need ? `需「${(ACHIEVEMENTS.find((a) => a.id === r.need) || {}).name}」` : `需 ${r.count} 個成就`);
const rewardsOf = (id) => ALL_REWARDS.flatMap(([kind, list]) => list.filter((r) => r.need === id).map((r) => `${kind}「${r.name || r.text || r.id}」`));
const colItems = (tab) => ({
  back: [...BACKS, ...SKINS.map((s) => ({ ...s, id: `skin:${s.id}`, skin: s.id }))], frame: [{ id: '', name: '無' }, ...FRAMES], title: [{ id: '', name: '無' }, ...TITLES], emote: HIDDEN_EMOTES,
  theme: [...BASE_THEMES.map((id) => ({ id })), ...BONUS_THEMES]
})[tab];
// 可上下滑動的內容區（成就卡、收藏格子）
const VIEW = { ach: [176, 710], col: [162, 626] };
const ROW = { ach: 184, col: 222 };
const tile = (i) => [W / 2 - 260 + (i % 3) * 280 + 132, 170 + Math.floor(i / 3) * ROW.col + 105];
const bar = (x, y, w, k, color) => { rrect(ctx, x, y, x + w, y + 10, 5, T.INK, null); if (k > 0) rrect(ctx, x, y, x + Math.max(10, w * Math.min(1, k)), y + 10, 5, color, null); };

// 主題預覽：用該主題的配色畫一張迷你牌桌
function themePreview(x, y, w, h, th, ok) {
  const cx = x + w / 2, cy = y + h / 2;
  const oval = (rx, ry, fill, line) => { ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy + 5, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
  ctx.save(); ctx.globalAlpha = ok ? 1 : 0.4;
  rrect(ctx, x, y, x + w, y + h, 10, th.TATAMI, th.GOLD_DARK, 2);
  rrect(ctx, x, y, x + w, y + 16, 8, th.WOOD, null);
  oval(w * 0.38, h * 0.34, th.LACQUER, th.GOLD);
  oval(w * 0.27, h * 0.23, th.LACQUER_IN, th.GOLD_DARK);
  rrect(ctx, cx - 30, cy - 16, cx - 4, cy + 22, 4, th.PAPER, th.INK, 1);
  rrect(ctx, cx + 4, cy - 16, cx + 30, cy + 22, 4, th.SHU, th.PAPER, 2);
  for (const lx of [x + 18, x + w - 18]) { ctx.fillStyle = th.SHU; ctx.beginPath(); ctx.ellipse(lx, y + 34, 9, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = th.GOLD; ctx.fillRect(lx - 1, y + 46, 2, 9); }
  ctx.restore();
}

// 傳說等級：流光外框與標籤
function legendFrame(cx, cy) {
  ctx.save(); ctx.shadowColor = '#ffd25a'; ctx.shadowBlur = 18 + 10 * Math.sin(performance.now() / 260);
  rrect(ctx, cx - 132, cy - 105, cx + 132, cy + 105, 16, null, '#ffd25a', 3.5); ctx.restore();
  rrect(ctx, cx + 62, cy - 100, cx + 126, cy - 68, 16, '#8c1408', '#ffd25a', 2);
  text2(ctx, cx + 94, cy - 84, '傳說', 19, '#ffe9a8', null, 'center', TITLE_FONT);
}

export class PagesMixin {
  showPage(page) {
    this.screen = page; this.modal = null; this.ovBtns = []; this.resetScroll();
    this.achCat = this.achCat || 0; this.colTab = this.colTab || 'back'; this.backupNote = '';
    this.buildPageButtons();
    this.lockInput(240);
  }

  buildPageButtons() {
    const click = (fn) => () => { sfx.play('click'); fn(); };
    const tab = (cx, cy, w, text, on, fn) => ({ cx, cy, w, h: 48, compact: true, text, style: on ? 'solid' : 'ghost', color: '#2b6e58', px: 22, cmd: click(() => { fn(); this.buildPageButtons(); }) });
    this.btns = [{ cx: 90 + EDGE * 2, cy: 46, w: 140, h: 54, compact: true, text: '返回', icon: 'back', style: 'ghost', px: 22, cmd: click(() => this.showMainMenu()) }];
    if (this.screen === 'ach') {
      this.btns.push(...ACH_CATS.map((c, i) => tab(W / 2 + (i - 1.5) * 210, 142, 190, c.name, this.achCat === i, () => { this.achCat = i; this.resetScroll(); })));
      return;
    }
    this.btns.push(...colTabs().map(([id, label], i) => tab(W / 2 + (i - (colTabs().length - 1) / 2) * 172, 128, 158, label, this.colTab === id, () => { this.colTab = id; this.resetScroll(); })));
    if (this.colTab !== 'emote') this.btns.push(...colItems(this.colTab).map((item, i) => ({
      cx: tile(i)[0], cy: tile(i)[1], w: 264, h: 210, style: 'invisible', scroll: true, id: `item-${item.id || 'none'}`, disabled: !rewardOpen(item),
      cmd: click(() => { this.equipItem(this.colTab, item.id); this.buildPageButtons(); })
    })));
    this.btns.push(
      { cx: W / 2 + 40, cy: 668, w: 220, h: 50, compact: true, text: '匯出進度代碼', style: 'ghost', px: 22, cmd: click(() => this.exportProgress()) },
      { cx: W / 2 + 290, cy: 668, w: 220, h: 50, compact: true, text: '匯入進度代碼', style: 'ghost', px: 22, cmd: click(() => this.importProgress()) });
  }

  resetScroll() { this.scrollY = 0; this.scrollV = 0; this.drag = null; }

  isPage() { return (this.screen === 'ach' || this.screen === 'col') && !this.modal; }

  scrollMax() {
    const ach = this.screen === 'ach';
    const n = ach ? ACHIEVEMENTS.filter((a) => a.cat === this.achCat).length : colItems(this.colTab).length;
    const [top, bottom] = VIEW[this.screen], rows = Math.ceil(n / (ach ? 2 : 3));
    return Math.max(0, rows * ROW[this.screen] + 8 - (bottom - top));
  }

  scrollBy(dy) { this.scrollY = Math.max(0, Math.min(this.scrollMax(), this.scrollY + dy)); }

  // 內容區按下先記著，放開時沒有移動才算點擊
  startDrag(mx, my) {
    const [top, bottom] = VIEW[this.screen], left = this.screen === 'col' ? W / 2 - 266 : 0;
    if (my < top || my > bottom || mx < left) return false;
    this.drag = { x: mx, y: my, lastY: my, t: performance.now(), moved: false, stopped: Math.abs(this.scrollV) > 2 };
    this.scrollV = 0;
    return true;
  }

  moveDrag(my) {
    const d = this.drag;
    if (!d) return;
    if (Math.abs(my - d.y) > 12) d.moved = true;
    if (d.moved) { this.scrollBy(d.lastY - my); this.scrollV = d.lastY - my; }
    d.lastY = my; d.t = performance.now();
  }

  endDrag(cancelled) {
    const d = this.drag; this.drag = null;
    if (!d) return;
    if (performance.now() - d.t > 90) this.scrollV = 0;       // 停住才放開：不要再滑
    if (cancelled || d.moved || d.stopped || !this.isPage()) return;
    const y = d.y + this.scrollY;
    const hit = this.btns.find((b) => b.scroll && !b.disabled && Math.abs(d.x - b.cx) <= b.w / 2 && Math.abs(y - b.cy) <= b.h / 2);
    if (hit) hit.cmd();
  }

  drawScrolled(draw) {
    const [top, bottom] = VIEW[this.screen], max = this.scrollMax();
    if (!this.drag && Math.abs(this.scrollV) > 0.3) { this.scrollBy(this.scrollV); this.scrollV *= 0.92; }
    this.scrollY = Math.min(this.scrollY, max);
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, bottom - top); ctx.clip(); ctx.translate(0, -this.scrollY); draw(); ctx.restore();
    if (max) {                                                 // 右側捲軸
      const h = bottom - top, th = Math.max(48, (h * h) / (h + max)), x = W / 2 + 572;
      rrect(ctx, x, top, x + 6, bottom, 3, T.INK, null);
      rrect(ctx, x, top + ((h - th) * this.scrollY) / max, x + 6, top + ((h - th) * this.scrollY) / max + th, 3, T.GOLD, null);
    }
  }

  equipItem(kind, id) {
    if (kind === 'theme') {
      if (BASE_THEMES.includes(id)) { saveBaseTheme(id); PROGRESS.equip.theme = ''; } else PROGRESS.equip.theme = id;
    } else if (kind === 'back' && String(id).startsWith('skin:')) PROGRESS.equip.skin = id.slice(5);
    else {
      PROGRESS.equip[kind] = id;
      if (kind === 'back') PROGRESS.equip.skin = '';            // 換回單一牌背就卸下整套牌組
    }
    saveProgress(); this.applyEquipped();
  }

  pageHeader(title, sub) {
    ctx.fillStyle = 'rgba(8,10,14,0.45)'; ctx.fillRect(0, 0, W, 720);
    text2(ctx, W / 2, 44, title, 40, T.GOLD, T.INK, 'center', TITLE_FONT);
    text2(ctx, W / 2, 82, sub, 22, T.PAPER, null, 'center', UI_FONT, 'normal');
  }

  renderAch() {
    const n = doneCount(), values = progressValues();
    this.pageHeader('成就', `已解鎖 ${n} / ${ACHIEVEMENTS.length}`);
    bar(W / 2 - 200, 96, 400, n / ACHIEVEMENTS.length, T.GOLD);
    const cat = ACH_CATS[this.achCat];
    this.drawScrolled(() => ACHIEVEMENTS.filter((a) => a.cat === this.achCat).forEach((a, i) => {
      const x = W / 2 - 562 + (i % 2) * 566, y = 180 + Math.floor(i / 2) * ROW.ach, done = !!PROGRESS.done[a.id], secret = a.hidden && !done;
      rrect(ctx, x, y, x + 550, y + 172, 16, done ? '#263526' : T.WOOD, done ? T.GOLD : T.GOLD_DARK, done ? 3 : 1.5);
      ctx.fillStyle = done ? cat.color : T.INK; ctx.strokeStyle = done ? T.GOLD : T.GOLD_DARK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + 58, y + 62, 40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      text2(ctx, x + 58, y + 63, secret ? '？' : done ? '✓' : cat.mark, 36, done ? T.PAPER : T.MUTED, null, 'center', TITLE_FONT);
      text2(ctx, x + 114, y + 32, secret ? '？？？' : a.name, 32, done ? T.GOLD : T.PAPER, null, 'left');
      text2(ctx, x + 114, y + 72, secret ? '隱藏成就' : a.desc, 24, T.PAPER, null, 'left', UI_FONT, 'normal');
      const rewards = secret ? [] : rewardsOf(a.id);
      if (rewards.length) text2(ctx, x + 114, y + 108, `獎勵：${rewards.join('、')}`, rewards.length > 1 ? 19 : 22, T.GOLD, null, 'left', UI_FONT, 'normal');
      const goal = a.goal || 1, v = done ? goal : Math.min(goal, achValue(a, values));
      bar(x + 22, y + 142, 380, v / goal, done ? T.GOLD : cat.color);
      text2(ctx, x + 530, y + 147, `${v} / ${goal}`, 22, done ? T.GOLD : T.PAPER, null, 'right', UI_FONT, 'normal');
    }));
    this.btns.forEach((b) => this.drawButton(b));
  }

  renderCol() {
    const items = colItems(this.colTab), eq = equipped(), open = this.colTab === 'emote' ? items.length : items.filter(rewardOpen).length;
    this.pageHeader('收藏', `本分類已解鎖 ${open} / ${items.length}`);
    const px = W / 2 - 420;
    rrect(ctx, px - 140, 172, px + 140, 610, 16, T.WOOD, T.GOLD_DARK, 1.5);
    text2(ctx, px, 200, '目前造型', 24, T.MUTED, null);
    if (!drawFace(ctx, px, 272, 44, PROFILE.avatar)) { ctx.fillStyle = T.INK; ctx.beginPath(); ctx.arc(px, 272, 44, 0, Math.PI * 2); ctx.fill(); }
    drawFrame(ctx, px, 272, 44, eq.frame);
    text2(ctx, px, 346, PROFILE.name || '玩家', 28, T.PAPER, null);
    text2(ctx, px, 376, eq.title || '尚無稱號', 22, T.GOLD, null, 'center', UI_FONT, 'normal');
    drawBack(ctx, px - 55, 406, 110, 160, 0, eq.skin ? `skin:${eq.skin}` : eq.back);
    text2(ctx, px, 590, this.themeName, 22, T.MUTED, null, 'center', UI_FONT, 'normal');

    this.drawScrolled(() => items.forEach((item, i) => {
      const [cx, cy] = tile(i), ok = this.colTab === 'emote' || rewardOpen(item);
      const on = this.colTab === 'theme' ? this.themeName === item.id : this.colTab !== 'emote' && (this.colTab === 'back' && eq.skin ? `skin:${eq.skin}` : eq[this.colTab] || '') === item.id;
      rrect(ctx, cx - 132, cy - 105, cx + 132, cy + 105, 16, on ? '#263526' : T.WOOD, on ? T.GOLD : T.GOLD_DARK, on ? 3.5 : 1.5);
      let label = item.name || item.id;
      if (item.skin) {                                        // 傳說牌組：牌背＋功能牌正面
        drawSkinBack(ctx, cx - 86, cy - 96, 80, 116, item.skin, ok ? 0 : 0.55); drawSkinFace(ctx, cx + 6, cy - 96, 80, 116, new Card('red', 'Reverse'), item.skin, ok ? 0 : 0.55);
        legendFrame(cx, cy);
      } else if (this.colTab === 'back') drawBack(ctx, cx - 40, cy - 95, 80, 116, ok ? 0 : 0.65, item.id);
      else if (this.colTab === 'frame') { ctx.fillStyle = T.INK; ctx.beginPath(); ctx.arc(cx, cy - 36, 42, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = ok ? 1 : 0.35; drawFrame(ctx, cx, cy - 36, 42, item.id); ctx.globalAlpha = 1; }
      else if (this.colTab === 'theme') {
        themePreview(cx - 112, cy - 93, 224, 114, THEMES[item.id], ok);
        if (item.legend) legendFrame(cx, cy);
      }
      else if (this.colTab === 'title') text2(ctx, cx, cy - 36, item.id || '—', 32, ok ? T.GOLD : T.MUTED, null, 'center', TITLE_FONT);
      else { rrect(ctx, cx - 112, cy - 74, cx + 112, cy + 2, 16, ok ? item.bg : T.INK, T.GOLD_DARK, 1.5); text2(ctx, cx, cy - 36, ok ? item.text : '？？？', 28, ok ? item.fg : T.MUTED, null); label = `「${item.stamp}」${item.id === 'eight' ? '・有語音' : ''}`; }
      if (this.colTab === 'frame' && item.legend) legendFrame(cx, cy);
      if (this.colTab !== 'title') text2(ctx, cx, cy + 46, label, 27, ok ? T.PAPER : T.MUTED, null);
      text2(ctx, cx, cy + 83, ok ? (on ? '使用中' : this.colTab === 'emote' ? '已加入語錄選單' : '點擊套用') : needLabel(item), 22, on ? T.GOLD : ok ? T.PAPER : T.MUTED, null, 'center', UI_FONT, 'normal');
    }));
    text2(ctx, W / 2 - 330, 668, this.backupNote || '換手機前請先匯出進度', 22, this.backupNote ? T.GOLD : T.MUTED, null, 'center', UI_FONT, 'normal');
    this.btns.forEach((b) => this.drawButton(b));
  }
}
