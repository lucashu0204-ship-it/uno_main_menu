// 單機的房規頁面，以及配樂選曲頁面
import { sfx } from '../audio/sfx.js';
import { GAME_TRACKS, MENU_TRACKS } from '../audio/score.js';
import { TITLE_FONT, UI_FONT } from '../config/constants.js';
import { W } from '../config/layout.js';
import { RULE_LIST, ruleOn, saveSoloRules } from '../config/rules.js';
import { T } from '../config/theme.js';
import { ctx } from '../core/canvas.js';
import { text2 } from '../render/primitives.js';

// 和預設不同的房規有幾項
export const ruleCount = (rules = {}) => RULE_LIST.filter((r) => ruleOn(rules, r.key) !== (r.key === "stack")).length;

const ruleSlot = (i) => [W / 2 + (i % 2 ? 275 : -275), 156 + Math.floor(i / 2) * 104];

export class RulesMixin {
  openSoloRules() {
    this.modal = "solorules"; this.lockInput(200);
    const rules = this.soloRules;
    this.ovBtns = [
      ...RULE_LIST.map((r, i) => ({ cx: ruleSlot(i)[0], cy: ruleSlot(i)[1], w: 480, h: 54, text: `${r.label}：${ruleOn(rules, r.key) ? "開" : "關"}`, style: ruleOn(rules, r.key) ? "solid" : "ghost", color: "#2b6e58", px: 21,
        cmd: () => { sfx.play("click"); this.soloRules = { ...rules, [r.key]: !ruleOn(rules, r.key) }; saveSoloRules(this.soloRules); this.openSoloRules(); } })),
      { cx: W / 2, cy: 620, w: 220, h: 56, text: "完成", style: "solid", color: T.SHU, px: 23, cmd: () => { sfx.play("click"); this.showDifficultySelect(); } }
    ];
  }

  drawSoloRules() {
    text2(ctx, W / 2, 70, "單機房規", 34, T.GOLD, null, "center", TITLE_FONT);
    RULE_LIST.forEach((r, i) => text2(ctx, ruleSlot(i)[0], ruleSlot(i)[1] + 46, r.desc, 16, T.MUTED, null, "center", UI_FONT, "normal"));
  }

  // 選曲：主選單和對局分開選。循環 / 隨機 / 單曲循環
  openTracks() {
    this.modal = "tracks"; this.lockInput(200);
    const row = (kind, names, cy) => ["loop", "random", ...names].map((id, i, all) => {
      const current = kind === "game" ? sfx.gameTrack : sfx.menuTrack, w = 132;
      return { cx: W / 2 + (i - (all.length - 1) / 2) * (w + 14), cy, w, h: 58, text: id === "loop" ? "循環" : id === "random" ? "隨機" : id, style: current === id ? "solid" : "ghost", color: "#2b6e58", px: 21,
        cmd: () => { sfx.play("click"); this.previewScene = kind; sfx.setTrack(kind, id); this.openTracks(); } };
    });
    this.ovBtns = [
      ...row("menu", MENU_TRACKS, 262), ...row("game", GAME_TRACKS, 438),
      { cx: W / 2, cy: 610, w: 220, h: 56, text: "完成", style: "solid", color: T.SHU, px: 23, cmd: () => { sfx.play("click"); this.previewScene = null; this.openSettings(); } }
    ];
  }

  drawTracks() {
    text2(ctx, W / 2, 96, "選曲", 34, T.GOLD, null, "center", TITLE_FONT);
    text2(ctx, W / 2, 196, "主選單音樂", 22, T.PAPER, null);
    text2(ctx, W / 2, 372, "對局中音樂", 22, T.PAPER, null);
    text2(ctx, W / 2, 524, "點選後會先播給你聽；曲子在目前的小節結束後切換", 16, T.MUTED, null, "center", UI_FONT, "normal");
  }
}
