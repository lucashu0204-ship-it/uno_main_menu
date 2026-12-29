// UNOApp 主體：狀態、計時器；其餘功能由 Mixin 組合進來
import { applyMixins } from '../utils/mixin.js';

import { ScreensMixin } from './screens.js';
import { PagesMixin } from './pages.js';
import { ResultMixin } from './result.js';
import { TurnCueMixin } from './turnCue.js';
import { SocialMixin } from './social.js';
import { FinaleMixin } from './finale.js';
import { ChartsMixin } from './charts.js';
import { IntroMixin } from './intro.js';
import { GameplayMixin } from './gameplay.js';
import { EffectsMixin } from './effects.js';
import { InputMixin } from './input.js';
import { EmotesMixin } from './emotes.js';
import { RenderMixin } from './render.js';
import { OnlineMixin } from './online.js';
import { TutorialMixin } from './tutorial.js';
import { MatchMixin } from './match.js';
import { loadSoloRules } from '../config/rules.js';
import { RulesMixin } from './soloRules.js';
import { CollectionMixin } from './collection.js';
import { ProfileMixin } from './profile.js';
export class UNOApp {
  constructor() {
    this.themeName = "朱漆茶室";
    this.screen = "menu";
    this.game = null;
    this.online = false; this.net = null; this.lobby = null; this.roomCode = ''; this.mySeat = 0;
    this.connecting = false; this.netNotice = ''; this.resultShown = false; this.autoSort = false;
    this.btns = [];
    this.ovBtns = [];
    this.modal = null;
    this.busy = false;
    this.selectedIdx = null;
    this.selectedTime = 0;
    this.inputLockUntil = 0;
    this.handLayout = null;
    this.handPos = {};
    this.holdTop = false;
    this.ovColor = null;
    this.ovHide = null;
    this.flashIdx = null;
    this.flashTimer = 0;
    this.anims = [];
    this.popups = [];
    this.parts = [];
    this.vicT0 = 0;
    this.unoTimer = null;
    this.aiTimer = null;
    this.turnTimer = null;
    this.turnDeadline = 0;
    this.pendingWildIdx = null;
    this.emotes = [];
    this.emoteMenuOpen = false;
    this.emoteCdUntil = 0;
    this.initMatch();
    this.initCollection();
    this.initNet(); this.initSocial();
    this.soloRules = loadSoloRules();
    this.showMainMenu();
    this.openChangelog();
    requestAnimationFrame(() => this.loop());
  }

  lockInput(ms = 240) { if (this._relayout) return; this.inputLockUntil = performance.now() + ms; }   // 重排版面（縮放、回到 App）時不鎖輸入

  recalcLayout() {
    this._relayout = true;
    try { this.relayout(); } finally { this._relayout = false; }
  }

  relayout() {
    if (this.screen === "menu") this.buildMenuButtons();
    else if (this.screen === "mode") this.buildModeButtons();
    else if (this.screen === "game") this.setupGameButtons();
    else if (this.screen === "tutorial") this.buildTutorialButtons();
    else if (this.screen === "ach" || this.screen === "col") this.buildPageButtons();
    else if (this.screen === "chart") this.buildChartButtons();
    if (this.modal === "changelog") this.openChangelog();
    else if (this.modal === "notice") this.openNotice();
    else if (this.modal === "confirmQuit") this.openConfirmQuit();
    else if (this.modal === "settings") this.buildSettingsBtns();
    else if (this.modal === "color") this.askColor(this.pendingWildIdx);
    else if (this.modal === "result") this.buildResultBtns();
    else if (this.modal === "difficulty") this.showDifficultySelect();
    else if (this.modal === "stats") this.openStats();
    else if (this.modal === "swap") { this.modal = null; this.ovBtns = []; }
    else if (this.modal === "solorules") this.openSoloRules();
    else if (this.modal === "tracks") this.openTracks();
    else if (this.modal === "profile") this.openProfile();
    else if (this.modal === "online") this.showOnlineMenu();
    else if (this.modal === "lobby") this.showLobby();
    else if (this.modal === "netinfo") this.showNetInfo(this.netNotice);
  }

  clearGameTimers() {
    if (this.unoTimer) { clearTimeout(this.unoTimer); this.unoTimer = null; }
    if (this.aiTimer) { clearTimeout(this.aiTimer); this.aiTimer = null; }
    if (this.jumpTimer) { clearTimeout(this.jumpTimer); this.jumpTimer = null; }
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    this.turnDeadline = 0;
  }

  clearTurnTimer() {
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    this.turnDeadline = 0;
  }

  startTurnTimer() {
    this.clearTurnTimer();
    const g = this.game;
    if (!g || g.gameOver || g.difficulty !== "hard") return;
    if (g.currentPlayer !== 0) return;
    if (this.screen !== "game") return;
    if (this.modal) return;
    this.turnDeadline = performance.now() + 10000;
    this.turnTimer = setTimeout(() => {
      this.turnTimer = null;
      this.turnDeadline = 0;
      if (!this.game || this.game.gameOver || this.screen !== "game") return;
      if (this.game.currentPlayer !== 0 || this.modal) return;
      this.game.message = "10 秒未出牌，自動抽 1 張";
      this.onPlayerDraw();
    }, 10000);
  }

  resumeTurnTimer() {
    if (this.screen !== "game") return;
    if (!this.game || this.game.gameOver) return;
    if (this.game.currentPlayer !== 0) return;
    if (this.game.difficulty !== "hard") return;
    if (this.modal) return;
    this.startTurnTimer();
  }

  canAct() {
    return this.game && this.screen === "game" && this.game.currentPlayer === 0 &&
      !this.game.gameOver && !this.busy && !this.modal && !this.reconnect;
  }
}

applyMixins(UNOApp, PagesMixin, ResultMixin, TurnCueMixin, SocialMixin, FinaleMixin, ChartsMixin, IntroMixin, ScreensMixin, GameplayMixin, EffectsMixin, InputMixin, EmotesMixin, RenderMixin, OnlineMixin, TutorialMixin, MatchMixin, RulesMixin, CollectionMixin, ProfileMixin);
