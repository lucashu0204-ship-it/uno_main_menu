// 遊戲規則與狀態（不含 UI）
import { ZH_COLOR } from '../config/constants.js';
import { Card, createDeck } from './Card.js';
import { aiPlayEasy, aiPlayHard, aiPlayNormal } from './ai.js';
import { HARD } from '../config/hard.js';

// UNO 兩秒規則：剛剩 1 張牌時，出牌者有 2 秒可以先喊（這段時間不能被抓）；2 秒後才可能被抓
export const UNO_GRACE_MS = 2000;

// 房規（多人模式房主可開關；單機用預設值）
export const DEFAULT_RULES = { skipStack: false, playDrawn: false, stack: true, drawUntil: false, sevenSwap: false, zeroRotate: false, jumpIn: false, fast: false };

const TRACK_COLORS = ["red", "yellow", "green", "blue"];
// 公開資訊記錄（困難 AI 用）：lack = 推測「這個人沒有這個顏色」的把握（0~1）；called = 他上次用變色牌指定的顏色
function newTrack(n) {
  return {
    lack: Array.from({ length: n }, () => ({ red: 0, yellow: 0, green: 0, blue: 0 })),
    called: Array.from({ length: n }, () => null)
  };
}

export class UNOGame {
  constructor(numPlayers = 4, difficulty = "normal", { humans = [0], names = null, rules = null } = {}) {
    this.rules = { ...DEFAULT_RULES, ...(rules || {}) };
    this.pendingSkip = 0;                                  // 連 ban：目前累計幾個「跳過」
    this.banned = Array.from({ length: numPlayers }, () => 0);   // 各座位還要停幾回合
    this.drawnCard = null;                                 // 剛抽到、可以直接出的那張
    this.numPlayers = numPlayers;
    this.humans = new Set(humans);   // 真人座位；其餘座位由 AI 操作
    this.names = names;              // 多人模式：各座位顯示名稱（單機為 null，沿用「你 / 對手 N」）
    this.difficulty = difficulty;
    this.hands = Array.from({ length: numPlayers }, () => []);
    this.drawPile = [];
    this.discardPile = [];
    this.currentColor = null;
    this.direction = 1;
    this.currentPlayer = 0;
    this.gameOver = false;
    this.winner = null;
    this.pendingDraw = 0;
    this.mustDraw = false;
    this.message = "";
    this.lastAction = null;
    this.unoPending = null;
    this.colorPlayed = { red: 0, yellow: 0, green: 0, blue: 0, black: 0 };
    this.track = newTrack(numPlayers);
  }

  start() {
    this.drawPile = createDeck();
    this.discardPile = [];
    this.hands = Array.from({ length: this.numPlayers }, () => []);
    this.colorPlayed = { red: 0, yellow: 0, green: 0, blue: 0, black: 0 };
    this.direction = 1;
    this.currentPlayer = 0;
    this.gameOver = false;
    this.winner = null;
    this.pendingDraw = 0;
    this.mustDraw = false;
    this.lastAction = null;
    this.unoPending = null;
    this.track = newTrack(this.numPlayers);
    this.pendingSkip = 0; this.drawnCard = null; this.banned = Array.from({ length: this.numPlayers }, () => 0);

    if (this.difficulty === "easy") this.message = "奶龍模式啟動！送你兩張王牌，爽局開始！";
    else if (this.difficulty === "hard") this.message = "困難模式啟動！電腦會記牌、猜你缺什麼顏色，小心被狙擊";
    else this.message = "遊戲開始！點擊手牌預覽，再點一次即可出牌";

    for (let i = 0; i < 7; i++) for (let p = 0; p < this.numPlayers; p++) this.hands[p].push(this.drawPile.pop());

    if (this.difficulty === "easy") {
      const hand = this.hands[0];
      const i1 = Math.floor(Math.random() * hand.length);
      let i2 = Math.floor(Math.random() * (hand.length - 1));
      if (i2 >= i1) i2++;
      hand[i1] = new Card("black", Math.random() < 0.5 ? "Wild" : "Wild+4");
      hand[i2] = new Card("black", Math.random() < 0.5 ? "Wild" : "Wild+4");
    }

    if (this.difficulty === "hard") {                    // 困難：每位電腦開局多拿變色牌（和奶龍模式對稱）
      for (let p = 0; p < this.numPlayers; p++) {
        if (this.isHuman(p)) continue;
        const used = new Set();
        for (let k = 0; k < HARD.aiStartWilds; k++) {
          let i; do { i = Math.floor(Math.random() * this.hands[p].length); } while (used.has(i) && used.size < this.hands[p].length);
          used.add(i);
          this.hands[p][i] = new Card("black", Math.random() < 0.5 ? "Wild" : "Wild+4");
        }
      }
    }

    while (true) {
      const card = this.drawPile.pop();
      if (!card.isWild()) {
        this.discardPile.push(card);
        this.currentColor = card.color;
        this.colorPlayed[card.color] = (this.colorPlayed[card.color] || 0) + 1;
        break;
      }
      this.drawPile.unshift(card);
    }

    const top = this.topCard();
    if (top.value === "Skip") {
      this.currentPlayer = this.nextIndex(0);
      this.message = "開局 Skip！你被跳過了";
    } else if (top.value === "Reverse") {
      this.direction *= -1;
      this.message = "開局 Reverse！方向反轉";
    } else if (top.value === "+2") {
      this.pendingDraw = 2; this.mustDraw = true;
      this.message = "開局 +2！你需抽 2 張（或疊加 +2）";
    }
  }

