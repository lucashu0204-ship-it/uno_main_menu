// 個人檔案頁：改名字、選內建頭像、看戰績與成就
import { redeemCode } from '../config/progress.js';
import { sfx } from '../audio/sfx.js';
import { ACHIEVEMENTS } from '../config/achievements.js';
import { TITLE_FONT, UI_FONT } from '../config/constants.js';
import { W } from '../config/layout.js';
import { AVATARS, PROFILE, setProfileAvatar, setProfileName } from '../config/profile.js';
import { doneCount, equipped } from '../config/progress.js';
import { STATS, statsRate, statsTotal } from '../config/stats.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { drawFrame } from '../render/frames.js';
import { drawFace } from '../render/avatar.js';
import { rrect, text2 } from '../render/primitives.js';
import { askText } from '../utils/dialog.js';

// 左欄個人資料、右欄 6×4 頭像
const faceSlot = (i) => [W / 2 + 165 + ((i % 6) - 2.5) * 102, 206 + Math.floor(i / 6) * 100];

export class ProfileMixin {
  // 某個座位要畫的頭像：多人看各自選的；單機只有你，電腦沒有頭像
  faceOf(slot) {
    const g = this.game;
    if (this.online) return (g && g.avatars && g.avatars[slot]) || "";
    return slot === 0 && (!g || g.difficulty !== "tutorial") ? PROFILE.avatar : "";
  }

  frameOf(slot) {
    const g = this.game;
    if (this.online) return (g && g.frames && g.frames[slot]) || "";
    return slot === 0 && (!g || g.difficulty !== "tutorial") ? equipped().frame : "";
  }

  async redeem() {
    const code = await askText({ title: "輸入兌換碼", placeholder: "兌換碼", initial: "", maxLength: 20, okText: "兌換" });
    if (code === null) return;
    const msg = redeemCode(code), ok = !!msg;
    this.redeemNote = { text: msg || "兌換碼不正確", ok, t0: performance.now() };
    if (ok) sfx.play("uno");
  }

  openProfile() {
    this.modal = "profile"; this.statsFrom = ""; this.lockInput(200);
    const again = () => { this.openProfile(); if (this.screen === "menu") this.menuDirty = true; };
    const openTab = (tab) => () => { sfx.play("click"); this.statsFrom = "profile"; this.statsTab = tab; this.statsArm = false; this.backupNote = ""; this.openStats(); };
    this.ovBtns = [
      ...AVATARS.map((a, i) => ({ cx: faceSlot(i)[0], cy: faceSlot(i)[1], w: 96, h: 96, style: "invisible", id: `face-${a.id}`, cmd: () => { sfx.play("click"); setProfileAvatar(a.id); again(); } })),
      { cx: W / 2 + 385, cy: 132, w: 170, h: 44, text: "不使用頭像", style: PROFILE.avatar ? "ghost" : "solid", color: "#2b6e58", px: 19, cmd: () => { sfx.play("click"); setProfileAvatar(""); again(); } },
      { cx: W / 2 - 335, cy: 368, w: 190, h: 52, text: "改名字", style: "ghost", px: 21, cmd: () => { sfx.play("click"); this.renameProfile(); } },
      { cx: W / 2 + 260, cy: 646, w: 240, h: 56, text: "兌換碼", style: "solid", color: "#8a5a14", px: 23, cmd: () => { sfx.play("click"); this.redeem(); } },
      { cx: W / 2, cy: 646, w: 240, h: 56, text: "數據圖表", style: "solid", color: "#2b6e58", px: 23, cmd: () => { sfx.play("click"); this.openCharts(); } },
      { cx: W / 2 - 260, cy: 646, w: 240, h: 56, text: "戰績", style: "solid", color: "#2b5b7e", px: 23, cmd: openTab("stats") },
      { cx: W / 2 - 415, cy: 50, w: 140, h: 50, text: "返回", style: "ghost", px: 20, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); if (this.screen === "menu") this.buildMenuButtons(); } }
    ];
  }

  async renameProfile() {
    const v = await askText({ title: "你的名字", placeholder: "最多 12 字", initial: PROFILE.name, maxLength: 12 });
    if (v === null) return;
    setProfileName(v);
    if (this.modal === "profile") this.openProfile();
  }

  // 從個人檔案打開的戰績頁，關閉後回到個人檔案
  closeStats() {
    this.statsArm = false;
    if (this.statsFrom === "profile") return this.openProfile();
    this.modal = null; this.lockInput(200);
    if (this.screen === "menu") this.buildMenuButtons();     // 主畫面直接開的：換了主題也要更新按鈕顏色
  }

  drawProfile() {
    text2(ctx, W / 2, 52, "個人檔案", 34, T.GOLD, null, "center", TITLE_FONT);
    const lx = W / 2 - 335, frame = equipped().frame;
    rrect(ctx, lx - 150, 94, lx + 150, 590, 18, T.WOOD, T.GOLD_DARK, 1.5);
    rrect(ctx, W / 2 - 155, 94, W / 2 + 485, 590, 18, T.WOOD, T.GOLD_DARK, 1.5);
    if (!drawFace(ctx, lx, 182, 66, PROFILE.avatar)) {
      ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = T.GOLD_DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, 182, 66, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      text2(ctx, lx, 182, "沒有頭像", 17, T.MUTED, null, "center", UI_FONT, "normal");
    }
    drawFrame(ctx, lx, 182, 66, frame);
    text2(ctx, lx, 280, PROFILE.name || "尚未取名", 30, PROFILE.name ? T.PAPER : T.MUTED, null);
    const title = this.myTitle();
    if (title) text2(ctx, lx, 314, title, 17, T.GOLD, null, "center", UI_FONT, "normal");
    const t = statsTotal("rounds");
    [`局數 ${t.g}　勝率 ${t.g ? statsRate(t) + "%" : "—"}`, `最高連勝 ${STATS.best}`, `成就 ${doneCount()} / ${ACHIEVEMENTS.length}`]
      .forEach((line, i) => text2(ctx, lx, 454 + i * 40, line, 18, T.PAPER, null, "center", UI_FONT, "normal"));

    const note = this.redeemNote;
    if (note && performance.now() - note.t0 < 3000) text2(ctx, W / 2, 692, note.text, 22, note.ok ? T.GOLD : "#f08a7e", T.INK);
    text2(ctx, W / 2 - 125, 132, "選擇頭像", 22, T.PAPER, null, "left");
    AVATARS.forEach((a, i) => {
      const [x, y] = faceSlot(i), on = PROFILE.avatar === a.id;
      drawFace(ctx, x, y, 34, a.id, on ? "#ffffff" : T.GOLD_DARK);
      if (on) { ctx.strokeStyle = T.GOLD; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.stroke(); }
      text2(ctx, x, y + 50, a.name, 15, on ? T.GOLD : T.MUTED, null, "center", UI_FONT, "normal");
    });
  }
}
