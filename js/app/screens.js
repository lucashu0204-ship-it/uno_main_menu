// 畫面與彈窗：主選單、模式/難度選擇、設定、結算
import { sfx } from '../audio/sfx.js';
import { COLOR_HEX, DRAGON_GOLD, H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T, THEMES, setTheme } from '../config/theme.js';
import { UNOGame } from '../game/UNOGame.js';
import { canFullscreen, toggleFullscreen } from '../utils/fullscreen.js';

export class ScreensMixin {
  buildMenuButtons() {
    const lx = W * 0.30;
    this.btns = [
      { cx: lx, cy: 452, w: 340, h: 66, text: "開始遊戲", style: "solid", color: T.SHU, px: 26, disabled: false, cmd: () => { sfx.play("click"); this.showModeSelect(); } },
      { cx: lx, cy: 534, w: 340, h: 56, text: "設定與主題", style: "ghost", px: 21, disabled: false, cmd: () => { sfx.play("click"); this.openSettings(); } },
      { cx: W - 82, cy: 42, w: 120, h: 44, hitW: 130, hitH: 58, text: "全螢幕", style: "ghost", px: 17, disabled: !canFullscreen(), cmd: () => { sfx.play("click"); toggleFullscreen(); } }
    ];
  }

  showMainMenu() {
    this.leaveOnline();
    this.clearGameTimers();
    this.screen = "menu"; this.modal = null; this.game = null;
    this.selectedIdx = null; this.busy = false;
    this.anims = []; this.popups = []; this.parts = []; this.ovBtns = [];
    this.buildMenuButtons();
    this.lockInput(240);
  }

  buildModeButtons() {
    this.btns = [
      { cx: W / 2 - 215, cy: 365, w: 380, h: 250, text: "單機遊戲", sub: "選擇三檔難度（奶龍 / 普通 / 困難）", style: "card", color: T.SHU, px: 34, disabled: false, cmd: () => { sfx.play("click"); this.showDifficultySelect(); } },
      { cx: W / 2 + 215, cy: 365, w: 380, h: 250, text: "多人連線", sub: "建立房間與好友對戰（最多 4 人）", style: "card", color: "#2b5b7e", px: 34, disabled: false, cmd: () => { sfx.play("click"); this.showOnlineMenu(); } },
      { cx: W / 2, cy: 580, w: 240, h: 56, text: "返回主選單", style: "ghost", px: 20, disabled: false, cmd: () => { sfx.play("click"); this.showMainMenu(); } }
    ];
  }

  showModeSelect() {
    this.leaveOnline();
    this.clearGameTimers();
    this.screen = "mode"; this.modal = null; this.busy = false; this.game = null;
    this.selectedIdx = null; this.ovBtns = []; this.anims = []; this.popups = []; this.parts = [];
    this.buildModeButtons();
    this.lockInput(280);
  }