  isHuman(seat) { return this.humans.has(seat); }

  // 剩 1 張牌的人「受保護」到這個時間點（毫秒時間戳）
  unoUntil() { return (this.unoSince || 0) + (this.unoGraceMs ?? UNO_GRACE_MS); }

  nameOf(seat) {
    if (this.names) return this.names[seat];
    if (seat === 0) return "你";
    return this.difficulty === "easy" ? `奶龍 ${seat}` : `對手 ${seat}`;
  }

  nextIndex(from = this.currentPlayer) { return (from + this.direction + this.numPlayers) % this.numPlayers; }

  topCard() { return this.discardPile[this.discardPile.length - 1]; }

  canPlay(card) {
    if (this.pendingSkip > 0) return card.value === "Skip";                  // 被 ban 中：只能用「跳過」接
    const d = this.drawnCard;
    if (d && (card.color !== d.color || card.value !== d.value)) return false;   // 抽到後直接出：只能出那一張
    if (this.mustDraw && this.pendingDraw > 0) {
      if (!this.rules.stack) return false;
      if (card.value === "+2" && this.topCard().value === "+2") return true;
      if (card.value === "Wild+4" && ["+2", "Wild+4"].includes(this.topCard().value)) return true;
      return false;
    }
    const top = this.topCard();
    return card.isWild() || card.color === this.currentColor || card.value === top.value;
  }

