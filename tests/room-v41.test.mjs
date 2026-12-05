// 房間 4.1：設定、踢人、不補電腦的 2～4 人對戰、不限時、兩人 Reverse 規則
import { Room } from '../server/Room.js';
import { UNOGame } from '../js/game/UNOGame.js';
import { Card } from '../js/game/Card.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const COLORS = ['red', 'yellow', 'green', 'blue'];
const mk = (opts = {}, auto = true) => {
  const box = {}; let room;
  const send = (id, m) => { (box[id] ||= []).push(m); if (auto && m.t === 'state') setImmediate(() => act(id, m)); };
  const act = (id, st) => {
    if (room.closed || !room.game || st.gameOver || st.currentPlayer !== st.seat || room.game.currentPlayer !== st.seat) return;
    const g = room.game, i = g.hands[st.seat].findIndex((c) => g.canPlay(c));
    if (i >= 0) room.play(id, i, COLORS[i % 4]); else room.draw(id);
  };
  room = new Room('T', send, { botDelay: 0, unoGrace: 20, ...opts });
  return { box, room, last: (id, t) => (box[id] || []).filter((m) => m.t === t).at(-1) };
};

// 1) 設定
{
  const { room, last } = mk({}, false);
  room.join('A', '甲'); room.join('B', '乙');
  check(last('B', 'lobby').settings.turnLimit === 30000 && last('B', 'lobby').settings.fillBots === true, '預設設定');
  room.setSettings('B', { turnLimit: 15000 });
  check(last('B', 'error')?.msg.includes('房主'), '非房主不能調整');
  room.setSettings('A', { turnLimit: 15000, fillBots: false });
  check(last('B', 'lobby').settings.turnLimit === 15000 && last('B', 'lobby').settings.fillBots === false, '房主調整後應廣播給所有人');
  room.setSettings('A', { turnLimit: 99999 });
  check(last('A', 'lobby').settings.turnLimit === 15000, '不合法的秒數應被忽略');
  room.close();
}
// 2) 踢人
{
  const { room, last } = mk({}, false);
  room.join('A', '甲'); room.join('B', '乙'); room.join('C', '丙');
  room.kick('B', 2); check(last('B', 'error')?.msg.includes('房主'), '非房主不能踢人');
  room.kick('A', 0); check(room.seats[0], '房主不能踢自己');
  room.kick('A', 1);
  check((last('B', 'kicked')) && room.seats[1] === null, '被踢者應收到 kicked 並離座');
  check(last('C', 'lobby').players.filter(Boolean).length === 2, '其他人的大廳應更新');
  check(last('C', 'lobby').you === 2, '座位不變時 you 仍是 2');
  room.join('D', '丁'); check(room.seatOf('D') === 1, '空出的座位可讓新人加入');
  room.close();
}
// 3) 不補電腦
{
  const { room, last } = mk({}, true);
  room.join('A', '甲'); room.setSettings('A', { fillBots: false });
  room.start('A'); check(!room.started && last('A', 'error')?.msg.includes('至少需要 2 位'), '只有 1 人且不補電腦時不能開始');
  check(room.seats.length === 4, '開始失敗後座位表仍是 4 格');
  room.join('B', '乙'); room.start('A');
  check(room.started && room.game.numPlayers === 2 && room.game.hands.length === 2, '2 位真人 → 2 人對戰');
  const t0 = Date.now(); while (!room.game.gameOver && Date.now() - t0 < 15000) {
    const total = room.game.hands.reduce((s, h) => s + h.length, 0) + room.game.drawPile.length + room.game.discardPile.length;
    if (total !== 108) { check(false, '牌數不守恆 ' + total); break; }
    await sleep(10);
  }
  check(room.game.gameOver, '2 人對戰應能打完');
  const st = last('A', 'state'); check(st.counts.length === 2 && st.names.length === 2, '快照只含 2 位玩家');
  room.back('A'); room.back('B');
  const lb = last('B', 'lobby');
  check(lb.players.length === 4 && lb.players.filter(Boolean).length === 2 && lb.settings.fillBots === false, '回到房間：補成 4 格、設定保留');
  room.join('C', '丙'); room.start('A'); check(room.game.numPlayers === 3, '3 位真人 → 3 人對戰');
  const t1 = Date.now(); while (!room.game.gameOver && Date.now() - t1 < 15000) await sleep(10);
  check(room.game.gameOver, '3 人對戰應能打完');
  room.close();
}
// 4) 不限時
{
  const { room, last } = mk({}, false);
  room.join('A', '甲'); room.join('B', '乙'); room.setSettings('A', { turnLimit: 0 }); room.start('A');
  check(last('A', 'state').turnMs === null && room.turnTimer === null, '不限時：沒有倒數也沒有計時器');
  room.close();
}
// 5) 兩人時 Reverse 視同 Skip（出牌者再出一次）
{
  const g = new UNOGame(2, 'normal'); g.start();
  g.hands = [[new Card('red', 'Reverse'), new Card('red', '3')], [new Card('blue', '1')]];
  g.discardPile = [new Card('red', '5')]; g.currentColor = 'red'; g.currentPlayer = 0; g.pendingDraw = 0; g.mustDraw = false; g.gameOver = false;
  g.playCard(0, 0);
  check(g.currentPlayer === 0, '兩人：出 Reverse 後仍是自己的回合，實際：' + g.currentPlayer);
  const g4 = new UNOGame(4, 'normal'); g4.start();
  g4.hands[0] = [new Card('red', 'Reverse'), new Card('red', '3')]; g4.discardPile = [new Card('red', '5')]; g4.currentColor = 'red'; g4.currentPlayer = 0; g4.pendingDraw = 0; g4.mustDraw = false; g4.direction = 1;
  g4.playCard(0, 0);
  check(g4.currentPlayer === 3 && g4.direction === -1, '四人：Reverse 方向反轉，下一家是 3，實際：' + g4.currentPlayer);
}
console.log(`room v4.1 test ${fails ? 'FAILED' : 'OK'}`);
process.exit(fails ? 1 : 0);
