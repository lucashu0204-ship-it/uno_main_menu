// 成就與收藏：事件追蹤、解鎖橫幅、戰績頁的「成就」「收藏」分頁
import { addHistory } from '../config/history.js';
import { sfx } from '../audio/sfx.js';
import { ACHIEVEMENTS, BACKS, BONUS_THEMES, HIDDEN_EMOTES, TITLES } from '../config/achievements.js';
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

export class CollectionMixin {
  initCollection() {
    checkStats(); takeFresh();                                   // 舊戰績可推算的成就直接補發（不跳橫幅）
    this.banners = []; this.roundUnlocks = []; this.backupNote = "";
    this.applyEquipped();
  }

  applyEquipped() {
    const e = equipped();
    BACK_STYLE.skin = e.skin;
    BACK_STYLE.id = e.skin ? `skin:${e.skin}` : e.back;
    this.themeName = e.theme || savedBaseTheme();
    setTheme(this.themeName);
  }

  myEmotes() { return [...EMOTES, ...(PROGRESS.hidden ? HIDDEN_EMOTES : [])]; }
  myTitle() { return equipped().title; }

  // 把剛解鎖的排進橫幅
  announce() {
    for (const id of takeFresh()) { this.banners.push({ name: achName(id), t0: null }); this.roundUnlocks.push(achName(id)); sfx.play("uno"); }
  }

  // 這一局的紀錄掛在 game 物件上（每一局都是新的）
  achFlags() {
    const g = this.game;
    return g.ach || (g.ach = { drew: 0, hit4: 0, used7: false, taunted: false, maxHand: 0, played: 0, colors: [0, 0, 0, 0, 0], t0: performance.now(), t1: 0 });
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
      t.played++;
      const ci = ["red", "yellow", "green", "blue"].indexOf(act.card.color);
      t.colors[act.card.isWild() || ci < 0 ? 4 : ci]++;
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
    t.t1 = performance.now();
    const std = RULE_LIST.every((r) => r.key === "fast" || ruleOn(rules, r.key) === (r.key === "stack"));
    const top = g.topCard();
    const points = !won ? 0 : online ? (g.round ? g.round.points : 0) : scoreRound(g).points;
    addHistory({ w: won, d: online ? "online" : g.difficulty, dr: t.drew, c: t.colors, t: Date.now() });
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
    if (this.screen === "col") this.buildPageButtons();
  }

}
