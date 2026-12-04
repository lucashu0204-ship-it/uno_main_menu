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
console.log(`netgame test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
