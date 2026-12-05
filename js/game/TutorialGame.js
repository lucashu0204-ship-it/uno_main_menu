// 新手教學局：固定手牌，涵蓋同色 / 同數字 / 跳過 / +2 / 反轉 / 萬能牌，電腦只有 4 張牌所以很快結束
import { UNOGame } from './UNOGame.js';
import { Card } from './Card.js';

export class TutorialGame extends UNOGame {
  constructor() { super(4, 'tutorial'); }

  start() {
    super.start();
    this.drawPile.push(...this.hands[0]);                     // 把原本的隨機手牌放回牌堆
    this.hands[0] = [
      new Card('red', '8'), new Card('blue', '5'), new Card('red', 'Skip'), new Card('red', '+2'),
      new Card('yellow', 'Reverse'), new Card('black', 'Wild'), new Card('green', '3'),
    ];
    for (let p = 1; p < 4; p++) while (this.hands[p].length > 4) this.drawPile.unshift(this.hands[p].pop());
    this.discardPile = [new Card('red', '5')];
    this.currentColor = 'red'; this.direction = 1; this.currentPlayer = 0;
    this.pendingDraw = 0; this.mustDraw = false; this.unoPending = null; this.lastAction = null;
    this.message = '教學開始！看左上角的提示，一步一步來';
  }
}
