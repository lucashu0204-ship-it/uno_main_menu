// 斷線重連：離線時座位保留、電腦暫時代打、憑 token 取回座位；大廳保留期；全員離線後關房；主動離開不可重連
import { Room } from '../server/Room.js';
import { createHub } from '../server/protocol.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(10); } return false; };
const COLORS = ['red', 'yellow', 'green', 'blue'];

const mk = (opts = {}, auto = []) => {
  const box = {}; let room;
  const send = (id, m) => { (box[id] ||= []).push(m); if (auto.includes(id) && m.t === 'state') setImmediate(() => act(id, m)); };
  const act = (id, st) => {
    if (room.closed || !room.game || st.gameOver || st.currentPlayer !== st.seat || room.game.currentPlayer !== st.seat || room.seatOf(id) !== st.seat) return;
    const g = room.game, i = g.hands[st.seat].findIndex((c) => g.canPlay(c));
    if (i >= 0) room.play(id, i, COLORS[i % 4]); else room.draw(id);
  };
  room = new Room('T', send, { botDelay: 0, unoGrace: 20, ...opts });
  return { box, room, last: (id, t) => (box[id] || []).filter((m) => m.t === t).at(-1) };
};

// 1) 對局中斷線：保留座位、電腦代打、重連後取回
{
  const { room, last, box } = mk({}, ['A']);
  room.join('A', '甲'); room.join('B', '乙');
  const token = last('B', 'joined').token;
  check(typeof token === 'string' && token.length >= 8, 'joined 應帶 token');
  room.start('A');
  room.disconnect('B');
  const s1 = room.seats[1];
  check(s1 && s1.away && !s1.bot && s1.clientId === null, '斷線後座位應保留為 away（不是被電腦永久接手）');
  check(!room.game.humans.has(1), '離線期間該座位由電腦代打');
  // 電腦代打：輪到座位 1 時不會卡住等待
  let seenTurn1 = false; const t0 = Date.now();
  while (Date.now() - t0 < 8000 && !room.game.gameOver) { if (room.game.currentPlayer === 1) seenTurn1 = true; if (seenTurn1 && room.game.currentPlayer !== 1) break; await sleep(5); }
  check(seenTurn1 && room.game.currentPlayer !== 1 || room.game.gameOver, '輪到離線者時，電腦應代打而不是卡住');
  if (!room.game.gameOver) {
    const n = (box.B2 || []).length;
    room.rejoin('B2', token);
    check(room.seatOf('B2') === 1 && !room.seats[1].away, '重連後應取回原座位');
    check(last('B2', 'joined')?.resumed === true && last('B2', 'joined').seat === 1, '重連應收到 resumed 的 joined');
    check(room.game.humans.has(1), '重連後該座位恢復由真人操作');
    check((box.B2 || []).length > n && last('B2', 'state')?.seat === 1, '重連後應立刻收到自己的牌桌狀態');
    check(last('B2', 'state').hand.length === room.game.hands[1].length, '狀態應是座位 1 的視角');
  }
  room.close();
}

// 2) token 錯誤 / 主動離開 → 不能重連
{
  const { room, last } = mk({}, []);
  room.join('A', '甲'); room.join('B', '乙'); room.start('A');
  room.rejoin('X', 'wrong');
  check(last('X', 'error')?.code === 'rejoin', '錯誤的 token 應被拒絕（error.code = rejoin）');
  const tokenB = last('B', 'joined').token;
  room.leave('B');
  room.rejoin('B3', tokenB);
  check(last('B3', 'error')?.code === 'rejoin' && room.seatOf('B3') < 0, '主動離開後不能再用舊 token 重連');
  room.close();
}

