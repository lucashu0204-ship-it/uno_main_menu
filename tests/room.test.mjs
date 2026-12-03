// 房間邏輯測試：2 位真人 + 2 電腦打完整局；檢查視角不外洩、牌數守恆、必定結束
import { Room } from '../server/Room.js';

const inbox = { A: [], B: [] };
let room;
const send = (id, msg) => {
  inbox[id].push(msg);
  if (msg.t === 'state') setImmediate(() => act(id, msg));
};
const COLORS = ['red', 'yellow', 'green', 'blue'];
function act(id, st) {
  if (room.closed || st.gameOver || st.currentPlayer !== st.seat || room.game.currentPlayer !== st.seat) return;
  const g = room.game, i = g.hands[st.seat].findIndex((c) => g.canPlay(c));
  if (i >= 0) room.play(id, i, COLORS[i % 4]); else room.draw(id);
}
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };

room = new Room('TEST', send, { botDelay: 0, unoGrace: 20 });
room.join('A', '甲'); room.join('B', '乙');
check(inbox.B.at(-1).t === 'lobby' && inbox.B.at(-1).players.filter(Boolean).length === 2, '大廳應顯示 2 人');
room.start('B'); check(!room.started, '非房主不能開始');
room.start('A');
const done = new Promise((r) => { const t = setInterval(() => { if (room.game.gameOver || room.closed) { clearInterval(t); r(); } }, 20); });
await Promise.race([done, new Promise((r) => setTimeout(r, 20000))]);
check(room.game.gameOver, '對局應該結束');
for (const id of ['A', 'B']) {
  for (const m of inbox[id].filter((x) => x.t === 'state')) {
    check(m.hand.length === m.counts[m.seat], '手牌張數與 counts 一致');
    check(!('hands' in m) && m.counts.length === 4, '不應包含其他人的手牌');
  }
}
const last = inbox.A.at(-1);
check(last.t === 'state' && last.gameOver && [0, 1, 2, 3].includes(last.winner), '最後應收到結束狀態');
const e = inbox.A.length; room.play('A', 0, 'red'); check(inbox.A.at(-1).t === 'error' || inbox.A.length === e, '結束後出牌應被拒絕');
room.close();
console.log(`room test ${fails ? 'FAILED' : 'OK'}（A 收到 ${inbox.A.length} 則訊息，贏家座位 ${last.winner}）`);
process.exit(fails ? 1 : 0);
