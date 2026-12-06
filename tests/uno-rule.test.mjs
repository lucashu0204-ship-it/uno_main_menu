// UNO 兩秒規則：2 秒內出牌者可先喊（不能被抓）；超過 2 秒才能被抓；電腦會抓人；全是真人時不會自動罰
import { Room } from '../server/Room.js';
import { Card } from '../js/game/Card.js';
import { UNOGame, UNO_GRACE_MS } from '../js/game/UNOGame.js';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
check(UNO_GRACE_MS === 2000, '緩衝時間應為 2000 毫秒');

// ---- 多人 Room ----
function mk(opts, fill) {
  const box = {}; const room = new Room('U', (id, m) => (box[id] ||= []).push(m), { botDelay: 1e6, turnLimit: 0, ...opts });
  room.join('A', '甲'); room.join('B', '乙'); room.setSettings('A', { fillBots: fill }); room.start('A');
  const g = room.game;
  g.currentPlayer = 0; g.gameOver = false; g.pendingDraw = 0; g.mustDraw = false; g.direction = 1;
  g.discardPile = [new Card('red', '1')]; g.currentColor = 'red'; g.unoPending = null;
  g.hands[0] = [new Card('red', '2'), new Card('red', '3')];
  const last = (id, t) => (box[id] || []).filter((m) => m.t === t).at(-1);
  return { room, g, box, last };
}
{ // 緩衝期內別人不能抓；過了 2 秒才能抓
  const { room, g, last } = mk({ unoGrace: 200 }, false);
  room.play('A', 0, null);
  check(g.unoPending === 0 && g.hands[0].length === 1, '出牌後剩 1 張應進入待喊狀態');
  const left = last('B', 'state').unoLeft; check(left > 0 && left <= 200, '狀態應附緩衝剩餘毫秒：' + left);
  room.uno('B');
  check(last('B', 'error')?.msg.includes('還不能抓') && g.unoPending === 0 && g.hands[0].length === 1, '緩衝期內抓人應被拒絕');
  await sleep(260);
  room.uno('B');
  check(g.unoPending === null && g.hands[0].length === 3, '超過緩衝期後可以抓：罰抽 2 張，實際手牌 ' + g.hands[0].length);
  check(last('A', 'state').ev?.type === 'caught' && last('A', 'state').ev.seat === 1, '應發出 caught 事件');
  room.close();
}
{ // 自己在緩衝期內喊：安全
  const { room, g, last } = mk({ unoGrace: 200 }, false);
  room.play('A', 0, null); room.uno('A');
  check(g.unoPending === null && g.hands[0].length === 1 && last('A', 'state').ev?.type === 'uno', '緩衝期內自己喊 UNO 應安全');
  await sleep(300); check(g.hands[0].length === 1, '之後不應被罰');
  room.close();
}
{ // 自己晚喊（還沒被抓）仍然安全
  const { room, g } = mk({ unoGrace: 100 }, false);
  room.play('A', 0, null); await sleep(160); room.uno('A');
  check(g.unoPending === null && g.hands[0].length === 1, '超過 2 秒但還沒被抓，自己喊仍安全');
  room.close();
}
{ // 全是真人：沒人抓就不會有罰則
  const { room, g } = mk({ unoGrace: 80 }, false);
  room.play('A', 0, null); await sleep(500);
  check(g.unoPending === 0 && g.hands[0].length === 1, '全是真人時不會自動罰抽');
  room.close();
}
{ // 有電腦：超過 2 秒 + 反應時間後，電腦會抓人
  const { room, g, last } = mk({ unoGrace: 100, botReact: 20 }, true);
  room.play('A', 0, null);
  await sleep(60); check(g.hands[0].length === 1, '緩衝期內電腦也不能抓');
  await sleep(220);
  check(g.hands[0].length === 3 && g.unoPending === null && /抓到/.test(g.message), '超過緩衝期後電腦應抓人：' + g.message);
  check(last('A', 'state').ev?.type === 'caught' && last('A', 'state').ev.seat !== 0, '事件的抓人者應是電腦座位');
  room.close();
}
{ // 又抽牌就不再是「剩 1 張」
  const g = new UNOGame(4, 'normal'); g.start(); g.unoPending = 2; g.drawFromPile(2, 1);
  check(g.unoPending === null, '被抽牌後應清除待喊狀態');
}

// ---- 單機（真正的畫面流程）----
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const handlers = {}; let frame = null; const errors = [];
const canvas = { getContext: () => deep(), addEventListener: (n, f) => (handlers[n] = f), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; } });
await import('../js/main.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const until = async (fn, ms = 5000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(15); return fn(); };
const setup = async () => {
  app.startNewGame('normal'); await until(() => !app.busy && app.game.currentPlayer === 0);
  const g = app.game; g.currentPlayer = 0; g.pendingDraw = 0; g.mustDraw = false; g.unoPending = null;
  g.discardPile = [new Card('red', '1')]; g.currentColor = 'red'; g.hands[0] = [new Card('red', '2'), new Card('red', '3')];
  app.busy = false; app.selectedIdx = null; return g;
};
{ // 抓電腦：緩衝期內被拒絕，超過 2 秒才成功
  const g = await setup();
  g.unoPending = 1; g.unoSince = Date.now(); const before = g.hands[1].length;
  app.onCallUno();
  check(g.unoPending === 1 && g.hands[1].length === before && /還不能抓/.test(g.message), '單機：緩衝期內不能抓電腦：' + g.message);
  g.unoSince = Date.now() - 2100; app.onCallUno();
  check(g.unoPending === null && g.hands[1].length === before + 2, '單機：超過 2 秒可以抓電腦，罰抽 2 張');
}
{ // 自己喊：安全
  const g = await setup();
  app.humanPlay(0, null);
  check(g.unoPending === 0 && g.unoUntil() > Date.now() + 1500, '單機：出牌後剩 1 張，緩衝約 2 秒');
  app.onCallUno(); app.openConfirmQuit();                   // 喊了 UNO，並暫停電腦
  await sleep(3800); check(g.hands[0].length === 1, '單機：2 秒內喊了 UNO 就不會被罰');
  app.modal = null;
}
{ // 忘了喊：超過 2 秒後電腦會抓
  const g = await setup();
  app.humanPlay(0, null); app.openConfirmQuit();            // 不喊，暫停電腦出牌
  await sleep(1700); check(g.hands[0].length === 1 && g.unoPending === 0, '單機：2 秒緩衝內不會被抓');
  check(await until(() => g.hands[0].length === 3, 3000), '單機：超過 2 秒仍沒喊，會被電腦抓到罰抽 2 張');
  check(/抓到你忘喊 UNO/.test(g.message), '單機：訊息應說明被誰抓到：' + g.message);
  app.modal = null;
}
check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`uno-rule test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
