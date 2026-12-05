// NetGame：理牌後抽牌，順序與索引對應必須正確
import { NetGame } from '../js/net/NetGame.js';
const snap = (hand) => ({ seat: 0, hand, counts: [hand.length, 5, 5, 5], names: ['甲', '乙', '丙', '丁'], top: { color: 'red', value: '5' }, currentColor: 'red',
  direction: 1, currentPlayer: 0, pendingDraw: 0, drawCount: 50, message: '', unoPending: null, gameOver: false, winner: null, lastAction: null });
const keys = (g) => g.hands[0].map((c) => c.color[0] + c.value).join(' ');
let fails = 0; const check = (ok, m) => { if (!ok) { console.error('FAIL:', m); fails++; } };
const g = new NetGame();
g.apply(snap([{ color: 'blue', value: '3' }, { color: 'red', value: '7' }, { color: 'green', value: '+2' }]));
g.sortHand(0);
check(keys(g) === 'r7 g+2 b3', '理牌後順序：' + keys(g));
g.apply(snap([{ color: 'blue', value: '3' }, { color: 'red', value: '7' }, { color: 'green', value: '+2' }, { color: 'yellow', value: '5' }]));   // 伺服器順序：新牌在最後
check(keys(g) === 'r7 g+2 b3 y5', '抽牌後應保持理牌順序、新牌放最後：' + keys(g));
check(g.serverHand.map((c) => c.color[0] + c.value).join(' ') === 'b3 r7 g+2 y5', 'serverHand 應維持伺服器順序');
g.sortHand(0);
check(keys(g) === 'r7 y5 g+2 b3', '動畫後重新理牌：' + keys(g));
const card = g.hands[0][3];   // 藍 3
check(g.serverHand.findIndex((c) => c.color === card.color && c.value === card.value) === 0, '藍 3 在伺服器端是第 0 張');
g.apply(snap([{ color: 'red', value: '7' }, { color: 'green', value: '+2' }, { color: 'yellow', value: '5' }]));   // 藍 3 被出掉
check(keys(g) === 'r7 y5 g+2', '出牌後保持順序：' + keys(g));
// 2～3 人：缺席位置留空，對手排在對的位置
const snapN = (seat, counts) => ({ seat, hand: [{ color: 'red', value: '7' }], counts, names: counts.map((_, i) => 'P' + i), top: { color: 'red', value: '5' }, currentColor: 'red',
  direction: 1, currentPlayer: (seat + 1) % counts.length, pendingDraw: 0, drawCount: 50, message: '', unoPending: null, gameOver: false, winner: null, lastAction: { kind: 'draw', player: (seat + 1) % counts.length, count: 1 } });
const g2 = new NetGame(); g2.apply(snapN(1, [3, 1]));
check(g2.absent.join() === 'false,true,false,true', '2 人：只有下與上有人：' + g2.absent);
check(g2.hands[2].length === 3 && g2.names[2] === 'P0', '2 人：座位 0 的對手在上方（位置 2）');
check(g2.currentPlayer === 2 && g2.lastAction.player === 2, '2 人：輪到對手時位置是 2');
check(g2.serverIdx(2) === 0 && g2.serverIdx(1) === -1, '位置 → 伺服器座位');
const g3 = new NetGame(); g3.apply(snapN(2, [2, 2, 1]));
check(g3.absent.join() === 'false,false,true,false', '3 人：上方位置空出：' + g3.absent);
check(g3.currentPlayer === 1 && g3.slotOf(1) === 3, '3 人：下一家在左邊、再下一家在右邊');
console.log(`netgame test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
