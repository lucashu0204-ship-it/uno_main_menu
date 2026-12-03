// AI 出牌策略（奶龍 / 普通 / 困難），皆為 (game, playerIdx) 純函式
import { TOTAL_PER_COLOR } from '../config/constants.js';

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
    game.drawFromPile(playerIdx, 1);
    game.message = `${game.nameOf(playerIdx)} 抽了 1 張`;
    game.currentPlayer = game.nextIndex();
  }
}

export function aiPlayHard(game, playerIdx) {
  if (game.gameOver || game.isHuman(playerIdx)) return;
  const hand = game.hands[playerIdx];

  if (game.mustDraw && game.pendingDraw > 0) {
    for (let i = 0; i < hand.length; i++) {
      if (game.canPlay(hand[i])) { game.playCard(playerIdx, i, hand[i].isWild() ? aiChooseColorHard(game, hand) : null); return; }
    }
    const n = game.pendingDraw;
    game.drawFromPile(playerIdx, n);
    game.message = `${game.nameOf(playerIdx)} 抽了 ${n} 張`;
    game.pendingDraw = 0; game.mustDraw = false;
    game.currentPlayer = game.nextIndex();
    return;
  }

  const playable = hand.map((c, i) => ({ i, c })).filter(x => game.canPlay(x.c));
  if (playable.length === 0) {
    game.drawFromPile(playerIdx, 1);
    const drawn = hand[hand.length - 1];
    if (drawn && game.canPlay(drawn)) {
      game.playCard(playerIdx, hand.length - 1, drawn.isWild() ? aiChooseColorHard(game, hand) : null);
    } else {
      game.message = `${game.nameOf(playerIdx)} 抽了 1 張`;
      game.currentPlayer = game.nextIndex();
    }
    return;
  }

  const playerCount = Math.min(99, ...[...game.humans].map(i => game.hands[i].length));
  const cc = { red: 0, yellow: 0, green: 0, blue: 0 };
  hand.forEach(c => { if (cc[c.color] !== undefined) cc[c.color]++; });

  const scoreHard = (c) => {
    let s = 0;
    const cnt = cc[c.color] || 0;
    s += cnt * 10;
    if (c.isWild()) {
      if (playerCount <= 2 && c.value === "Wild+4") s += 150;
      else s -= 100;
    } else if (playerCount <= 2) {
      if (c.value === "+2") s += 220;
      else if (c.value === "Skip" || c.value === "Reverse") s += 200;
    } else {
      if (c.isAction()) s -= 20;
      else s += 10;
    }
    return s;
  };

  playable.sort((a, b) => scoreHard(b.c) - scoreHard(a.c));
  const { i, c } = playable[0];
  game.playCard(playerIdx, i, c.isWild() ? aiChooseColorHard(game, hand) : null);
}

export function aiChooseColor(hand) {
  const cnt = { red: 0, yellow: 0, green: 0, blue: 0 };
  hand.forEach(c => { if (cnt[c.color] !== undefined) cnt[c.color]++; });
  return Object.keys(cnt).reduce((a, b) => (cnt[a] >= cnt[b] ? a : b));
}

export function aiChooseColorEasy(hand) {
  return ["red", "yellow", "green", "blue"][Math.floor(Math.random() * 4)];
}

// 困難模式記牌選色：手牌多 + 牌堆剩餘多；玩家手牌少時改選「已出多」的色（推斷玩家該色少）
export function aiChooseColorHard(game, hand) {
  const cnt = { red: 0, yellow: 0, green: 0, blue: 0 };
  hand.forEach(c => { if (cnt[c.color] !== undefined) cnt[c.color]++; });
  const colors = ["red", "yellow", "green", "blue"];
  const playerCount = Math.min(99, ...[...game.humans].map(i => game.hands[i].length));
  let best = colors[0], bestScore = -1e9;
  for (const c of colors) {
    const played = game.colorPlayed[c] || 0;
    const remaining = Math.max(0, TOTAL_PER_COLOR - played);
    let score;
    if (playerCount <= 2 && played > 0) {
      score = played * 1.5 + cnt[c] * 1.0;
    } else {
      score = cnt[c] * 2 + remaining * 0.5;
    }
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return best;
}