  showDifficultySelect() {
    this.modal = "difficulty";
    this.lockInput(200);
    const cardY = H / 2 - 40;
    this.ovBtns = [
      { cx: W / 2 - 250, cy: cardY, w: 220, h: 240, text: "奶龍模式", sub: "超簡單爽局\n全員奶龍化", style: "card", color: DRAGON_GOLD, px: 26, cmd: () => { sfx.play("click"); this.startNewGame("easy"); } },
      { cx: W / 2, cy: cardY, w: 220, h: 240, text: "普通模式", sub: "經典四人對戰\n原汁原味", style: "card", color: T.SHU, px: 26, cmd: () => { sfx.play("click"); this.startNewGame("normal"); } },
      { cx: W / 2 + 250, cy: cardY, w: 220, h: 240, text: "困難模式", sub: "高智商算牌＋狙擊\nAI 記牌・10 秒倒數", style: "card", color: "#2b5b7e", px: 26, cmd: () => { sfx.play("click"); this.startNewGame("hard"); } },
      { cx: W / 2, cy: H / 2 + 150, w: 180, h: 46, text: "返回", style: "ghost", px: 18, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); } }
    ];
  }

  startNewGame(difficulty = "normal") {
    this.clearGameTimers();
    this.game = new UNOGame(4, difficulty);
    this.game.start();
    this.screen = "game"; this.modal = null; this.busy = true;
    this.selectedIdx = null; this.anims = []; this.popups = []; this.parts = []; this.ovBtns = [];
    this.emoteMenuOpen = false; this.emotes = [];
    this.setupGameButtons();
    this.lockInput(240);
    this.aiTimer = setTimeout(() => this.nextTurn(), 600);
  }

  setupGameButtons() {
    this.btns = [
      { id: "full",     cx: W - 268, cy: 31,  w: 96,  h: 42, hitW: 104, hitH: 58, text: "全螢幕", style: "ghost", px: 16, disabled: !canFullscreen(), cmd: () => { sfx.play("click"); toggleFullscreen(); } },
      { id: "settings", cx: W - 162, cy: 31,  w: 96,  h: 42, hitW: 104, hitH: 58, text: "設定",   style: "ghost", px: 16, disabled: false, cmd: () => { sfx.play("click"); this.openSettings(); } },
      { id: "menu",     cx: W - 58,  cy: 31,  w: 96,  h: 42, hitW: 104, hitH: 58, text: "主選單", style: "ghost", px: 16, disabled: false, cmd: () => { sfx.play("click"); this.onRequestMainMenu(); } },
      { id: "sort",     cx: 112,     cy: 576, w: 166, h: 46, hitW: 176, hitH: 52, text: "理牌",   style: "ghost", px: 18, disabled: false, cmd: () => this.onSortHand() },
      { id: "draw",     cx: 112,     cy: 644, w: 166, h: 66, hitW: 176, hitH: 74, text: "抽牌",   style: "solid", color: "#2b5b7e", px: 23, disabled: false, cmd: () => this.onPlayerDraw() },
      { id: "uno",      cx: W - 112, cy: 632, w: 168, h: 76, hitW: 180, hitH: 86, text: "UNO!",   style: "solid", color: T.SHU, px: 28, disabled: false, cmd: () => this.onCallUno() },
      { id: "emote",    cx: 112,     cy: 454, w: 132, h: 42, hitW: 144, hitH: 50, text: "💬 語錄", style: "ghost", px: 16, disabled: false, cmd: () => this.toggleEmoteMenu() }
    ];
  }

  onRequestMainMenu() {
    if (this.screen === "game" && this.game && !this.game.gameOver) this.openConfirmQuit();
    else this.showMainMenu();
  }

  openChangelog() {
    this.modal = "changelog";
    this.ovBtns = [
      { cx: W / 2, cy: H / 2 + 172, w: 220, h: 54, text: "進入茶室", style: "solid", color: T.SHU, px: 22, cmd: () => {
        sfx.play("click"); this.modal = null; this.busy = false; this.lockInput(240);
        if (this.screen === "menu") this.buildMenuButtons();
        else if (this.screen === "mode") this.buildModeButtons();
        this.resumeTurnTimer();
      } }
    ];
  }

  openNotice() {
    sfx.play("error");
    this.modal = "notice"; this.lockInput(200);
    this.clearTurnTimer();
    this.ovBtns = [
      { cx: W / 2, cy: H / 2 + 90, w: 170, h: 50, text: "知道了", style: "solid", color: T.SHU, px: 20, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); this.resumeTurnTimer(); } }
    ];
  }

  openConfirmQuit() {
    this.modal = "confirmQuit"; this.lockInput(200);
    this.clearTurnTimer();
    this.ovBtns = [
      { cx: W / 2 - 125, cy: H / 2 + 92, w: 210, h: 54, text: "繼續對戰", style: "ghost", px: 20, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); this.resumeTurnTimer(); } },
      { cx: W / 2 + 125, cy: H / 2 + 92, w: 210, h: 54, text: "確定返回", style: "solid", color: T.SHU, px: 20, cmd: () => { sfx.play("click"); this.showMainMenu(); } }
    ];
  }

  openSettings() {
    this.modal = "settings"; this.lockInput(200); this.clearTurnTimer();
    this.buildSettingsBtns();
  }

  buildSettingsBtns() {
    const cx = W / 2, y1 = H / 2 - 260;
    const txs = [cx - 165, cx, cx + 165];
    this.ovBtns = Object.keys(THEMES).map((tname, idx) => ({
      cx: txs[idx], cy: y1 + 368, w: 150, h: 46, text: tname,
      style: tname === this.themeName ? "solid" : "ghost",
      color: tname === this.themeName ? T.SHU : T.WOOD, px: 16,
      cmd: () => {
        sfx.play("click"); this.themeName = tname; setTheme(tname);
        if (this.screen === "menu") this.buildMenuButtons();
        else if (this.screen === "mode") this.buildModeButtons();
        else if (this.screen === "game") this.setupGameButtons();
        this.openSettings();
      }
    }));
    this.ovBtns.push(
      { cx: cx - 160, cy: y1 + 132, w: 120, h: 44, text: sfx.bgmEnabled ? "BGM：開" : "BGM：關", style: sfx.bgmEnabled ? "solid" : "ghost", color: sfx.bgmEnabled ? "#2b6e58" : T.WOOD, px: 16, cmd: () => { sfx.toggleBGM(); sfx.play("click"); this.buildSettingsBtns(); } },
      { cx: cx + 15,  cy: y1 + 132, w: 52,  h: 44, text: "－", style: "ghost", px: 22, cmd: () => { sfx.bgmVolume = Math.max(0, sfx.bgmVolume - 2); sfx.play("click"); this.buildSettingsBtns(); } },
      { cx: cx + 185, cy: y1 + 132, w: 52,  h: 44, text: "＋", style: "ghost", px: 22, cmd: () => { sfx.bgmVolume = Math.min(20, sfx.bgmVolume + 2); if (!sfx.bgmEnabled && sfx.bgmVolume > 0) sfx.toggleBGM(); sfx.play("click"); this.buildSettingsBtns(); } },
      { cx: cx - 95,  cy: y1 + 242, w: 54,  h: 44, text: "－", style: "ghost", px: 22, cmd: () => { sfx.volume = Math.max(0, sfx.volume - 2); sfx.play("click"); this.buildSettingsBtns(); } },
      { cx: cx + 95,  cy: y1 + 242, w: 54,  h: 44, text: "＋", style: "ghost", px: 22, cmd: () => { sfx.volume = Math.min(20, sfx.volume + 2); sfx.play("click"); this.buildSettingsBtns(); } },
      { cx: cx, cy: y1 + 465, w: 180, h: 52, text: "確定", style: "solid", color: T.SHU, px: 20, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); this.resumeTurnTimer(); } }
    );
  }

  askColor(idx) {
    this.clearTurnTimer();
    this.pendingWildIdx = idx; this.modal = "color"; this.lockInput(200);
    const xs = [W / 2 - 210, W / 2 - 70, W / 2 + 70, W / 2 + 210];
    const cols = ["red", "yellow", "green", "blue"];
    this.ovBtns = cols.map((c, i) => ({
      cx: xs[i], cy: H / 2 - 12, w: 102, h: 102, text: "", shape: "circle", color: COLOR_HEX[c],
      cmd: () => { this.modal = null; this.humanPlay(this.pendingWildIdx, c); }
    }));
    this.ovBtns.push({ cx: W / 2, cy: H / 2 + 118, w: 140, h: 42, text: "取消", style: "ghost", px: 17, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); this.resumeTurnTimer(); } });
  }

  buildResultBtns() {
    if (this.online) {
      this.ovBtns = [
        { cx: W / 2 - 135, cy: H / 2 + 178, w: 230, h: 60, text: "回到房間", style: "solid", color: T.SHU, px: 22, cmd: () => { sfx.play("click"); this.onlineBackToLobby(); } },
        { cx: W / 2 + 135, cy: H / 2 + 178, w: 230, h: 60, text: "回主畫面", style: "ghost", px: 22, cmd: () => { sfx.play("click"); this.showMainMenu(); } }
      ];
      return;
    }
    const diff = this.game ? this.game.difficulty : "normal";
    this.ovBtns = [
      { cx: W / 2 - 135, cy: H / 2 + 152, w: 230, h: 60, text: "再來一局", style: "solid", color: T.SHU, px: 24, cmd: () => { sfx.play("click"); this.startNewGame(diff); } },
      { cx: W / 2 + 135, cy: H / 2 + 152, w: 230, h: 60, text: "回主選單", style: "ghost", px: 22, cmd: () => { sfx.play("click"); this.showMainMenu(); } }
    ];
  }

  showResult() {
    this.clearTurnTimer();
    const won = this.game.winner === 0;
    sfx.play(won ? "win" : "error");
    this.modal = "result";
    this.vicT0 = performance.now();
    this.parts = [];
    if (won) for (let i = 0; i < 80; i++) this.spawnConfetti(true);
    else if (this.online) for (let i = 0; i < 25; i++) this.spawnConfetti(true);   // 多人：為贏家慶祝
    this.buildResultBtns();
    this.lockInput(240);
  }
}