// 3) 大廳斷線：保留座位 → 重連 / 逾時釋出；房主轉移
{
  const { room, last } = mk({ awayGrace: 60 }, []);
  room.join('A', '甲'); room.join('B', '乙');
  const tokenB = last('B', 'joined').token;
  room.disconnect('B');
  check(room.seats[1]?.away && last('A', 'lobby').players[1]?.away === true, '大廳斷線：座位保留，並在大廳標示離線');
  room.rejoin('B2', tokenB);
  check(room.seatOf('B2') === 1 && !room.seats[1].away && last('B2', 'lobby'), '大廳重連：取回座位並收到大廳');
  const tokenA = last('A', 'joined').token;
  room.disconnect('A');
  check(room.hostId === 'B2', '房主斷線後房主應轉給仍在線的人');
  room.rejoin('A2', tokenA);
  check(room.seatOf('A2') === 0 && room.hostId === 'B2', '原房主回來後不會搶回房主');
  room.disconnect('B2');
  await sleep(120);
  check(room.seats[1] === null, '大廳斷線超過保留期，座位應釋出');
  room.close();
}

// 3b) 大廳有人斷線時開局：離線者由電腦代打（不能卡住牌局），逾時計時器不能把座位清掉；重連後換回真人
{
  const { room, last } = mk({ awayGrace: 40 }, ['A']);
  room.join('A', '甲'); room.join('B', '乙');
  const tokenB = last('B', 'joined').token;
  room.disconnect('B');
  room.start('A');
  check(room.started && !room.game.humans.has(1), '開局時離線者不算真人');
  await sleep(120);
  check(room.seats[1] && room.seats[1].away, '開局後座位不會因保留期逾時而被清掉');
  check(await until(() => room.game.gameOver || room.game.currentPlayer === 1, 3000), '牌局不會卡在離線者身上');
  if (!room.game.gameOver) { room.rejoin('B2', tokenB); check(room.game.humans.has(1) && room.seatOf('B2') === 1, '開局後重連可換回真人'); }
  room.close();
}

// 4) 所有真人都斷線：房間保留一段時間，逾時才關閉；期間可重連
{
  const { room, last } = mk({ emptyClose: 80 }, []);
  room.join('A', '甲'); const tokenA = last('A', 'joined').token;
  room.disconnect('A');
  check(!room.closed, '全員斷線後房間不應立刻關閉');
  room.rejoin('A2', tokenA);
  await sleep(150);
  check(!room.closed, '有人重連後不應被關閉');
  room.disconnect('A2');
  check(await until(() => room.closed, 1000), '全員離線超過保留時間後應關閉房間');
}

// 5) 透過 hub：完整訊息流程（create / join / 斷線 / rejoin）
{
  const hub = createHub({ botDelay: 0, unoGrace: 20 });
  const inbox = { a: [], b: [], b2: [], b3: [] };
  const mkc = (k) => hub.connect((raw) => inbox[k].push(JSON.parse(raw)));
  const a = mkc('a'), b = mkc('b');
  a.message(JSON.stringify({ t: 'create', name: '甲' }));
  const code = inbox.a.find((m) => m.t === 'joined').code;
  b.message(JSON.stringify({ t: 'join', code, name: '乙' }));
  const token = inbox.b.find((m) => m.t === 'joined').token;
  a.message(JSON.stringify({ t: 'start' }));
  b.close();                                              // 連線中斷（不是 leave）
  const room = hub.rooms.get(code);
  check(room.seats[1].away === true, 'hub：連線中斷應標成 away');
  const b2 = mkc('b2');
  b2.message(JSON.stringify({ t: 'rejoin', code, token }));
  check(inbox.b2.some((m) => m.t === 'joined' && m.resumed && m.seat === 1), 'hub：rejoin 應回 joined(resumed)');
  b2.message(JSON.stringify({ t: 'draw' }));              // 重連後的連線應能正常操作（沒輪到會收到錯誤，代表有被接上房間）
  check(inbox.b2.some((m) => m.t === 'state' || m.t === 'error'), 'hub：重連後的連線已綁定到房間');
  const b3 = mkc('b3'); b3.message(JSON.stringify({ t: 'rejoin', code: 'ZZZZ', token }));
  check(inbox.b3.some((m) => m.t === 'error' && m.code === 'rejoin'), 'hub：房間代碼不存在時 rejoin 應回 error.code = rejoin');
  room.close();
}

console.log(`reconnect test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
