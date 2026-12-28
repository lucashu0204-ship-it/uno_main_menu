// 畫面與彈窗：主選單、模式/難度選擇、設定、結算
import { btnGeom } from '../render/buttons.js';
import { TutorialGame } from '../game/TutorialGame.js';
import { A, setBigHand, setColorblind, setFlag } from '../config/access.js';
import { sfx } from '../audio/sfx.js';
import { COLOR_HEX, DRAGON_GOLD, H } from '../config/constants.js';
import { EDGE, W } from '../config/layout.js';
import { T } from '../config/theme.js';
import { UNOGame } from '../game/UNOGame.js';
import { MATCH_TARGETS } from '../game/scoring.js';
import { ruleCount } from './soloRules.js';
import { canFullscreen, toggleFullscreen } from '../utils/fullscreen.js';

export class ScreensMixin {
  buildMenuButtons() {
    const side = Math.round(112 * W / 1280);        // 讓開背景左右兩角的燈籠
    const rx = W - EDGE - 40 - 165;                 // 右欄中心
    const click = (fn) => () => { sfx.play("click"); fn(); };
    const item = (menu, cx, cy, w, h, text, cmd, color) => ({ menu, cx, cy, w, h, text, style: color ? "solid" : "ghost", color, px: 26, disabled: false, cmd });
    this.btns = [
      item("start", rx, 264, 330, 150, "開始遊戲", click(() => this.showModeSelect()), T.SHU),
      item("ach", rx - 85, 448, 160, 170, "成就", click(() => this.showPage("ach"))),
      item("col", rx + 85, 448, 160, 170, "收藏", click(() => this.showPage("col"))),
      item("set", rx, 598, 330, 90, "設定", click(() => this.openSettings())),
      { cx: side + 160, cy: 56, w: 320, h: 76, text: "", id: "profile", style: "ghost", px: 21, disabled: false, cmd: click(() => this.openProfile()) },
      { cx: W / 2, cy: 674, w: 270, h: 48, compact: true, text: "v4.7.0・版本公告", style: "ghost", px: 22, disabled: false, cmd: click(() => this.openChangelog()) },
      { cx: W - side - 80, cy: 52, w: 160, h: 64, compact: true, text: "全螢幕", icon: "full", style: "ghost", px: 22, disabled: !canFullscreen(), cmd: click(() => toggleFullscreen()) }
    ];
  }

  showMainMenu() {
    this.leaveOnline();
    this.clearGameTimers();
    this.screen = "menu"; this.modal = null; this.game = null; this.match = null;
    this.selectedIdx = null; this.busy = false;
    this.anims = []; this.popups = []; this.parts = []; this.ovBtns = [];
    this.buildMenuButtons();
    this.lockInput(240);
  }

