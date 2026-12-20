// AI 出牌策略（奶龍 / 普通 / 困難），皆為 (game, playerIdx) 純函式
import { TOTAL_PER_COLOR } from '../config/constants.js';
import { Card } from './Card.js';
import { HARD } from '../config/hard.js';

export function aiPlayNormal(game, playerIdx) {
  if (game.gameOver || game.isHuman(playerIdx)) return;
  const hand = game.hands[playerIdx];
  if (game.mustDraw && game.pendingDraw > 0) {
    for (let i = 0; i < hand.length; i++) {
      if (game.canPlay(hand[i])) { game.playCard(playerIdx, i, hand[i].isWild() ? aiChooseColor(hand) : null); return; }
    }
    const n = game.pendingDraw;
    game.drawFromPile(playerIdx, n);
    game.message = `${game.nameOf(playerIdx)} 抽了 ${n} 張`;
    game.pendingDraw = 0; game.mustDraw = false;
    game.currentPlayer = game.nextIndex();
    return;
  }
  const playable = hand.map((c, i) => ({ i, c })).filter(x => game.canPlay(x.c));
  if (playable.length > 0) {
    playable.sort((a, b) => (a.c.isAction() ? 0 : 1) - (b.c.isAction() ? 0 : 1));
    const { i, c } = playable[0];
    game.playCard(playerIdx, i, c.isWild() ? aiChooseColor(hand) : null);
  } else {
    game.noteCantPlay(playerIdx);
    game.drawFromPile(playerIdx, 1);
    game.message = `${game.nameOf(playerIdx)} 抽了 1 張`;
    game.currentPlayer = game.nextIndex();
  }
}

export function aiPlayEasy(game, playerIdx) {
  if (game.gameOver || game.isHuman(playerIdx)) return;
  const hand = game.hands[playerIdx];
  if (game.mustDraw && game.pendingDraw > 0) {
    for (let i = 0; i < hand.length; i++) {
      if (game.canPlay(hand[i])) { game.playCard(playerIdx, i, hand[i].isWild() ? aiChooseColorEasy(hand) : null); return; }
    }
    const n = game.pendingDraw;
    game.drawFromPile(playerIdx, n);
    game.message = `${game.nameOf(playerIdx)} 抽了 ${n} 張`;
    game.pendingDraw = 0; game.mustDraw = false;
    game.currentPlayer = game.nextIndex();
    return;
  }
  const playable = hand.map((c, i) => ({ i, c })).filter(x => game.canPlay(x.c));
  if (playable.length > 0) {
    const pick = playable[Math.floor(Math.random() * playable.length)];
    game.playCard(playerIdx, pick.i, pick.c.isWild() ? aiChooseColorEasy(hand) : null);
  } else {
    game.noteCantPlay(playerIdx);
    game.drawFromPile(playerIdx, 1);
    game.message = `${game.nameOf(playerIdx)} 抽了 1 張`;
    game.currentPlayer = game.nextIndex();
  }
}

// ============================================================================
// 困難模式 v4.2：只用「桌面上看得到的資訊」（自己的手牌、棄牌堆、每個人的張數、誰沒牌可出、誰指定過什麼色），不偷看真人手牌。
//   1. 記牌：算出每種牌還有幾張沒現身，推算每位對手有某個顏色 / 某種功能牌的機率
//   2. 看人下菜：對手剩越少張越危險；跳過 / +2 / +4 / 迴轉都打在最危險的人身上
//   3. 鎖色：優先打出「下一家最可能沒有」的顏色，逼他抽牌；對手剛因為沒牌可出而抽牌的顏色會被特別記住
//   4. 收尾：保留變色牌當王牌，最後幾張牌排出「打完這張、下一張還能接」的順序
// ============================================================================
const HARD_COLORS = ["red", "yellow", "green", "blue"];
export const HARD_TUNE = HARD;   // 調校參數集中在 config/hard.js
const HARD_VALUE_TOTAL = { "0": 4, "1": 8, "2": 8, "3": 8, "4": 8, "5": 8, "6": 8, "7": 8, "8": 8, "9": 8, Skip: 8, Reverse: 8, "+2": 8, Wild: 4, "Wild+4": 4 };

