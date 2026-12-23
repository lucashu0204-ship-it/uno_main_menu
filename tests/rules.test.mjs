// 房規（多人進階選項）：連 ban、抽完可直接出、疊加開關、抽到能出為止；伺服器權限與狀態同步
import { Card } from '../js/game/Card.js';
import { DEFAULT_RULES, UNOGame } from '../js/game/UNOGame.js';
import { snapshotFor } from '../js/game/view.js';
import { NetGame } from '../js/net/NetGame.js';
import { Room } from '../server/Room.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const C = (c, v) => new Card(c, v);
const mk = (rules, humans = [0, 1, 2, 3]) => {
  const g = new UNOGame(4, 'normal', { humans, rules, names: ['甲', '乙', '丙', '丁'] }); g.start();
  g.discardPile.push(C('red', '5')); g.currentColor = 'red'; g.currentPlayer = 0; g.direction = 1; g.pendingDraw = 0; g.mustDraw = false;
  g.hands = [0, 1, 2, 3].map(() => [C('blue', '1'), C('green', '2'), C('yellow', '3')]);
  return g;
};

// ---- 預設：跳過就是跳過下一家 ----
{
  const g = mk(null); g.hands[0].push(C('red', 'Skip'));
  g.playCard(0, 3);
  check(g.currentPlayer === 2 && g.pendingSkip === 0, '預設規則：跳過直接跳過下一家');
  check(JSON.stringify(g.rules) === JSON.stringify(DEFAULT_RULES), '單機使用預設房規');
}
// ---- 連 ban ----
{
  const g = mk({ skipStack: true });
  g.hands[0].push(C('red', 'Skip')); g.hands[1].push(C('blue', 'Skip'), C('red', '9'));
  g.playCard(0, 3);
  check(g.currentPlayer === 1 && g.pendingSkip === 1, '連 ban：下一家可以接');
  check(g.canPlay(C('green', 'Skip')) && !g.canPlay(C('red', '9')), '被 ban 時只能出「跳過」');
  g.playCard(1, 3);
  check(g.currentPlayer === 2 && g.pendingSkip === 2, '接上後累計 2，傳給下一家');
  g.playerDraw(2);                                                     // 接不住
  check(g.currentPlayer === 3 && g.pendingSkip === 0 && g.banned[2] === 1 && g.lastAction.kind === 'ban' && g.lastAction.count === 2, `接不住：停 2 回合（banned=${g.banned}）`);
  check(g.hands[2].length === 3, '停回合不抽牌');
  g.playerDraw(3); g.playerDraw(0); g.playerDraw(1);
  check(g.currentPlayer === 3 && g.banned[2] === 0, `輪回來時自動略過第 2 回合（current=${g.currentPlayer}）`);
  g.playerDraw(3); g.playerDraw(0); g.playerDraw(1);
  check(g.currentPlayer === 2, '停完之後恢復正常');
}
// ---- 抽完牌可直接出 ----
{
  const g = mk({ playDrawn: true });
  g.drawPile.push(C('red', '8')); g.playerDraw(0);
  check(g.currentPlayer === 0 && g.drawnCard && g.hands[0].length === 4, '抽到能出的牌：仍是你的回合');
  check(g.canPlay(g.drawnCard) && !g.canPlay(C('red', '1')), '只能出剛抽到的那張');
  g.playCard(0, 3);
  check(g.currentPlayer === 1 && !g.drawnCard, '直接打出後換下一位');
  g.drawPile.push(C('red', '7')); g.playerDraw(1); g.playerDraw(1);
  check(g.currentPlayer === 2 && g.lastAction.kind === 'pass' && g.hands[1].length === 4, '選擇不出：換下一位，不再多抽');
  g.drawPile.push(C('blue', '9')); g.playerDraw(2);
  check(g.currentPlayer === 3 && !g.drawnCard, '抽到不能出的牌：直接換下一位');
}
{ // 預設：抽到能出的牌也要下一輪
  const g = mk(null); g.drawPile.push(C('red', '8')); g.playerDraw(0);
  check(g.currentPlayer === 1 && !g.drawnCard, '沒開房規：抽完就換下一位');
}
// ---- 疊加開關 ----
{
  const g = mk({ stack: false }); g.hands[0].push(C('red', '+2')); g.hands[1].push(C('blue', '+2'), C('black', 'Wild+4'));
  g.playCard(0, 3);
  check(!g.canPlay(g.hands[1][3]) && !g.canPlay(g.hands[1][4]), '禁止疊加：+2 / +4 都不能接');
  g.playerDraw(1);
  check(g.hands[1].length === 7 && g.pendingDraw === 0, '只能乖乖抽 2 張');
}
// ---- 抽到能出為止 ----
{
  const g = mk({ drawUntil: true });
  g.drawPile.push(C('red', '8'), C('blue', '9'), C('green', '9'), C('yellow', '9'));   // 牌堆頂是陣列尾端
  g.playerDraw(0);
  check(g.hands[0].length === 7 && g.lastAction.count === 4 && g.currentPlayer === 1, `一直抽到能出的牌（抽了 ${g.lastAction.count} 張）`);
}
// ---- 電腦在房規下的行為 ----
{
  const g = mk({ playDrawn: true }, []); g.drawPile.push(C('red', '8')); g.aiPlay(0);
  check(g.hands[0].length === 3 && g.lastAction.kind === 'play', '開了「抽完可直接出」：電腦也會直接出');
  const h = mk(null, []); h.drawPile.push(C('red', '8')); h.aiPlay(0);
  check(h.hands[0].length === 4 && h.lastAction.kind === 'draw', '沒開：電腦下一輪才出');
  const s = mk({ skipStack: true }, [0]); s.hands[0].push(C('red', 'Skip')); s.hands[1].push(C('blue', 'Skip')); s.playCard(0, 3); s.aiPlay(1);
  check(s.pendingSkip === 2 && s.currentPlayer === 2, '電腦有「跳過」就接');
  s.aiPlay(2);
  check(s.pendingSkip === 0 && s.banned[2] === 1 && s.currentPlayer === 3, '電腦沒有就停回合');
}
// ---- 全部房規打開，大量對局：都能打完、牌數守恆 ----
{
  const COLORS = ['red', 'yellow', 'green', 'blue']; let done = 0, bad = 0; const N = 600;
  for (let n = 0; n < N; n++) {
    const g = new UNOGame(4, ['normal', 'hard', 'easy'][n % 3], { humans: [0], rules: { skipStack: true, playDrawn: true, stack: n % 2 === 0, drawUntil: n % 4 < 2 } }); g.start();
    for (let k = 0; k < 4000 && !g.gameOver; k++) {
      if (g.currentPlayer === 0) { const i = g.hands[0].findIndex((c) => g.canPlay(c)); if (i >= 0) g.playCard(0, i, COLORS[k % 4]); else g.playerDraw(0); }
      else g.aiPlay(g.currentPlayer);
      if (g.hands.reduce((s, h) => s + h.length, 0) + g.drawPile.length + g.discardPile.length !== 108) { bad++; break; }
    }
    if (g.gameOver) done++;
  }
  check(done === N && bad === 0, `全房規對局應全部完成且牌數守恆（${done}/${N}，異常 ${bad}）`);
}
// ---- 7 換牌 ----
{
  const g = mk({ sevenSwap: true }); g.hands[0] = [C('red', '7'), C('red', '1')]; g.hands[2] = [C('green', '4'), C('green', '5'), C('green', '6'), C('green', '8'), C('green', '9')];
  g.playCard(0, 0, null, 2);
  check(g.hands[0].length === 5 && g.hands[2].length === 1 && g.hands[2][0].value === '1', '7：和指定的人交換手牌');
  check(g.lastAction.swap.join() === '0,2' && g.currentPlayer === 1, '交換後照常換下一位');
  const h = mk({ sevenSwap: true }); h.hands[0].push(C('red', '7')); h.hands[3] = [C('blue', '2')];
  h.playCard(0, 3, null, 0);
  check(h.hands[0].length === 1 && h.hands[0][0].value === '2', '沒指定或指定自己：換給牌最少的人');
  const e = mk({ sevenSwap: true }); e.hands[0] = [C('red', '7')]; e.playCard(0, 0, null, 1);
  check(e.gameOver && e.winner === 0 && e.hands[1].length === 3, '7 是最後一張：直接贏，不交換');
  const off = mk(null); off.hands[0].push(C('red', '7')); off.playCard(0, 3, null, 2);
  check(off.hands[0].length === 3 && !off.lastAction.swap, '沒開房規：7 就是普通牌');
}
// ---- 0 輪轉 ----
for (const dir of [1, -1]) {
  const g = mk({ zeroRotate: true }); g.direction = dir;
  g.hands = [[C('red', '0'), C('blue', '1')], [C('blue', '2')], [C('blue', '3')], [C('blue', '4')]];
  g.playCard(0, 0);
  const got = g.hands.map((h) => h[0].value).join();
  check(got === (dir === 1 ? '4,1,2,3' : '2,3,4,1'), `0 輪轉（方向 ${dir}）：手牌傳給下一家，實際 ${got}`);
}
// ---- 搶出 ----
{
  const g = mk({ jumpIn: true }); g.hands[0].push(C('red', '9')); g.hands[2].push(C('red', '9'), C('blue', '9'), C('black', 'Wild'));
  g.playCard(0, 3);
  check(g.currentPlayer === 1 && g.canJumpIn(2, g.hands[2][3]), '同色同數字：可以搶出');
  check(!g.canJumpIn(2, g.hands[2][4]) && !g.canJumpIn(2, g.hands[2][5]) && !g.canJumpIn(1, C('red', '9')), '不同色、變色牌、本來就輪到的人都不算搶出');
  check(g.jumpIn(2, 3) && g.currentPlayer === 3 && g.lastAction.jump && g.message.startsWith('搶出'), '搶出後從搶的人的下家接著走');
  check(!g.jumpIn(3, 0), '手上沒有一樣的牌不能搶');
  const s = mk({ jumpIn: true }); s.hands[0].push(C('red', '+2')); s.hands[3].push(C('red', '+2'));
  s.playCard(0, 3); s.jumpIn(3, 3);
  check(s.pendingDraw === 4 && s.currentPlayer === 0, '+2 搶出會接著疊加');
  const t = mk({ jumpIn: true, stack: false }); t.hands[0].push(C('red', '+2')); t.hands[3].push(C('red', '+2')); t.playCard(0, 3);
  check(!t.canJumpIn(3, t.hands[3][3]), '禁止疊加時，+2 不能搶');
  const off = mk(null); off.hands[0].push(C('red', '9')); off.hands[2].push(C('red', '9')); off.playCard(0, 3);
  check(!off.canJumpIn(2, off.hands[2][3]) && !off.jumpIn(2, 3), '沒開房規不能搶出');
}
{ // 所有房規一起開 + 隨機搶出 / 換牌：都能打完、牌數守恆
  const COLORS = ['red', 'yellow', 'green', 'blue']; let done = 0, bad = 0, jumps = 0; const N = 600;
  for (let n = 0; n < N; n++) {
    const g = new UNOGame(4, ['normal', 'hard', 'easy'][n % 3], { humans: [0], rules: { skipStack: true, playDrawn: true, drawUntil: n % 2 === 0, sevenSwap: true, zeroRotate: true, jumpIn: true } }); g.start();
    for (let k = 0; k < 6000 && !g.gameOver; k++) {
      let jumped = false;
      for (let s = 0; s < 4 && !jumped; s++) { const i = g.hands[s].findIndex((c) => g.canJumpIn(s, c)); if (i >= 0 && Math.random() < 0.5) { jumped = g.jumpIn(s, i, (s + 1) % 4); if (jumped) jumps++; } }
      if (!jumped) {
        if (g.currentPlayer === 0) { const i = g.hands[0].findIndex((c) => g.canPlay(c)); if (i >= 0) g.playCard(0, i, COLORS[k % 4], 1 + (k % 3)); else g.playerDraw(0); }
        else g.aiPlay(g.currentPlayer);
      }
      if (g.hands.reduce((a, h) => a + h.length, 0) + g.drawPile.length + g.discardPile.length !== 108) { bad++; break; }
    }
    if (g.gameOver) done++;
  }
  check(done === N && bad === 0 && jumps > 50, `全部房規：${done}/${N} 打完、牌數異常 ${bad}、搶出 ${jumps} 次`);
}
// ---- 伺服器搶出：先到先得；電腦晚一步才搶 ----
{
  const box = {}; const room = new Room('J', (id, m) => (box[id] ||= []).push(m), { botDelay: 100000, turnLimit: 0, jumpDelay: 30 });
  const last = (id, t) => (box[id] || []).filter((m) => m.t === t).at(-1);
  room.join('A', '甲'); room.join('B', '乙'); room.setSettings('A', { rules: { jumpIn: true, sevenSwap: true } }); room.start('A');
  const g = room.game;
  const reset = () => { g.discardPile.push(C('red', '5')); g.currentColor = 'red'; g.currentPlayer = 0; g.pendingDraw = 0; g.mustDraw = false; g.direction = 1; g.hands = [0, 1, 2, 3].map(() => [C('blue', '1'), C('green', '2')]); };
  reset(); g.hands[0].push(C('red', '8')); g.hands[1].push(C('red', '8'));
  room.play('A', 2);
  check(g.currentPlayer === 1, '（輪到乙）');
  room.jump('A', 0); check(last('A', 'error')?.msg.includes('慢了'), '不能搶的牌：回覆「慢了一步」');
  reset(); g.hands[2].push(C('red', '8')); g.hands[0].push(C('red', '8'));
  const orig = Math.random; Math.random = () => 0.1;
  room.play('A', 2);
  Math.random = orig;
  check(g.currentPlayer === 1, '（電腦不會立刻搶）');
  await new Promise((res) => setTimeout(res, 120));
  check(g.lastAction.jump === true && g.lastAction.player === 2 && g.currentPlayer === 3, `電腦稍後搶出（player=${g.lastAction.player}）`);
  reset(); g.hands[0].push(C('red', '7')); g.hands[1] = [C('yellow', '3')];
  room.play('A', 2, undefined, 1);
  check(g.hands[0].length === 1 && g.hands[0][0].value === '3', '伺服器接受 7 的交換對象');
  room.close();
}