  buildModeButtons() {
    this.btns = [
      { cx: W / 2 - 330, cy: 365, w: 300, h: 250, text: "單機遊戲", sub: "選擇三檔難度\n奶龍 / 普通 / 困難", style: "card", color: T.SHU, px: 34, disabled: false, cmd: () => { sfx.play("click"); this.showDifficultySelect(); } },
      { cx: W / 2, cy: 365, w: 300, h: 250, text: "多人連線", sub: "建立房間與好友對戰\n最多 4 人", style: "card", color: "#2b5b7e", px: 34, disabled: false, cmd: () => { sfx.play("click"); this.showOnlineMenu(); } },
      { cx: W / 2 + 330, cy: 365, w: 300, h: 250, text: "新手教學", sub: "規則說明＋教學局\n隨時可離開", style: "card", color: "#2b6e58", px: 34, disabled: false, cmd: () => { sfx.play("click"); this.showTutorialIntro(); } },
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

  // 難度選擇：三種難度 + 「進階選項」（單機的額外設定都放在這裡，目前有累計賽目標分數）
  showDifficultySelect() {
    this.modal = "difficulty";
    this.lockInput(200);
    this.buildDifficultyBtns();
  }

  difficultyGeom() {
    const mh = this.advOpen ? 650 : 470, y1 = H / 2 - mh / 2;
    return { mh, y1 };
  }

  toggleAdvanced() { sfx.play("click"); this.advOpen = !this.advOpen; this.buildDifficultyBtns(); }

  buildDifficultyBtns() {
    const { y1 } = this.difficultyGeom();
    const sel = this.matchTarget, open = !!this.advOpen;
    const nRules = ruleCount(this.soloRules);
    const bits = [sel ? `累計賽 ${sel} 分` : "", nRules ? `房規 ${nRules} 項` : ""].filter(Boolean).join("・");
    const summary = !open && bits ? `（${bits}）` : "";
    this.ovBtns = [
      { cx: W / 2 - 250, cy: y1 + 184, w: 220, h: 200, text: "奶龍模式", sub: "超簡單爽局\n全員奶龍化", style: "card", color: DRAGON_GOLD, px: 26, cmd: () => { sfx.play("click"); this.startNewGame("easy"); } },
      { cx: W / 2, cy: y1 + 184, w: 220, h: 200, text: "普通模式", sub: "經典四人對戰\n原汁原味", style: "card", color: T.SHU, px: 26, cmd: () => { sfx.play("click"); this.startNewGame("normal"); } },
      { cx: W / 2 + 250, cy: y1 + 184, w: 220, h: 200, text: "困難模式", sub: "高智商算牌＋狙擊\nAI 記牌・10 秒倒數", style: "card", color: "#2b5b7e", px: 26, cmd: () => { sfx.play("click"); this.startNewGame("hard"); } },
      { cx: W / 2, cy: y1 + 328, w: 340, h: 44, text: `進階選項${summary}　${open ? "▲" : "▼"}`, style: open ? "solid" : "ghost", color: "#2b6e58", px: 17, cmd: () => this.toggleAdvanced() },
      ...(open ? MATCH_TARGETS.map((t, i) => ({ cx: W / 2 - 255 + i * 170, cy: y1 + 430, w: 150, h: 50, text: t ? `${t} 分` : "單局", style: sel === t ? "solid" : "ghost", color: "#2b6e58", px: 20, cmd: () => this.setMatchTarget(t) })) : []),
      ...(open ? [{ cx: W / 2, cy: y1 + 508, w: 340, h: 46, text: nRules ? `房規設定（已改 ${nRules} 項）` : "房規設定", style: nRules ? "solid" : "ghost", color: "#2b5b7e", px: 19, cmd: () => { sfx.play("click"); this.openSoloRules(); } }] : []),
      { cx: W / 2, cy: y1 + (open ? 586 : 403), w: 180, h: 46, text: "返回", style: "ghost", px: 18, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); } }
    ];
  }

  startNewGame(difficulty = "normal", opts = {}) {
    this.clearGameTimers();
    if (!opts.keepMatch) this.beginMatch(difficulty);
    this.roundUnlocks = [];
    this.game = difficulty === "tutorial" ? new TutorialGame() : new UNOGame(4, difficulty, { rules: this.soloRules });
    this.game.start();
    this.tutPlays = 0;
    this.screen = "game"; this.modal = null; this.busy = true;
    this.selectedIdx = null; this.anims = []; this.popups = []; this.parts = []; this.ovBtns = [];
    this.emoteMenuOpen = false; this.emotes = [];
    this.setupGameButtons();
    this.lockInput(240);
    this.aiTimer = setTimeout(() => this.nextTurn(), 600);
  }