function hardContext(game, me) {
  const hand = game.hands[me];
  const color = {}; HARD_COLORS.forEach((c) => (color[c] = TOTAL_PER_COLOR));
  const val = { ...HARD_VALUE_TOTAL };
  const seen = (c) => { if (color[c.color] !== undefined) color[c.color]--; if (val[c.value] !== undefined) val[c.value]--; };
  hand.forEach(seen); game.discardPile.forEach(seen);
  const others = [];
  let unseen = game.drawPile.length;
  for (let s = 0; s < game.numPlayers; s++) if (s !== me) { others.push(s); unseen += game.hands[s].length; }
  const cnt = { red: 0, yellow: 0, green: 0, blue: 0 };
  hand.forEach((c) => { if (cnt[c.color] !== undefined) cnt[c.color]++; });
  return { game, me, hand, color, val, others, U: Math.max(unseen, 1), cnt, N: game.numPlayers, pending: game.mustDraw ? game.pendingDraw : 0 };
}

const hardStep = (X, s, dir) => (s + dir + X.N) % X.N;
// 至少有 k 張中的一張在 n 張手牌裡的機率（近似）
const hardAtLeastOne = (X, k, n) => (k <= 0 || n <= 0 ? 0 : 1 - Math.pow(Math.max(0, 1 - k / X.U), n));

function hardPHasColor(X, o, c) {
  const t = X.game.track, n = X.game.hands[o].length;
  let p = hardAtLeastOne(X, X.color[c], n);
  if (t) {
    p *= 1 - (t.lack[o][c] || 0);
    if (t.called[o] === c) p = Math.max(p, 0.85);
  }
  return p;
}
const hardPHasValue = (X, o, v) => hardAtLeastOne(X, X.val[v], X.game.hands[o].length);

function hardThreat(X, o) {
  const h = X.game.hands[o].length;
  const t = h <= 1 ? 6 : h === 2 ? 3.5 : h === 3 ? 1.8 : h === 4 ? 0.9 : 0.4;
  return t * (X.game.isHuman(o) ? HARD_TUNE.human : HARD_TUNE.mate);     // 電腦們聯手針對真人
}

// 這張牌打出去之後：誰是下一個行動的人、誰要吃 +2/+4
function hardAfter(X, card) {
  const d = X.game.direction, me = X.me, n1 = hardStep(X, me, d);
  if (card.value === "Skip") return { next: hardStep(X, n1, d), skipped: n1 };
  if (card.value === "Reverse") return X.N === 2 ? { next: me, skipped: n1 } : { next: hardStep(X, me, -d), n1, prev: hardStep(X, me, -d) };
  if (card.value === "+2" || card.value === "Wild+4") return { next: n1, victim: n1 };
  return { next: n1 };
}

function hardScore(X, card, color) {
  const { game, me, hand } = X;
  const rest = hand.filter((c) => c !== card), left = rest.length;
  if (left === 0) return 1e6;
  const colorAfter = card.isWild() ? color : card.color;
  const aft = hardAfter(X, card);
  let s = Math.random() * 3;

  // 1. 接得下去嗎（打完這張，手上還有幾張能接）
  const follow = rest.filter((c) => c.isWild() || c.color === colorAfter || c.value === card.value).length;
  s += Math.min(follow, 4) * 9;
  if (follow === 0) s -= left <= 3 ? 70 : 28;
  if (left === 1) s += follow > 0 ? 140 : -30;          // 剩最後一張且接得下去 = 下一輪就贏
  else if (left === 2 && follow > 0) s += 25;
  s += rest.filter((c) => c.color === colorAfter).length * 4;
  if (!card.isWild()) { const same = X.cnt[card.color]; s += same <= 1 ? 14 : same === 2 ? 6 : 0; }   // 順手清掉落單顏色

  // 2. 變色牌當王牌留著，手牌剩得少時才放心打
  if (card.isWild()) {
    const hold = left >= 5 ? 70 : left >= 3 ? 45 : left === 2 ? 15 : 0;
    s -= hold + (card.value === "Wild+4" ? 15 : 0);
  }

  // 3. 針對危險的人
  if (card.value === "Skip") s += 22 + 40 * hardThreat(X, aft.skipped);
  else if (card.value === "Reverse") {
    if (X.N === 2) s += 20 + 35 * hardThreat(X, aft.skipped);
    else s += 8 + 28 * (hardThreat(X, hardStep(X, me, game.direction)) - hardThreat(X, aft.prev));
  } else if (card.value === "+2" || card.value === "Wild+4") {
    const v = aft.victim, plus4 = card.value === "Wild+4";
    const stack = hardAtLeastOne(X, plus4 ? X.val["Wild+4"] : X.val["+2"] + X.val["Wild+4"], game.hands[v].length);
    s += (plus4 ? 46 : 34) + (plus4 ? 44 : 36) * hardThreat(X, v) - (plus4 ? 18 : 22) * stack;
    if (X.pending > 0) s += 10 * X.pending;             // 把越疊越大的罰抽丟給下一家
  }

  // 4. 鎖色：讓接下來幾位的人最難出牌（越近、越危險的人權重越高）
  const dir = card.value === "Reverse" && X.N > 2 ? -game.direction : game.direction;
  let cur = aft.victim !== undefined ? hardStep(X, aft.victim, dir) : aft.next;
  const prox = [1, 0.55, 0.3];
  for (let k = 0; k < prox.length && cur !== me; k++, cur = hardStep(X, cur, dir)) {
    if (cur === aft.skipped) continue;
    const pc = hardPHasColor(X, cur, colorAfter);
    const pv = card.isWild() ? 0 : hardPHasValue(X, cur, card.value);
    const pw = hardAtLeastOne(X, X.val.Wild + X.val["Wild+4"], game.hands[cur].length);
    const playable = 1 - (1 - pc) * (1 - pv) * (1 - pw);
    s += (1 - playable) * prox[k] * HARD_TUNE.lock * (10 + 16 * hardThreat(X, cur));
  }
  return s;
}

