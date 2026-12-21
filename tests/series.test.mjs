// 多人連續對戰（1～5 場）：房主設定、自動接續下一場、勝場與分數累計、場間規則、結束後回到房間
import { Room } from '../server/Room.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(10); } return false; };
const COLORS = ['red', 'yellow', 'green', 'blue'];

const mk = (opts = {}, auto = ['A', 'B']) => {
  const box = {}; let room;
  const send = (id, m) => { (box[id] ||= []).push(m); if (auto.includes(id) && m.t === 'state') setImmediate(() => act(id, m)); };
  const act = (id, st) => {
    if (room.closed || !room.game || st.gameOver || room.game.gameOver || st.currentPlayer !== st.seat || room.game.currentPlayer !== st.seat || room.seatOf(id) !== st.seat) return;
    const g = room.game, i = g.hands[st.seat].findIndex((c) => g.canPlay(c));
    if (i >= 0) room.play(id, i, COLORS[i % 4]); else room.draw(id);
  };
  room = new Room('S', send, { botDelay: 0, unoGrace: 20, nextGameDelay: 40, ...opts });
  return { box, room, last: (id, t) => (box[id] || []).filter((m) => m.t === t).at(-1) };
};

// 1) 設定：只接受 1～5
{
  const { room, last } = mk({}, []);
  room.join('A', '甲'); room.join('B', '乙');
  check(last('A', 'lobby').settings.games === 1, '預設連續 1 場');
  room.setSettings('B', { games: 3 }); check(last('B', 'error')?.msg.includes('房主'), '非房主不能調整場數');
  room.setSettings('A', { games: 6 }); room.setSettings('A', { games: 0 }); room.setSettings('A', { games: '3' });
  check(last('A', 'lobby').settings.games === 1, '不合法的場數應被忽略');
  for (const n of [2, 5, 3]) { room.setSettings('A', { games: n }); check(last('B', 'lobby').settings.games === n, `房主設成 ${n} 場後應廣播`); }
  room.close();
}

// 2) 連續 3 場：自動接續、累計正確
{
  const { room, box, last } = mk();
  room.join('A', '甲'); room.join('B', '乙'); room.setSettings('A', { games: 3 }); room.start('A');
  check(room.series.total === 3 && room.series.played === 0, '開始時 0 / 3 場');
  let guarded = false;
  const watcher = setInterval(() => {                                   // 場間：不能回到房間、不能改設定
    if (!guarded && room.game?.gameOver && room.series && !room.series.over) {
      guarded = true;
      room.back('A'); room.setSettings('A', { games: 1 });
      check(last('A', 'error')?.msg.includes('連續對戰') && room.series.total === 3 && room.game.gameOver, '場間不能回到房間或改場數');
    }
  }, 5);
  check(await until(() => room.series?.over), '3 場應全部打完');
  clearInterval(watcher);
  const sr = room.series;
  check(sr.played === 3 && sr.wins.reduce((a, b) => a + b, 0) === 3, `勝場總和應為 3：${JSON.stringify(sr.wins)}`);
  const top = Math.max(...sr.wins);
  check(sr.wins[sr.champion] === top, '冠軍應是勝場最多者');
  const overStates = box.A.filter((m) => m.t === 'state' && m.gameOver);
  const playedSeen = [...new Set(overStates.map((m) => m.series.played))];
  check(playedSeen.join() === '1,2,3', `三場結束時 series.played 應依序為 1,2,3：${playedSeen}`);
  const fin = overStates.at(-1);
  check(fin.series.over === true && fin.round && fin.round.winner === fin.winner, '最後狀態應含 round 結算與 series.over');
  const handPts = fin.round.per.filter((p) => p.seat !== fin.winner).reduce((a, p) => a + p.pts, 0);
  check(fin.round.points === handPts && fin.round.points >= 0, '本場得分 = 其他人剩牌點數總和');
  check(sr.points.reduce((a, b) => a + b, 0) >= 0 && sr.points[fin.winner] >= fin.round.points, '累計分數應包含最後一場得分');
  const startedStates = box.A.filter((m) => m.t === 'state' && !m.gameOver && m.counts.every((c) => c === 7));
  check(startedStates.length >= 3, '應看到 3 場的開局狀態');
  check(box.A.filter((m) => m.t === 'state' && m.gameOver && m.nextMs != null).length >= 2, '前兩場結束時應帶下一場倒數 nextMs');
  // 整場結束：可以回到房間，系列歸零
  room.back('A'); room.back('B');
  check(room.series === null && !room.game && last('A', 'lobby'), '整場結束後可回到房間，連續對戰狀態清除');
  room.close();
}

