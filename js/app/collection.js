// 成就與收藏：事件追蹤、解鎖橫幅、戰績頁的「成就」「收藏」分頁
import { sfx } from '../audio/sfx.js';
import { ACHIEVEMENTS, BACKS, BONUS_EMOTES, BONUS_THEMES, TITLES } from '../config/achievements.js';
import { EMOTES, H, TITLE_FONT, UI_FONT } from '../config/constants.js';
import { W } from '../config/layout.js';
import { PROGRESS, checkStats, doneCount, equipped, exportCode, importCode, noteJump, noteMatch, noteRound, noteStack, rewardOpen, saveProgress, takeFresh } from '../config/progress.js';
import { RULE_LIST, ruleOn } from '../config/rules.js';
import { T, savedBaseTheme, setTheme } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { scoreRound } from '../game/scoring.js';
import { BACK_STYLE, drawBack } from '../render/cards.js';
import { rrect, text2 } from '../render/primitives.js';
import { askText } from '../utils/dialog.js';
import { copyText } from '../utils/clipboard.js';

const achName = (id) => { const a = ACHIEVEMENTS.find((x) => x.id === id); return a ? a.name : id; };
const needText = (r) => (r.need ? `需：${achName(r.need)}` : r.count ? `需：${r.count} 個成就` : "");
const ACH_PER_PAGE = 14;

export class CollectionMixin {
  initCollection() {
    checkStats(); takeFresh();                                   // 舊戰績可推算的成就直接補發（不跳橫幅）
    this.banners = []; this.roundUnlocks = []; this.statsTab = "stats"; this.achPage = 0; this.backupNote = "";
    this.applyEquipped();
  }

  applyEquipped() {
    const e = equipped();
    BACK_STYLE.id = e.back;
    this.themeName = e.theme || savedBaseTheme();
    setTheme(this.themeName);
  }

  myEmotes() { return [...EMOTES, ...BONUS_EMOTES.filter(rewardOpen)]; }
  myTitle() { return equipped().title; }

  // 把剛解鎖的排進橫幅
  announce() {
    for (const id of takeFresh()) { this.banners.push({ name: achName(id), t0: null }); this.roundUnlocks.push(achName(id)); sfx.play("uno"); }
  }

  // 這一局的紀錄掛在 game 物件上（每一局都是新的）
  achFlags() {
    const g = this.game;
    return g.ach || (g.ach = { drew: 0, hit4: 0, used7: false, taunted: false, maxHand: 0 });
  }

  // 每個動作都會經過這裡（單機與多人共用）
  trackAction(act) {
    const g = this.game;
    if (!g || !act || g.difficulty === "tutorial") return;
    const t = this.achFlags();
    if (act.kind === "draw" && act.player === 0) {
      t.drew += act.count || 0;
      if (act.pen && g.topCard() && g.topCard().value === "Wild+4") t.hit4++;
    }
    if (act.kind === "play" && act.player === 0 && act.card) {
      if (act.swap) t.used7 = true;
      if (act.jump) noteJump();
      if ((act.card.value === "+2" || act.card.value === "Wild+4") && g.pendingDraw) noteStack(g.pendingDraw);
    }
    if (g.hands[0]) t.maxHand = Math.max(t.maxHand, g.hands[0].length);
    this.announce();
  }

  trackRound() {
    const g = this.game;
    if (!g || g.difficulty === "tutorial" || g.achDone) return;
    g.achDone = true;
    const online = !!this.online, won = g.winner === 0, t = this.achFlags(), rules = g.rules || {};
    const std = RULE_LIST.every((r) => r.key === "fast" || ruleOn(rules, r.key) === (r.key === "stack"));
    const top = g.topCard();
    const points = !won ? 0 : online ? (g.round ? g.round.points : 0) : scoreRound(g).points;
    noteRound({ won, diff: online ? "online" : g.difficulty, std, used7: t.used7, hit4: t.hit4, drew: t.drew, maxHand: t.maxHand, finisher: won && top ? top.value : null, taunted: t.taunted, points });
    if (!online && this.match && this.match.over) noteMatch({ won: this.match.champion === 0, target: this.match.target, std });
    if (online && g.series && g.series.over && g.series.total > 1) noteMatch({ won: g.series.champion === 0, target: 0, std });
    this.announce();
  }

