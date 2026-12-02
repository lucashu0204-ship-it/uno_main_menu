// 牌與牌組
import { ZH_COLOR } from '../config/constants.js';

export class Card {
  constructor(color, value) { this.color = color; this.value = value; }
  isWild() { return this.value === "Wild" || this.value === "Wild+4"; }
  isAction() { return ["Skip", "Reverse", "+2", "Wild", "Wild+4"].includes(this.value); }
  name() {
    if (this.color === "black") return this.value === "Wild" ? "變色牌" : "變色 +4";
    const v = { Skip: "跳過", Reverse: "迴轉" }[this.value] || this.value;
    return `${ZH_COLOR[this.color]}${v}`;
  }
}

export function createDeck() {
  const deck = [];
  for (const color of ["red", "yellow", "green", "blue"]) {
    deck.push(new Card(color, "0"));
    for (let n = 1; n <= 9; n++) { deck.push(new Card(color, String(n))); deck.push(new Card(color, String(n))); }
    for (const act of ["Skip", "Reverse", "+2"]) { deck.push(new Card(color, act)); deck.push(new Card(color, act)); }
  }
  for (let i = 0; i < 4; i++) { deck.push(new Card("black", "Wild")); deck.push(new Card("black", "Wild+4")); }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