// 2b) 房主可跳過場間倒數，其他人不行
{
  const { room, box, last } = mk({ nextGameDelay: 60000 });
  room.join('A', '甲'); room.join('B', '乙'); room.setSettings('A', { games: 2 }); room.start('A');
  check(await until(() => room.game?.gameOver && room.series.played === 1 && room.nextTimer), '第 1 場結束後進入倒數');
  check(last('A', 'state').isHost === true && last('B', 'state').isHost === false, '狀態應告知各自是否為房主');
  const g1 = room.game;
  room.skipWait('B');
  check(last('B', 'error')?.msg.includes('房主') && room.game === g1, '非房主不能跳過倒數');
  room.skipWait('A');
  check(room.game !== g1 && !room.game.gameOver && room.series.played === 1, '房主按下後立刻開始第 2 場（不用等 60 秒）');
  check(await until(() => room.series?.over), '第 2 場照常打完');
  room.skipWait('A');                                      // 整場已結束：沒有東西可跳過，也不能出錯
  room.close();
}

// 3) 單局（預設）：打完就停，不自動續局
{
  const { room, box } = mk();
  room.join('A', '甲'); room.join('B', '乙'); room.start('A');
  check(await until(() => room.game?.gameOver), '單局應打完');
  await sleep(200);
  const sr = room.series;
  check(sr.total === 1 && sr.over && room.game.gameOver, '1 場時打完就結束，不會自動開下一局');
  check(box.A.filter((m) => m.t === 'state' && m.gameOver).at(-1).series.over === true, '單局的結算也帶 series.over');
  room.close();
}

// 4) 場間有人主動離開：座位交給電腦，系列繼續
{
  const { room, last } = mk({ nextGameDelay: 400 });
  room.join('A', '甲'); room.join('B', '乙'); room.setSettings('A', { games: 2 }); room.start('A');
  check(await until(() => room.game?.gameOver && room.series.played === 1), '第 1 場應結束');
  room.leave('B');
  check(room.seats[1]?.bot && !room.closed, '場間離開：座位由電腦接手，房間繼續');
  check(await until(() => room.series?.over), '第 2 場仍會自動開始並打完');
  check(room.series.played === 2 && last('A', 'state').series.over, '2 場都完成');
  room.close();
}

// 5) 場間斷線：電腦暫代，下一場不把離線者當真人；重連後從下一場恢復
{
  const { room, last } = mk({ nextGameDelay: 400 }, ['A', 'B', 'B2']);
  room.join('A', '甲'); room.join('B', '乙'); room.setSettings('A', { games: 2 }); room.start('A');
  const tokenB = last('B', 'joined').token;
  check(await until(() => room.game?.gameOver && room.series.played === 1), '第 1 場應結束');
  room.disconnect('B');
  check(await until(() => !room.game.gameOver), '下一場應照常開始');
  check(!room.game.humans.has(1), '離線者在下一場由電腦代打');
  room.rejoin('B2', tokenB);
  check(room.game.humans.has(1) && room.seatOf('B2') === 1, '重連後恢復成真人');
  check(await until(() => room.series?.over), '整場打完');
  room.close();
}

console.log(`series test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