  setupGameButtons() {
    const tut = this.game && this.game.difficulty === "tutorial";
    // 右上角三顆：依實際寬度由右往左排，不會重疊
    const top = [
      { id: "menu",     text: tut ? "離開教學" : "主選單", icon: "home", cmd: () => { sfx.play("click"); this.onRequestMainMenu(); } },
      { id: "settings", text: "設定",   icon: "gear", cmd: () => { sfx.play("click"); this.openSettings(); } },
      { id: "full",     text: "全螢幕", icon: "full", disabled: !canFullscreen(), cmd: () => { sfx.play("click"); toggleFullscreen(); } },
    ].map((b) => ({ ...b, cy: 92, w: 120, h: 54, compact: true, style: "ghost", px: 20, disabled: !!b.disabled }));
    let right = W - 14 - EDGE;
    for (const b of top) { const w = btnGeom(b).w; b.cx = right - w / 2; right -= w + 10; }
    this.btns = [
      ...top,
      // 左下：整理 / 抽牌（左手拇指）
      { id: "sort",  cx: 109 + EDGE, cy: 546, w: 190, h: 64, text: "理牌", icon: "sort", style: "ghost", px: 24, disabled: false, cmd: () => this.onSortHand() },
      { id: "draw",  cx: 109 + EDGE, cy: 630, w: 190, h: 84, text: "抽牌", icon: "draw", style: "solid", color: "#2b5b7e", px: 30, disabled: false, cmd: () => this.onPlayerDraw() },
      // 右下：UNO!（右手拇指）與語錄
      { id: "uno",   cx: W - 120 - EDGE, cy: 622, w: 210, h: 90, text: "UNO!", style: "solid", color: T.SHU, px: 40, disabled: false, cmd: () => this.onCallUno() },
      { id: "emote", cx: W - 120 - EDGE, cy: 520, w: 190, h: 64, text: "語錄", icon: "chat", style: "ghost", px: 22, disabled: false, cmd: () => this.toggleEmoteMenu() },
    ];
  }

