// 個人檔案（名字、內建頭像）、設定分頁、交叉淡化、多人頭像同步
import fs from 'node:fs';
const store = { uno_name: '舊暱稱' };
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const canvas = { getContext: () => deep(), addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
let frame = null; const errors = []; let answer = '小明';
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; }, __askText: async () => answer });
await import('../js/main.js');
const { PROFILE, AVATARS } = await import('../js/config/profile.js');
const { Room } = await import('../server/Room.js');
const { NetGame } = await import('../js/net/NetGame.js');
const app = globalThis.__uno;
const tick = () => { const f = frame; frame = null; try { f && f(performance.now()); } catch (e) { errors.push(e); } };
setInterval(tick, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const btn = (t) => app.ovBtns.find((b) => b.text === t || b.id === t);

check(PROFILE.name === '舊暱稱' && PROFILE.avatar === '', '沿用舊暱稱；預設沒有頭像');
check(AVATARS.length === 21 && new Set(AVATARS.map((a) => a.id)).size === 21, '21 款內建頭像');

// ---- 主畫面 → 個人檔案 ----
app.modal = null; app.showMainMenu(); await sleep(100);
const chip = app.btns.find((b) => b.id === 'profile');
check(!!chip, '主畫面應有個人檔案入口');
chip.cmd(); await sleep(100);
check(app.modal === 'profile' && app.ovBtns.filter((b) => /^face-/.test(b.id || '')).length === 21, '個人檔案頁有 21 個頭像可選');
btn('改名字').cmd(); await sleep(80);
check(PROFILE.name === '小明' && store.uno_name === '小明', '可直接改名字');
btn('face-fox').cmd(); await sleep(60);
check(PROFILE.avatar === 'fox' && JSON.parse(store.uno_profile_v1).avatar === 'fox', '選頭像並記住');
check(app.faceOf(0) === 'fox' && app.faceOf(1) === '' && app.faceOf(3) === '', '單機只有你有頭像，電腦沒有');
btn('不使用頭像').cmd(); await sleep(60);
check(PROFILE.avatar === '' && app.faceOf(0) === '', '可以改回沒有頭像');
btn('face-cat').cmd(); await sleep(60);
check(!btn('成就') && !btn('收藏'), '成就與收藏已移出個人檔案');
for (const tab of ['戰績']) {
  btn(tab).cmd(); await sleep(80);
  check(app.modal === 'stats' && app.statsTab === { 戰績: 'stats', 成就: 'ach', 收藏: 'col' }[tab], `從個人檔案打開「${tab}」`);
  btn('關閉').cmd(); await sleep(60);
  check(app.modal === 'profile', `關閉「${tab}」後回到個人檔案`);
}
btn('返回').cmd();
check(app.modal === null, '返回主畫面');
app.showModeSelect();
check(!app.btns.some((b) => /戰績/.test(b.text)), '戰績已移進個人檔案');

// ---- 切換畫面：交叉淡化 ----
await sleep(700); app.showMainMenu(); await sleep(60);
const a1 = app.fadeAlpha(performance.now()); await sleep(200); const a2 = app.fadeAlpha(performance.now()); await sleep(450);
check(a1 > 0.85 && a1 > a2 && a2 > 0 && app.fadeAlpha(performance.now()) === 0, `舊畫面應平滑淡出（${a1.toFixed(2)} → ${a2.toFixed(2)} → 0）`);

// 各畫面模組不可有同名方法（後者會默默蓋掉前者）
{
  const seen = new Map();
  for (const f of fs.readdirSync(new URL('../js/app/', import.meta.url))) for (const m of fs.readFileSync(new URL(`../js/app/${f}`, import.meta.url), 'utf8').matchAll(/^  (?:async )?([A-Za-z_]\w*)\([^)]*\)\s*\{/gm)) {
    if (!['if', 'for', 'switch', 'while', 'constructor'].includes(m[1])) seen.set(m[1], [...(seen.get(m[1]) || []), f]);
  }
  const dup = [...seen].filter(([, files]) => files.length > 1);
  check(dup.length === 0, `畫面模組有同名方法：${JSON.stringify(dup)}`);
}

// ---- 設定分頁 ----
app.openSettings(); await sleep(100);
check(btn('聲音') && btn('畫面') && btn('選曲') && btn('bgm') && !btn('hand-big'), '聲音分頁');
btn('畫面').cmd(); await sleep(60);
check(btn('hand-big') && btn('colorblind') && !btn('朱漆茶室') && !btn('選曲'), '畫面分頁');
btn('聲音').cmd(); await sleep(60); check(!!btn('選曲'), '可切回聲音分頁');
btn('確定').cmd(); check(app.modal === null, '確定後關閉');

// ---- 多人：頭像同步，不合法的值丟掉 ----
{
  const box = {}; const room = new Room('P', (id, m) => (box[id] ||= []).push(m), { botDelay: 100000, turnLimit: 0 });
  const last = (id, t) => (box[id] || []).filter((m) => m.t === t).at(-1);
  room.join('A', '甲', '', 'fox'); room.join('B', '乙', '', 'data:image/png;base64,AAAA');
  const players = last('A', 'lobby').players;
  check(players[0].avatar === 'fox' && players[1].avatar === '', `只接受內建頭像：${players.map((p) => p && p.avatar)}`);
  room.start('A');
  const st = last('B', 'state'), n = new NetGame(); n.apply(st);
  check(st.avatars[0] === 'fox' && st.avatars.slice(1).every((v) => v === ''), '電腦與沒選的人沒有頭像');
  check(n.avatars[n.slotOf ? n.slotOf(0) : 3] === 'fox', '客戶端把頭像對到正確的座位');
  room.close();
}
app.startNewGame('normal'); await sleep(900);
check(app.faceOf(0) === 'cat' && [1, 2, 3].every((p) => app.faceOf(p) === ''), '對局中只有你顯示頭像');

// ---- 設定會儲存 ----
{
  const { sfx, SoundEngine } = await import('../js/audio/sfx.js');
  sfx.volume = 4; sfx.bgmVolume = 6; sfx.toggleBGM();
  const again = new SoundEngine();
  check(again.volume === 4 && again.bgmVolume === 6 && again.bgmEnabled === false, '音量與音樂開關重開後保留');
  app.modal = null; app.showMainMenu(); app.settingsTab = 'view'; app.openSettings();
  check(!btn('月見夜櫻'), '設定裡不再有主題');
  app.modal = null; app.showPage('col'); app.equipItem('theme', '月見夜櫻');
  app.themeName = ''; app.applyEquipped();
  check(store.uno_theme === '月見夜櫻' && app.themeName === '月見夜櫻', '主題重開後保留');
}

// ---- 沒取名：每次進房前提示，跳過不存 ----
{
  const { setProfileName } = await import('../js/config/profile.js');
  for (const old of ['', '玩家']) {
    setProfileName(old); answer = '';
    check(await app.getPlayerName() === '玩家' && PROFILE.name === old, '留空用預設名且不存檔');
  }
  answer = null; check(await app.getPlayerName() === null, '取消就不進房');
  answer = '阿明'; check(await app.getPlayerName() === '阿明' && PROFILE.name === '阿明', '取名後儲存');
  answer = null; check(await app.getPlayerName() === '阿明', '取過名就不再問');
}

{
  const { A } = await import('../js/config/access.js');
  check(A.bannerSolo === false && A.bannerMulti === true && A.fx === true, '大提示：單人預設關、多人預設開');
  app.modal = null; app.showMainMenu(); app.settingsTab = 'view'; app.openSettings(); btn('bannerSolo').cmd(); btn('bannerMulti').cmd();
  check(A.bannerSolo === true && A.bannerMulti === false && store.uno_banner_solo === '1' && store.uno_banner_multi === '0', '大提示開關會儲存');
}
{
  const { Room } = await import('../server/Room.js');
  const got = [];
  const room = new Room('TEST', (id, m) => got.push([id, m]));
  room.join('a', '甲'); room.join('b', '乙'); room.start('a');
  room.throwItem('a', 1, 'tomato'); room.throwItem('a', 1, 'tomato'); room.throwItem('a', 0, 'tea'); room.throwItem('b', 0, 'bomb');
  check(got.filter(([, m]) => m.t === 'throw').length === 2, '丟東西：廣播給兩人一次，冷卻、丟自己、不明物品都擋下');
  room.game.hands[1] = []; room.game.winner = 1; room.game.gameOver = true; room.onGameOver(); room.onGameOver();
  const board = room.boardFor(room.seats[1].token);
  check(board[0].name === '乙' && board[0].me && board[0].wins === 1 && board[0].games === 1, '排行榜只記一次並依勝場排序');
  room.close();
}
{
  const { addHistory, loadHistory } = await import('../js/config/history.js');
  for (let i = 0; i < 105; i++) addHistory({ w: i % 2 === 0, d: 'normal', dr: 2, c: [1, 0, 0, 0, 0] });
  check(loadHistory().length === 100, '只保留最近 100 局');
  app.modal = null; app.openCharts(); await sleep(80);
  check(app.screen === 'chart' && app.btns.some((b) => b.text === '返回'), '數據圖表頁可開啟');
}
{
  const { Room } = await import('../server/Room.js');
  const { NetGame } = await import('../js/net/NetGame.js');
  const { snapshotFor } = await import('../js/game/view.js');
  const room = new Room('SHOW', () => {});
  room.join('a', '甲'); room.join('b', '乙'); room.start('a');
  check(snapshotFor(room.game, 0).reveal === undefined, '對局中不送對手手牌');
  room.game.gameOver = true; room.game.winner = 0;
  const view = new NetGame(); view.apply(snapshotFor(room.game, 0));
  const same = (x, y) => x.map((c) => c.color + c.value).join() === y.map((c) => c.color + c.value).join();
  check([1, 2, 3].every((p) => same(view.hands[p], room.game.hands[p])), '結算攤開的是真正的手牌');
  room.close();
}
{
  const P = await import('../js/config/progress.js');
  const { SKINS } = await import('../js/config/achievements.js');
  const before = P.doneCount();
  check(!P.redeemCode('nope') && !SKINS.every(P.rewardOpen), '錯誤兌換碼無效');
  check(P.redeemCode(' GOOD6767 ') && SKINS.every(P.rewardOpen) && P.doneCount() === before, '兌換後收藏全開、成就不變');
  app.modal = null; app.showPage('col'); app.equipItem('skin', 'ice');
  const { BACK_STYLE } = await import('../js/render/cards.js');
  check(BACK_STYLE.skin === 'ice' && P.equipped().skin === 'ice', '可裝備傳說牌組');
  app.equipItem('back', 'classic'); check(BACK_STYLE.skin === '', '換牌背會卸下牌組');
}
{
  const P = await import('../js/config/progress.js');
  const { HIDDEN_EMOTES } = await import('../js/config/achievements.js');
  P.PROGRESS.hidden = false;
  check(app.myEmotes().length === 11, '沒兌換前沒有隱藏語錄');
  P.redeemCode('andygay67');
  check(app.myEmotes().length === 14 && HIDDEN_EMOTES.every((e) => app.myEmotes().includes(e)), '兌換後多三句隱藏語錄');
  const said = [];
  const real = app.sendEmote, rnd = Math.random, st = globalThis.setTimeout;
  app.sendEmote = (p, o, text) => said.push(text); app.game = { difficulty: 'easy', gameOver: false }; Math.random = () => 0; globalThis.setTimeout = (fn) => fn();
  app.triggerAiEmoteReply({ id: 'tea' }); app.triggerAiEmoteReply({ id: 'nailong' });
  app.sendEmote = real; Math.random = rnd; globalThis.setTimeout = st; app.game = null;
  check(said.join() === '我是奶龍,我是奶龍,我是奶龍,我才是奶龍,我才是奶龍,我才是奶龍', '奶龍模式回話');
}
{
  const { FRAMES, frameId } = await import('../js/config/achievements.js');
  check(FRAMES.filter((f) => f.legend).length === 3 && frameId('frost') === 'frost', '三款傳說頭像框');
  const pops = []; const real = app.addPopup, st = globalThis.setTimeout;
  app.addPopup = (t) => pops.push(t); globalThis.setTimeout = (fn) => fn();
  const g = { nameOf: (p) => `P${p}`, gameOver: false }; app.game = g;
  app.noteCombo(g, 1, 2); app.noteCombo(g, 1, 3); app.noteCombo(g, 1, 3); app.noteCombo(g, 3, 0); app.noteCombo(g, 3, 0);
  app.addPopup = real; globalThis.setTimeout = st; app.game = null;
  check(pops.join() === '針對他！,針對你！', '嘲諷連擊只在連續同一人時跳出');
}
{
  app.pageAlpha('mode', 0, 1000); app.pageAlpha('online', 0, 1000);
  for (let t = 1016; t <= 1800; t += 16) { app.pageAlpha('mode', 0, t); app.pageAlpha('online', 0, t); }
  check(app.pageAlpha('online', 0, 1810) === 1, '兩頁同時繪製時淡入不會互相重置');
}
check(errors.length === 0, '不應有例外：' + errors.map((e) => e.stack).join('\n'));
console.log(`profile test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
