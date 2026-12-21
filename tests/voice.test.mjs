// 「菜就多練」語音：檔案與各處清單已接上；困難模式三個電腦同時喊時語音只播一次
import fs from 'node:fs';

let fails = 0; const check = (ok, msg) => { if (!ok) { console.error('FAIL:', msg); fails++; } };
const file = new URL('../audio/菜就多練.mp3', import.meta.url);
check(fs.existsSync(file) && fs.statSync(file).size > 5000, '音檔 audio/菜就多練.mp3 應存在');
check(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes('audio/菜就多練.mp3'), 'sw.js 預快取清單應包含音檔');
check(fs.readFileSync(new URL('../build.py', import.meta.url), 'utf8').includes('菜就多練.mp3'), 'build.py 單檔版應內嵌音檔');
check(fs.readFileSync(new URL('../js/audio/sfx.js', import.meta.url), 'utf8').includes("train: 'audio/菜就多練.mp3'"), 'sfx 應載入音檔');

const deep = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
const canvas = { getContext: () => deep(), addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1360, height: 720 }) };
let frame = null;
Object.assign(globalThis, { window: globalThis, document: { getElementById: () => canvas, documentElement: {}, createElement: () => ({ getContext: () => deep() }) },
  innerWidth: 1360, innerHeight: 720, devicePixelRatio: 1, PointerEvent: function () {}, addEventListener() {}, requestAnimationFrame: (f) => { frame = f; } });
await import('../js/main.js');
const { sfx } = await import('../js/audio/sfx.js');
const { TRAIN_OBJ } = await import('../js/config/constants.js');
const app = globalThis.__uno;
const played = []; sfx.playVoice = (n, rate = 1, pan = 0) => played.push([n, rate, pan]);

app.startNewGame('hard');
[1, 2, 3].forEach((p) => app.sendEmote(p, TRAIN_OBJ, '菜就多練'));      // 對應 triggerHardTaunt：三個電腦一起喊
check(played.length === 3 && played.every(([n]) => n === 'train'), `三個電腦各喊一次，共 3 段語音疊在一起：${JSON.stringify(played)}`);
check(new Set(played.map(([, r]) => r)).size === 3, '三個人的音高略有不同，聽起來才像一群人');
check(new Set(played.map(([, , p]) => p)).size === 3 && played.some(([, , p]) => p < 0) && played.some(([, , p]) => p > 0), '三個人的聲音分在左 / 中 / 右');
played.length = 0;
app.sendEmote(0, TRAIN_OBJ);                                              // 玩家自己按「菜就多練」語錄也一樣有語音
check(played.length === 1 && played[0][0] === 'train' && played[0][1] === 1, '玩家按語錄也有語音，音高正常');

// ---- 「柳琪」語錄（原本的「菜」）----
const { EMOTES } = await import('../js/config/constants.js');
check(!EMOTES.some((e) => e.text === '菜' || e.stamp === '菜'), '舊的「菜」語錄應已改名');
const liu = EMOTES.find((e) => e.text === '柳琪');
check(liu && liu.stamp === '柳', '應有「柳琪」語錄');
played.length = 0; app.sendEmote(0, liu);
check(played.length === 1 && played[0][0] === 'liuqi', '「柳琪」語錄應播放新語音');
check(fs.existsSync(new URL('../audio/柳琪.mp3', import.meta.url)) && fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes('audio/柳琪.mp3') && fs.readFileSync(new URL('../build.py', import.meta.url), 'utf8').includes('柳琪.mp3') && fs.readFileSync(new URL('../js/audio/sfx.js', import.meta.url), 'utf8').includes("liuqi: 'audio/柳琪.mp3'"), '柳琪音檔已接上各清單');
// ---- 電腦不會主動說「柳琪」（隨機語錄、回嗆都不會）----
const g = app.game; const sent = []; app.sendEmote = (p, e, t) => sent.push(t || e.text);
const realSetTimeout = globalThis.setTimeout; globalThis.setTimeout = (f) => { f(); return 0; };       // 讓延遲回話立刻執行
try {
  for (const d of ['easy', 'normal', 'hard']) for (let i = 0; i < 400; i++) sent.push(app.aiRandomEmote(d).text);
  for (const d of ['normal', 'hard']) {
    g.difficulty = d;
    for (const id of ['liuqi', 'train', 'hurry', 'gg', 'tea', 'nice']) for (let i = 0; i < 200; i++) app.triggerAiEmoteReply(EMOTES.find((e) => e.id === id));
  }
} finally { globalThis.setTimeout = realSetTimeout; g.difficulty = 'hard'; }
check(sent.length > 800, `應有大量電腦語錄樣本（${sent.length}）`);
check(!sent.includes('柳琪'), '電腦的隨機語錄與回話都不應出現「柳琪」');
check(sent.includes('菜就多練') && sent.includes('放馬過來！'), '其他語錄仍正常（沒有被誤刪）');
console.log(`voice test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