// 從候選牌中挑最高分（變色牌連同顏色一起評估）
function hardPick(X, options) {
  let best = null;
  for (const { i, c } of options) {
    const colors = c.isWild() ? HARD_COLORS : [null];
    for (const col of colors) {
      const sc = hardScore(X, c, col);
      if (!best || sc > best.sc) best = { i, c, color: col, sc };
    }
  }
  return best;
}

export function aiPlayHard(game, playerIdx) {
  if (game.gameOver || game.isHuman(playerIdx)) return;
  const hand = game.hands[playerIdx];
  const X = hardContext(game, playerIdx);

  if (game.mustDraw && game.pendingDraw > 0) {                 // 被罰抽：能疊就疊，挑最划算的那張
    const stack = hand.map((c, i) => ({ i, c })).filter((x) => game.canPlay(x.c));
    const pick = stack.length ? hardPick(X, stack) : null;
    if (pick) { game.playCard(playerIdx, pick.i, pick.color); return; }
    const n = game.pendingDraw;
    game.drawFromPile(playerIdx, n);
    game.message = `${game.nameOf(playerIdx)} 抽了 ${n} 張`;
    game.pendingDraw = 0; game.mustDraw = false;
    game.currentPlayer = game.nextIndex();
    return;
  }

  const playable = hand.map((c, i) => ({ i, c })).filter((x) => game.canPlay(x.c));
  if (playable.length === 0) {
    game.noteCantPlay(playerIdx);
    game.drawFromPile(playerIdx, 1, HARD.aiDrawBoost);
    const idx = hand.length - 1, drawn = hand[idx];
    if (drawn && game.canPlay(drawn)) {
      const pick = hardPick(hardContext(game, playerIdx), [{ i: idx, c: drawn }]);
      game.playCard(playerIdx, idx, pick.color);
    } else {
      game.message = `${game.nameOf(playerIdx)} 抽了 1 張`;
      game.currentPlayer = game.nextIndex();
    }
    return;
  }
  const pick = hardPick(X, playable);
  game.playCard(playerIdx, pick.i, pick.color);
}

export function aiChooseColor(hand) {
  const cnt = { red: 0, yellow: 0, green: 0, blue: 0 };
  hand.forEach(c => { if (cnt[c.color] !== undefined) cnt[c.color]++; });
  return Object.keys(cnt).reduce((a, b) => (cnt[a] >= cnt[b] ? a : b));
}

export function aiChooseColorEasy(hand) {
  return ["red", "yellow", "green", "blue"][Math.floor(Math.random() * 4)];
}

// 困難模式選色（相容舊介面）：以「打出一張變色牌」來評分，回傳最佳顏色
export function aiChooseColorHard(game, hand) {
  const me = game.hands.indexOf(hand);
  const X = hardContext(game, me < 0 ? game.currentPlayer : me);
  const wild = new Card("black", "Wild");
  X.hand = [...hand, wild];
  const pick = hardPick(X, [{ i: X.hand.length - 1, c: wild }]);
  return pick.color;
}