  playCard(playerIdx, cardIdx, chosenColor = null, target = null) {
    if (this.gameOver || playerIdx !== this.currentPlayer) return false;
    const hand = this.hands[playerIdx];
    if (cardIdx < 0 || cardIdx >= hand.length) return false;
    const card = hand[cardIdx];
    if (!this.canPlay(card)) { this.message = "這張牌不能出！"; return false; }
    if (this.unoPending === playerIdx) this.unoPending = null;
    this.drawnCard = null;

    hand.splice(cardIdx, 1);
    this.discardPile.push(card);
    this.colorPlayed[card.color] = (this.colorPlayed[card.color] || 0) + 1;

    const who = this.nameOf(playerIdx);
    let msg = `${who} 出了 ${card.name()}`;

    if (card.isWild()) {
      this.currentColor = chosenColor || ["red", "yellow", "green", "blue"][Math.floor(Math.random() * 4)];
      msg += `，指定${ZH_COLOR[this.currentColor]}色`;
    } else this.currentColor = card.color;
    this.noteDiscard(playerIdx, card);

    if (card.value === "Skip") {
      if (this.rules.skipStack) { this.pendingSkip += 1; msg += `，連 ban ${this.pendingSkip}`; }   // 下一家可以再出「跳過」往下傳
      else { this.currentPlayer = this.nextIndex(); msg += "，跳過下一家"; }
    }
    else if (card.value === "Reverse") {
      this.direction *= -1; msg += "，方向反轉";
      if (this.numPlayers === 2) { this.currentPlayer = this.nextIndex(); msg += "（兩人時視同跳過）"; }
    }
    else if (card.value === "+2") { this.pendingDraw += 2; this.mustDraw = true; msg += `，累積抽牌 ${this.pendingDraw}`; }
    else if (card.value === "Wild+4") { this.pendingDraw += 4; this.mustDraw = true; msg += `，累積抽牌 ${this.pendingDraw}`; }

    this.message = msg;
    this.lastAction = { kind: "play", player: playerIdx, card };

    if (hand.length === 0) {
      if (this.pendingDraw > 0 && this.mustDraw) {
        const victim = this.nextIndex(playerIdx);
        this.drawFromPile(victim, this.pendingDraw);
        msg += `，下家抽 ${this.pendingDraw} 張`;
      }
      this.pendingDraw = 0; this.mustDraw = false; this.gameOver = true; this.winner = playerIdx; this.unoPending = null;
      this.message = msg + (!this.names && playerIdx === 0 ? "，你贏了！" : `，${who} 贏了！`);
      return true;
    }

    if (this.rules.sevenSwap && card.value === "7") { msg += this.swapHands(playerIdx, target); this.message = msg; }
    else if (this.rules.zeroRotate && card.value === "0") { msg += this.rotateHands(); this.message = msg; }

    if (this.hands[playerIdx].length === 1 && !this.isHuman(playerIdx)) {
      const forgetChance = this.difficulty === "easy" ? 0.8 : (this.difficulty === "hard" ? 0 : 0.3);
      if (Math.random() >= forgetChance) {
        this.message = msg + "，UNO!";
      } else {
        this.unoPending = playerIdx; this.unoSince = Date.now();
        this.message = msg + `（${who} 忘記喊 UNO！2 秒後可按 UNO! 抓）`;
      }
    }

    this.currentPlayer = this.nextIndex();

    if (this.difficulty === "easy" && playerIdx !== 0 &&
        (card.value === "+2" || card.value === "Wild+4") &&
        this.pendingDraw > 0 && this.currentPlayer === 0) {
      const count = this.pendingDraw;
      this.drawFromPile(playerIdx, count);
      this.pendingDraw = 0;
      this.mustDraw = false;
      this.currentPlayer = 0;
      this.message = `奶龍無敵！反彈 ${count} 張給奶龍 ${playerIdx}`;
      this.lastAction = { kind: "play", player: playerIdx, card, dragonBlock: { victim: playerIdx, count } };
    }
    this.settleBans();
    return true;
  }

  // 7 換牌：和指定的人交換手牌（沒指定或指定無效時，換給牌最少的人）
  swapHands(seat, target) {
    let t = target;
    if (!Number.isInteger(t) || t === seat || t < 0 || t >= this.numPlayers) {
      t = null;
      for (let i = 0; i < this.numPlayers; i++) if (i !== seat && (t === null || this.hands[i].length < this.hands[t].length)) t = i;
    }
    [this.hands[seat], this.hands[t]] = [this.hands[t], this.hands[seat]];
    for (const arr of [this.track.lack, this.track.called]) [arr[seat], arr[t]] = [arr[t], arr[seat]];
    this.unoPending = null;
    this.lastAction.swap = [seat, t];
    return `，和 ${this.nameOf(t)} 交換手牌`;
  }

  // 0 輪轉：每個人把手牌傳給出牌方向的下一家
  rotateHands() {
    const n = this.numPlayers, d = this.direction;
    const move = (arr) => { const out = arr.slice(); arr.forEach((v, i) => { out[(i + d + n) % n] = v; }); return out; };
    this.hands = move(this.hands);
    this.track.lack = move(this.track.lack); this.track.called = move(this.track.called);
    this.unoPending = null;
    this.lastAction.rotate = d;
    return "，所有人手牌往下傳";
  }

