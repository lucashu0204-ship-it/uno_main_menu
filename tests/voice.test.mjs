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
const played = []; sfx.playVoice = (n) => played.push(n);

app.startNewGame('hard');
[1, 2, 3].forEach((p) => app.sendEmote(p, TRAIN_OBJ, '菜就多練'));      // 對應 triggerHardTaunt：三個電腦一起喊
check(played.join() === 'train', `三個電腦同時喊，語音應只播一次：${played}`);
app.trainVoiceAt = performance.now() - 3000;                             // 過了一段時間後再喊：可再播
app.sendEmote(2, TRAIN_OBJ, '菜就多練');
check(played.join() === 'train,train', '隔一段時間後再喊應再播一次');
app.sendEmote(0, TRAIN_OBJ);                                              // 玩家自己按「菜就多練」語錄也一樣有語音
check(played.length === 2, '短時間內玩家按語錄也不重複播放');
console.log(`voice test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