  onRequestMainMenu() {
    if (this.screen === "game" && this.game && (this.online || !this.game.gameOver)) this.openConfirmQuit();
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

  // leave：確定後要做的事；不給就是回主畫面
  openConfirmQuit(leave) {
    if (this.modal !== "confirmQuit") this.quitFrom = this.modal;
    this.modal = "confirmQuit"; this.lockInput(200);
    this.clearTurnTimer();
    const back = () => {
      const from = this.quitFrom;
      this.modal = null;
      if (from === "result") { this.modal = "result"; this.buildResultBtns(); }
      else if (from === "lobby") this.showLobby();
      else this.resumeTurnTimer();
      this.lockInput(200);
    };
    this.ovBtns = [
      { cx: W / 2 - 125, cy: H / 2 + 92, w: 210, h: 54, text: "取消", style: "ghost", px: 20, cmd: () => { sfx.play("click"); back(); } },
      { cx: W / 2 + 125, cy: H / 2 + 92, w: 210, h: 54, text: "確定返回", style: "solid", color: T.SHU, px: 20, cmd: () => { sfx.play("click"); if (leave) leave(); else if (this.game && this.game.difficulty === "tutorial") this.showModeSelect(); else this.showMainMenu(); } }
    ];
  }

  // 多人：任何回主畫面 / 離開房間都先問一次；單機直接執行
  askLeave(leave) { if (this.online) this.openConfirmQuit(leave); else leave(); }

  openSettings() {
    this.modal = "settings"; this.lockInput(200); this.clearTurnTimer();
    this.buildSettingsBtns();
  }

  // 設定分成「聲音」和「畫面」兩頁，每一列是「名稱 ＋ 控制項」
  buildSettingsBtns() {
    const cx = W / 2, y1 = H / 2 - 270, tab = this.settingsTab || "sound";
    const again = () => { sfx.play("click"); this.buildSettingsBtns(); };
    const on = (v) => ({ style: v ? "solid" : "ghost", color: v ? "#2b6e58" : T.WOOD });
    const tabs = [["sound", "聲音"], ["view", "畫面"]].map(([id, label], i) => ({ cx: cx + (i ? 110 : -110), cy: y1 + 108, w: 200, h: 48, text: label, style: tab === id ? "solid" : "ghost", color: T.SHU, px: 22, cmd: () => { this.settingsTab = id; again(); } }));
    const rows = tab === "sound" ? [
      { cx: cx - 80, cy: y1 + 204, w: 120, h: 56, text: sfx.bgmEnabled ? "開" : "關", ...on(sfx.bgmEnabled), px: 22, id: "bgm", cmd: () => { sfx.toggleBGM(); again(); } },
      { cx: cx + 50, cy: y1 + 204, w: 64, h: 56, text: "－", style: "ghost", px: 22, id: "bgm-", cmd: () => { sfx.bgmVolume = Math.max(0, sfx.bgmVolume - 2); again(); } },
      { cx: cx + 240, cy: y1 + 204, w: 64, h: 56, text: "＋", style: "ghost", px: 22, id: "bgm+", cmd: () => { sfx.bgmVolume = Math.min(20, sfx.bgmVolume + 2); if (!sfx.bgmEnabled && sfx.bgmVolume > 0) sfx.toggleBGM(); again(); } },
      { cx: cx + 146, cy: y1 + 296, w: 310, h: 56, text: "選曲", style: "ghost", px: 22, cmd: () => { sfx.play("click"); this.previewScene = null; this.openTracks(); } },
      { cx: cx + 50, cy: y1 + 388, w: 64, h: 56, text: "－", style: "ghost", px: 22, id: "sfx-", cmd: () => { sfx.volume = Math.max(0, sfx.volume - 2); again(); } },
      { cx: cx + 240, cy: y1 + 388, w: 64, h: 56, text: "＋", style: "ghost", px: 22, id: "sfx+", cmd: () => { sfx.volume = Math.min(20, sfx.volume + 2); again(); } }
    ] : [
      ...[["正常", false], ["大", true]].map(([label, big], i) => ({ cx: cx - 40 + i * 190, cy: y1 + 184, w: 170, h: 56, text: label, ...on(A.bigHand === big), px: 22, id: big ? "hand-big" : "hand-normal", cmd: () => { setBigHand(big); again(); } })),
      { cx: cx - 40, cy: y1 + 256, w: 170, h: 56, text: A.colorblind ? "開" : "關", ...on(A.colorblind), px: 22, id: "colorblind", cmd: () => { setColorblind(!A.colorblind); again(); } },
      ...[["bannerSolo", "單人", -40, 328], ["bannerMulti", "多人", 150, 328], ["fx", "", -40, 400]].map(([key, name, dx, dy]) => ({ cx: cx + dx, cy: y1 + dy, w: 170, h: 56, text: `${name}${name ? "：" : ""}${A[key] ? "開" : "關"}`, ...on(A[key]), px: 22, id: key, cmd: () => { setFlag(key, !A[key]); again(); } }))
    ];
    this.ovBtns = [...tabs, ...rows,
      { cx, cy: y1 + 480, w: 220, h: 58, text: "確定", style: "solid", color: T.SHU, px: 24, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); this.resumeTurnTimer(); } }];
  }

  askColor(idx) {
    this.clearTurnTimer();
    this.pendingWildIdx = idx; this.modal = "color"; this.lockInput(200);
    const xs = [W / 2 - 210, W / 2 - 70, W / 2 + 70, W / 2 + 210];
    const cols = ["red", "yellow", "green", "blue"];
    this.ovBtns = cols.map((c, i) => ({
      cx: xs[i], cy: H / 2 - 12, w: 102, h: 102, text: "", shape: "circle", color: COLOR_HEX[c], mark: c,
      cmd: () => { this.modal = null; this.humanPlay(this.pendingWildIdx, c); }
    }));
    this.ovBtns.push({ cx: W / 2, cy: H / 2 + 118, w: 140, h: 42, text: "取消", style: "ghost", px: 17, cmd: () => { sfx.play("click"); this.modal = null; this.lockInput(200); this.resumeTurnTimer(); } });
  }

  buildResultBtns() {
    const sv = this.seriesResultView();
    if (sv) {                                           // 多人連續對戰：場間只能離開（會自動開下一場），整場結束才能回房間
      this.ovBtns = sv.over ? [
        { cx: W / 2 - 135, cy: 664, w: 230, h: 60, text: "回到房間", style: "solid", color: T.SHU, px: 22, cmd: () => { sfx.play("click"); this.onlineBackToLobby(); } },
        { cx: W / 2 + 135, cy: 664, w: 230, h: 60, text: "回主畫面", style: "ghost", px: 22, cmd: () => { sfx.play("click"); this.askLeave(() => this.showMainMenu()); } }
      ] : [
        ...(this.game.isHost ? [{ cx: W / 2 - 145, cy: 664, w: 260, h: 60, text: "馬上開始下一場", style: "solid", color: "#2b6e58", px: 21, cmd: () => { sfx.play("click"); if (this.net) this.net.send({ t: "next" }); } }] : []),
        { cx: this.game.isHost ? W / 2 + 145 : W / 2, cy: 664, w: 240, h: 60, text: "離開房間", style: "ghost", px: 22, cmd: () => { sfx.play("click"); this.askLeave(() => this.showMainMenu()); } }
      ];
      return;
    }
    if (this.boardOpen) { this.ovBtns = [this.closeBoardBtn()]; return; }
    if (this.online && this.game && !(this.game.series && !this.game.series.over)) {
      this.ovBtns = [
        { cx: W / 2 + 400, cy: 664, w: 190, h: 60, text: "排行榜", style: "ghost", px: 22, cmd: () => this.openBoard() },
        { cx: W / 2 - 135, cy: 664, w: 230, h: 60, text: "回到房間", style: "solid", color: T.SHU, px: 22, cmd: () => { sfx.play("click"); this.onlineBackToLobby(); } },
        { cx: W / 2 + 135, cy: 664, w: 230, h: 60, text: "回主畫面", style: "ghost", px: 22, cmd: () => { sfx.play("click"); this.askLeave(() => this.showMainMenu()); } }
      ];
      return;
    }
    const diff = this.game ? this.game.difficulty : "normal";
    const tut = diff === "tutorial";
    const mv = this.matchResultView();
    if (mv) {
      this.ovBtns = [
        { cx: W / 2 - 135, cy: 664, w: 230, h: 60, text: mv.over ? "再來一場" : "下一局", style: "solid", color: T.SHU, px: 24, cmd: () => { sfx.play("click"); if (mv.over) this.startNewGame(diff); else this.startNextRound(); } },
        { cx: W / 2 + 135, cy: 664, w: 230, h: 60, text: "回主選單", style: "ghost", px: 22, cmd: () => { sfx.play("click"); this.askLeave(() => this.showMainMenu()); } }
      ];
      return;
    }
    this.ovBtns = [
      { cx: W / 2 - 135, cy: 664, w: 230, h: 60, text: tut ? "再練一局" : "再來一局", style: "solid", color: T.SHU, px: 24, cmd: () => { sfx.play("click"); this.startNewGame(diff); } },
      { cx: W / 2 + 135, cy: 664, w: 230, h: 60, text: tut ? "完成教學" : "回主選單", style: "ghost", px: 22, cmd: () => { sfx.play("click"); if (tut) this.showModeSelect(); else this.showMainMenu(); } }
    ];
  }

  showResult() {
    this.clearTurnTimer();
    this.finishRound();
    if (this.online) this.recordOnlineResult();
    this.trackRound();
    const mv = this.matchResultView(), sv = this.seriesResultView();
    const won = mv ? (mv.over ? mv.champion === 0 : this.game.winner === 0) : sv ? (sv.over ? sv.champion === 0 : this.game.winner === 0) : (this.game.winner === 0 || this.game.difficulty === "tutorial");
    sfx.play(won ? "win" : "error");
    this.modal = "result";
    this.vicT0 = performance.now();
    this.startFinale();
    this.parts = [];
    if (won) for (let i = 0; i < 80; i++) this.spawnConfetti(true);
    else if (this.online) for (let i = 0; i < 25; i++) this.spawnConfetti(true);   // 多人：為贏家慶祝
    this.buildResultBtns();
    this.lockInput(240);
  }
}