  // 搶出：不是你的回合，但手上有和棄牌堆頂「同色同數字（功能）」的牌
  canJumpIn(seat, card) {
    if (!this.rules.jumpIn || this.gameOver || seat === this.currentPlayer || !card || card.isWild()) return false;
    const top = this.topCard();
    if (!top || card.color !== top.color || card.value !== top.value) return false;
    if (this.banned[seat] > 0) return false;
    if (this.mustDraw && this.pendingDraw > 0 && !this.rules.stack) return false;
    return this.pendingSkip === 0 || card.value === "Skip";
  }

  jumpIn(seat, cardIdx, target = null) {
    const card = this.hands[seat] && this.hands[seat][cardIdx];
    if (!this.canJumpIn(seat, card)) return false;
    this.drawnCard = null;
    this.currentPlayer = seat;                               // 之後的順序從搶出的人接下去
    if (!this.playCard(seat, cardIdx, null, target)) return false;
    this.message = `搶出！${this.message}`;
    if (this.lastAction) this.lastAction.jump = true;
    return true;
  }

  drawFromPile(playerIdx, count = 1, boost = false) {
    const pen = this.mustDraw && this.pendingDraw > 0 && count === this.pendingDraw;   // 吃下 +2 / +4 的罰抽（演出用）
    let drawn = 0;
    for (let i = 0; i < count; i++) {
      if (this.drawPile.length === 0) this.reshuffle();
      if (this.drawPile.length > 0) {
        let card = null;
        const pBoost = boost === true ? 0.75 : (boost || 0);     // true = 0.75；正數 = 偏向抽到能出的牌的機率；負數 = 偏向抽到不能出的牌
        if (pBoost > 0 && Math.random() < pBoost) {
          const idx = this.drawPile.findIndex(c => this.canPlay(c));
          if (idx >= 0) card = this.drawPile.splice(idx, 1)[0];
        } else if (pBoost < 0 && Math.random() < -pBoost) {
          const idx = this.drawPile.findIndex(c => !this.canPlay(c));
          if (idx >= 0) card = this.drawPile.splice(idx, 1)[0];
        }
        if (!card) card = this.drawPile.pop();
        this.hands[playerIdx].push(card);
        drawn++;
      }
    }
    if (this.unoPending === playerIdx) this.unoPending = null;     // 又抽牌了，不再是剩 1 張
    if (drawn > 0 && this.track) {                                  // 抽到的牌可能剛好是那個顏色：推測的把握打折
      const k = Math.pow(0.78, drawn), lack = this.track.lack[playerIdx];
      for (const c of TRACK_COLORS) lack[c] *= k;
    }
    this.lastAction = { kind: "draw", player: playerIdx, count: drawn, pen };
    return drawn;
  }

  // 出了一張牌：他一定有這個顏色；變色牌指定的顏色他多半也有
  noteDiscard(seat, card) {
    const t = this.track;
    if (!t) return;
    if (card.isWild()) { t.called[seat] = this.currentColor; t.lack[seat][this.currentColor] = 0; }
    else if (t.lack[seat][card.color] !== undefined) t.lack[seat][card.color] = 0;
  }

  // 沒牌可出而被迫抽牌：代表他（很可能）沒有目前的顏色
  noteCantPlay(seat) {
    const t = this.track, hand = this.hands[seat];
    if (!t || !hand || hand.some((c) => this.canPlay(c))) return;
    if (t.lack[seat][this.currentColor] !== undefined) t.lack[seat][this.currentColor] = 1;
    if (t.called[seat] === this.currentColor) t.called[seat] = null;
  }

