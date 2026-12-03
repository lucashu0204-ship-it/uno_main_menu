// 房間 v4 功能：回合超時、連續超時由電腦接手、回到房間再戰
import { Room } from '../server/Room.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const COLORS = ['red', 'yellow', 'green', 'blue'];

// 1) 超時：兩位真人都不動
{
  const box = []; const room = new Room('T1', (id, m) => box.push([id, m]), { botDelay: 50, turnLimit: 60 });
  room.join('A', '甲'); room.join('B', '乙'); room.start('A');
  const st = box.filter(([, m]) => m.t === 'state').at(-1)[1];
  check(st.turnMs > 0 && st.turnMs <= 60, '真人回合的狀態應附剩餘毫秒');
  const w0 = Date.now(); while (!room.seats.some((s) => s.bot && s.clientId) && Date.now() - w0 < 5000) await sleep(10);
  check(box.some(([, m]) => m.t === 'state' && /超時，自動抽牌/.test(m.message)), '第一次超時應自動抽牌');
  check(room.seats.some((s) => s.bot && s.clientId), '連續超時後該座位應由電腦接手（人仍在線）');
  const bot = room.seats.findIndex((s) => s.bot && s.clientId); const id = room.seats[bot].clientId;
  const n = box.length; room.play(id, 0, 'red');
  check(box.slice(n).some(([, m]) => m.t === 'error' && /電腦接手/.test(m.msg)), '被接手後不能再操作');
  room.close();
}
// 2) 打完一局 → 回到房間 → 再開一局（seq 與事件重置）
{
  const box = { A: [], B: [] }; let room;
  const send = (id, m) => { box[id].push(m); if (m.t === 'state') setImmediate(() => act(id, m)); };
  const act = (id, st) => {
    if (room.closed || !room.game || st.gameOver || st.currentPlayer !== st.seat || room.game.currentPlayer !== st.seat) return;
    const g = room.game, i = g.hands[st.seat].findIndex((c) => g.canPlay(c));
    if (i >= 0) room.play(id, i, COLORS[i % 4]); else room.draw(id);
  };
  room = new Room('T2', send, { botDelay: 0, unoGrace: 20, turnLimit: 5000 });
  room.join('A', '甲'); room.join('B', '乙'); room.start('A');
  const t0 = Date.now(); while (!room.game.gameOver && Date.now() - t0 < 20000) await sleep(20);
  check(room.game.gameOver, '第一局應結束');
  const seqs = box.A.filter((m) => m.t === 'state').map((m) => m.seq);
  check(seqs.every((v, i) => i === 0 || v >= seqs[i - 1]) && seqs.at(-1) > 5, 'seq 應遞增代表有動作');
  check(box.A.filter((m) => m.t === 'state').some((m) => m.lastAction?.kind === 'play') && box.A.some((m) => m.lastAction?.kind === 'draw'), '狀態應帶 lastAction');
  room.back('B');
  const lobby = box.B.filter((m) => m.t === 'lobby').at(-1);
  check(lobby && lobby.players.filter(Boolean).length === 2 && !room.started, '回到房間後只剩兩位真人且遊戲已清除');
  room.back('A');
  room.start('B'); check(!room.started, '非房主不能再開');
  room.start('A');
  check(room.started && !room.game.gameOver && room.game.hands.every((h) => h.length === 7), '房主應能再開一局');
  const first = box.A.filter((m) => m.t === 'state').at(-1);
  check(first.seq === 0 && !first.gameOver, '新局 seq 從 0 開始');
  room.back('A'); check(box.A.at(-1).t === 'error' || box.A.some((m) => m.t === 'error' && m.msg === '對局進行中'), '對局中不能回到房間');
  room.close();
}
console.log(`room v4 test ${fails ? 'FAILED' : 'OK'}`);
process.exit(fails ? 1 : 0);