// ---- 狀態同步到客戶端 ----
{
  const g = mk({ skipStack: true, playDrawn: true }, [0, 1]); g.hands[0].push(C('red', 'Skip')); g.playCard(0, 3);
  const n = new NetGame(); n.apply(snapshotFor(g, 1));
  check(n.pendingSkip === 1 && n.rules.skipStack && n.canPlay(C('blue', 'Skip')) && !n.canPlay(C('red', '1')), '客戶端應知道房規與連 ban 狀態');
  const h = mk({ playDrawn: true }); h.drawPile.push(C('red', '8')); h.playerDraw(0);
  const m = new NetGame(); m.apply(snapshotFor(h, 0));
  check(m.drawnCard && m.drawnCard.value === '8' && m.canPlay(m.drawnCard) && !m.canPlay(C('red', '1')), '客戶端應知道剛抽到的那張');
  const o = new NetGame(); o.apply(snapshotFor(h, 1));
  check(!o.drawnCard, '別人看不到你抽到什麼');
}
// ---- 伺服器：只有房主能改、只接受認得的開關、超時視為不出 ----
{
  const box = {}; const room = new Room('R', (id, m) => (box[id] ||= []).push(m), { botDelay: 100000, turnLimit: 40 });
  const last = (id, t) => (box[id] || []).filter((m) => m.t === t).at(-1);
  room.join('A', '甲'); room.join('B', '乙');
  room.setSettings('B', { rules: { skipStack: true } });
  check(!last('B', 'lobby').settings.rules.skipStack && last('B', 'error'), '非房主不能改房規');
  room.setSettings('A', { rules: { skipStack: true, playDrawn: true, hack: true, stack: 'no' } });
  const r = last('B', 'lobby').settings.rules;
  check(r.skipStack && r.playDrawn && r.stack === true && !('hack' in r), `只接受認得的布林開關：${JSON.stringify(r)}`);
  room.start('A');
  check(room.game.rules.skipStack && room.game.rules.playDrawn && room.game.message.includes('連 ban'), '開局帶入房規並公告');
  const g = room.game;
  g.discardPile.push(C('red', '5')); g.currentColor = 'red'; g.currentPlayer = 0; g.hands[0] = [C('blue', '1')]; g.drawPile.push(C('red', '8'));
  room.advance();
  await new Promise((res) => setTimeout(res, 90));
  check(g.currentPlayer !== 0 && g.hands[0].length === 2 && !g.drawnCard, '超時：抽到能出的牌也視為不出，不會卡住');
  room.close();
}

console.log(`rules test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