  reshuffle() {
    if (this.discardPile.length <= 1) return;
    const top = this.discardPile.pop();
    this.drawPile = [...this.discardPile];
    for (let i = this.drawPile.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.drawPile[i], this.drawPile[j]] = [this.drawPile[j], this.drawPile[i]];
    }
    this.discardPile = [top];
  }

  // 還在停回合的人自動略過
  settleBans() {
    for (let k = 0; k < 40 && this.banned[this.currentPlayer] > 0; k++) {
      this.banned[this.currentPlayer]--;
      this.message += `（${this.nameOf(this.currentPlayer)} 停一回合）`;
      this.currentPlayer = this.nextIndex();
    }
  }

  // 連 ban 接不住：停 n 回合（這一回合算第一回合）
  acceptSkip(seat) {
    const n = this.pendingSkip;
    this.pendingSkip = 0;
    this.banned[seat] = n - 1;
    this.message = `${this.nameOf(seat)}被 ban，停 ${n} 回合`;
    this.lastAction = { kind: "ban", player: seat, count: n };
    this.currentPlayer = this.nextIndex();
    this.settleBans();
  }

  // 沒牌可出時的抽牌（一般抽 1 張；「抽到能出為止」會一直抽），回傳最後抽到的那張
  turnDraw(seat, boost = false) {
    this.noteCantPlay(seat);
    const hand = this.hands[seat];
    let card = null, n = 0;
    do {
      const before = hand.length;
      this.drawFromPile(seat, 1, boost);
      if (hand.length === before) break;                    // 牌堆和棄牌堆都抽光了
      card = hand[hand.length - 1]; n++;
    } while (this.rules.drawUntil && !this.canPlay(card) && n < 40);
    this.lastAction = { kind: "draw", player: seat, count: n, pen: false };
    return card;
  }

  // 電腦的抽牌回合：抽完要等下一輪才能出（開了「抽到可直接出」房規才會馬上出）
  aiDrawTurn(seat, boost, pickColor) {
    const card = this.turnDraw(seat, boost), n = this.lastAction.count;
    if (this.rules.playDrawn && card && this.canPlay(card)) {
      this.playCard(seat, this.hands[seat].indexOf(card), card.isWild() ? pickColor(card) : null);
      return;
    }
    this.message = `${this.nameOf(seat)} 抽了 ${n} 張`;
    this.currentPlayer = this.nextIndex();
    this.settleBans();
  }

  playerDraw(seat = 0) {
    if (this.gameOver || this.currentPlayer !== seat) return;
    const who = this.nameOf(seat);
    if (this.pendingSkip > 0) { this.acceptSkip(seat); return; }
    if (this.drawnCard) {                                   // 抽到能出但選擇不出
      this.drawnCard = null;
      this.message = `${who}沒有出，換下一位`;
      this.lastAction = { kind: "pass", player: seat };
      this.currentPlayer = this.nextIndex();
      this.settleBans();
      return;
    }
    if (this.mustDraw && this.pendingDraw > 0) {
      const n = this.pendingDraw;
      this.drawFromPile(seat, n, false);
      this.message = `${who}抽了 ${n} 張牌`;
      this.pendingDraw = 0; this.mustDraw = false;
    } else {
      const jinx = this.difficulty === "hard" && this.isHuman(seat) ? -HARD.humanJinx : 0;
      const card = this.turnDraw(seat, this.difficulty === "easy" || jinx);
      this.message = `${who}抽了 ${this.lastAction.count} 張牌`;
      if (this.rules.playDrawn && card && this.canPlay(card)) { this.drawnCard = card; this.message += "，可以直接出"; return; }
    }
    this.currentPlayer = this.nextIndex();
    this.settleBans();
  }

  sortHand(playerIdx = 0) {
    const cOrd = { red: 0, yellow: 1, green: 2, blue: 3, black: 4 };
    const vOrd = { "0":0,"1":1,"2":2,"3":3,"4":4,"5":5,"6":6,"7":7,"8":8,"9":9, Skip:10, Reverse:11, "+2":12, Wild:13, "Wild+4":14 };
    this.hands[playerIdx].sort((a, b) => (cOrd[a.color] - cOrd[b.color]) || (vOrd[a.value] - vOrd[b.value]));
  }

  aiPlay(playerIdx) {
    if (this.pendingSkip > 0 && !this.isHuman(playerIdx)) {          // 連 ban：有「跳過」就接，沒有就認了
      const i = this.hands[playerIdx].findIndex((c) => c.value === "Skip");
      if (i >= 0) this.playCard(playerIdx, i); else this.acceptSkip(playerIdx);
      return;
    }
    if (this.difficulty === "easy") aiPlayEasy(this, playerIdx);
    else if (this.difficulty === "hard") aiPlayHard(this, playerIdx);
    else aiPlayNormal(this, playerIdx);
  }
}