  // 解鎖橫幅（畫面上方，一次一個）
  drawBanner(now) {
    if (this.modal === "result") { if (this.banners) this.banners.length = 0; return; }   // 結算畫面已列出本局解鎖
    const b = this.banners && this.banners[0];
    if (!b) return;
    if (b.t0 === null) b.t0 = now;
    const t = (now - b.t0) / 2400;
    if (t >= 1) { this.banners.shift(); return; }
    const a = t < 0.1 ? t / 0.1 : t > 0.8 ? (1 - t) / 0.2 : 1, y = 92 - (1 - Math.min(1, t / 0.1)) * 30;
    ctx.save(); ctx.globalAlpha = a;
    rrect(ctx, W / 2 - 200, y - 24, W / 2 + 200, y + 24, 22, T.WOOD, T.GOLD, 3);
    text2(ctx, W / 2, y, `成就解鎖：${b.name}`, 22, T.GOLD, null);
    ctx.restore();
  }

  drawRoundUnlocks(y1) {
    if (!this.roundUnlocks.length) return;
    const shown = this.roundUnlocks.slice(0, 4).join("、") + (this.roundUnlocks.length > 4 ? ` 等 ${this.roundUnlocks.length} 項` : "");
    text2(ctx, W / 2, y1 - 22, `本局解鎖：${shown}`, 18, T.GOLD, T.INK, "center", UI_FONT);
  }

  // ---- 戰績頁：分頁 ----
  statsTabBtns() {
    return [["stats", "戰績"], ["ach", "成就"], ["col", "收藏"]].map(([id, label], i) => ({
      cx: W / 2 + (i - 1) * 196, cy: H / 2 - 286, w: 180, h: 46, text: label, style: this.statsTab === id ? "solid" : "ghost", color: "#2b6e58", px: 21,
      cmd: () => { sfx.play("click"); this.statsTab = id; this.statsArm = false; this.backupNote = ""; this.openStats(); }
    }));
  }
  closeStatsBtn(cx) {
    return { cx, cy: H / 2 + 286, w: 200, h: 56, text: "關閉", style: "solid", color: T.SHU, px: 22, cmd: () => { sfx.play("click"); this.closeStats(); } };
  }

  achBtns() {
    const pages = Math.ceil(ACHIEVEMENTS.length / ACH_PER_PAGE);
    const turn = (d) => () => { sfx.play("click"); this.achPage = (this.achPage + d + pages) % pages; this.openStats(); };
    return [...this.statsTabBtns(),
      { cx: W / 2 - 210, cy: H / 2 + 286, w: 160, h: 56, text: "上一頁", style: "ghost", px: 20, cmd: turn(-1) },
      { cx: W / 2, cy: H / 2 + 286, w: 160, h: 56, text: "下一頁", style: "ghost", px: 20, cmd: turn(1) },
      this.closeStatsBtn(W / 2 + 215)];
  }

  colBtns() {
    const y1 = H / 2 - 330;
    const equip = (k, v) => { PROGRESS.equip[k] = v; saveProgress(); this.applyEquipped(); };
    const backs = BACKS.map((b, i) => ({ cx: W / 2 + (i - 2.5) * 100, cy: y1 + 164, w: 74, h: 104, style: "invisible", disabled: !rewardOpen(b), cmd: () => { sfx.play("click"); equip("back", b.id); this.openStats(); } }));
    const themes = BONUS_THEMES.map((th, i) => {
      const open = rewardOpen(th), on = equipped().theme === th.id;
      return { cx: W / 2 + (i ? 150 : -150), cy: y1 + 314, w: 270, h: 50, text: open ? `${th.id}${on ? "（使用中）" : ""}` : `${th.id}（${needText(th)}）`, style: on ? "solid" : "ghost", color: "#2b6e58", disabled: !open, px: 18,
        cmd: () => { sfx.play("click"); if (on) { PROGRESS.equip.theme = ""; saveProgress(); this.applyEquipped(); } else equip("theme", th.id); this.openStats(); } };
    });
    const titles = ["", ...TITLES.filter(rewardOpen).map((x) => x.id)], cur = equipped().title;
    const titleBtn = { cx: W / 2, cy: y1 + 402, w: 380, h: 50, text: `稱號：${cur || "無"}（已解鎖 ${titles.length - 1} / ${TITLES.length}）`, style: cur ? "solid" : "ghost", color: "#2b5b7e", px: 18,
      cmd: () => { sfx.play("click"); equip("title", titles[(titles.indexOf(cur) + 1) % titles.length]); this.openStats(); } };
    const backup = [
      { cx: W / 2 - 140, cy: y1 + 520, w: 250, h: 48, text: "匯出進度代碼", style: "ghost", px: 18, cmd: () => { sfx.play("click"); this.exportProgress(); } },
      { cx: W / 2 + 140, cy: y1 + 520, w: 250, h: 48, text: "匯入進度代碼", style: "ghost", px: 18, cmd: () => { sfx.play("click"); this.importProgress(); } }
    ];
    return [...this.statsTabBtns(), ...backs, ...themes, titleBtn, ...backup, this.closeStatsBtn(W / 2)];
  }

  async exportProgress() {
    const code = exportCode(), ok = await copyText(code);
    this.backupNote = ok ? "代碼已複製，貼到記事本保存" : "請在視窗裡全選複製";
    if (!ok) await askText({ title: "進度代碼（全選後複製）", initial: code, maxLength: code.length + 10 });
  }
  async importProgress() {
    const code = await askText({ title: "貼上進度代碼", maxLength: 20000 });
    if (code === null) return;
    this.backupNote = importCode(code) ? "匯入成功" : "代碼格式不對，沒有變動";
    this.applyEquipped();
    if (this.modal === "stats") this.openStats();
  }

  drawAchievements(x1, y1) {
    text2(ctx, W / 2, y1 + 96, `已解鎖 ${doneCount()} / ${ACHIEVEMENTS.length}`, 19, T.GOLD, null);
    ACHIEVEMENTS.slice(this.achPage * ACH_PER_PAGE, (this.achPage + 1) * ACH_PER_PAGE).forEach((a, i) => {
      const x = x1 + 22 + (i % 2) * 312, y = y1 + 116 + Math.floor(i / 2) * 62, done = !!PROGRESS.done[a.id], secret = a.hidden && !done;
      rrect(ctx, x, y, x + 304, y + 56, 10, done ? "#2f3f2c" : "#241c15", done ? T.GOLD : T.GOLD_DARK, done ? 2 : 1);
      text2(ctx, x + 14, y + 18, secret ? "？？？" : a.name, 18, done ? T.GOLD : T.MUTED, null, "left");
      text2(ctx, x + 14, y + 41, secret ? "隱藏成就" : a.desc, 13, done ? T.PAPER : T.MUTED, null, "left", UI_FONT, "normal");
      if (done) text2(ctx, x + 290, y + 18, "達成", 14, T.GOLD, null, "right", UI_FONT, "normal");
    });
  }

  drawCollection(x1, y1) {
    text2(ctx, W / 2, y1 + 94, "牌背", 19, T.PAPER, null);
    BACKS.forEach((b, i) => {
      const cx = W / 2 + (i - 2.5) * 100, open = rewardOpen(b), on = equipped().back === b.id;
      drawBack(ctx, cx - 35, y1 + 114, 70, 100, open ? 0 : 0.72, b.id);
      if (on) rrect(ctx, cx - 41, y1 + 108, cx + 41, y1 + 220, 10, null, T.GOLD, 4);
      text2(ctx, cx, y1 + 232, b.name, 15, open ? T.PAPER : T.MUTED, null);
      if (!open) text2(ctx, cx, y1 + 250, needText(b), 11, T.MUTED, null, "center", UI_FONT, "normal");
    });
    text2(ctx, W / 2, y1 + 272, "解鎖牌桌主題（基本款在設定裡）", 16, T.MUTED, null, "center", UI_FONT, "normal");
    text2(ctx, W / 2, y1 + 360, "稱號會顯示在多人大廳與結算畫面", 15, T.MUTED, null, "center", UI_FONT, "normal");
    text2(ctx, W / 2, y1 + 450, "稀有語錄（解鎖後出現在語錄選單）", 16, T.MUTED, null, "center", UI_FONT, "normal");
    BONUS_EMOTES.forEach((e, i) => text2(ctx, W / 2 + (i - 1) * 200, y1 + 476, rewardOpen(e) ? e.text : `？（${needText(e)}）`, rewardOpen(e) ? 19 : 14, rewardOpen(e) ? T.GOLD : T.MUTED, null, "center", rewardOpen(e) ? TITLE_FONT : UI_FONT));
    text2(ctx, W / 2, y1 + 562, this.backupNote || "進度只存在這台裝置；換手機前先匯出", 14, this.backupNote ? T.GOLD : T.MUTED, null, "center", UI_FONT, "normal");
  }
}
