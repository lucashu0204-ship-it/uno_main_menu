// 複製工具與後備視窗：Clipboard API 成功 / 被擋改用舊式 / 全部失敗；後備視窗的複製按鈕
let fails = 0; const check = (ok, m) => { if (!ok) { console.error('FAIL:', m); fails++; } };
class El { constructor(t) { this.tag = t; this.style = {}; this.kids = []; this.attrs = {}; }
  append(...k) { this.kids.push(...k); } remove() { this.removed = true; } setAttribute(k, v) { this.attrs[k] = v; }
  focus() {} select() { this.selected = true; } setSelectionRange(a, b) { this.range = [a, b]; } }
let exec = true; const made = [];
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async () => { throw new Error('blocked'); } } } });
globalThis.window = globalThis;
globalThis.document = { createElement: (t) => { const e = new El(t); made.push(e); return e; }, body: new El('body'), execCommand: () => exec };
const { copyText } = await import('../js/utils/clipboard.js');
const { showCodeSheet } = await import('../js/utils/dialog.js');

navigator.clipboard.writeText = async (t) => { globalThis.got = t; };
check(await copyText('ABCD') === true && globalThis.got === 'ABCD', 'Clipboard API 成功應回傳 true');
navigator.clipboard.writeText = async () => { throw new Error('blocked'); };
exec = true; made.length = 0;
check(await copyText('ABCD') === true, 'API 被擋但 execCommand 成功 → true');
const ta = made.find((e) => e.tag === 'textarea');
check(ta && ta.attrs.readonly === '' && ta.selected && ta.range[1] === 4 && /user-select:text/.test(ta.style.cssText) && ta.removed, '後備方法要用可選取的唯讀輸入框，並在用完後移除');
exec = false;
check(await copyText('ABCD') === false, '全部失敗要誠實回傳 false（不能假裝成功）');
document.execCommand = () => { throw new Error('nope'); };
check(await copyText('ABCD') === false, 'execCommand 丟例外也要回傳 false');
document.execCommand = () => true;

// 後備視窗
made.length = 0; document.body.kids.length = 0;
showCodeSheet('KMQT');
const wrap = document.body.kids[0], box = wrap.kids[0], [input, , row] = box.kids, [copy, close] = row.kids;
check(input.value === 'KMQT' && input.readOnly && /user-select:text/.test(input.style.cssText), '代碼要顯示在可選取的唯讀輸入框');
check(copy.textContent === '複製' && close.textContent === '關閉', '要有「複製」與「關閉」按鈕');
navigator.clipboard.writeText = async (t) => { globalThis.got2 = t; };
await copy.onclick(); check(globalThis.got2 === 'KMQT' && copy.textContent === '已複製 ✓', '按「複製」成功要顯示已複製');
navigator.clipboard.writeText = async () => { throw new Error('x'); }; document.execCommand = () => false;
await copy.onclick(); check(copy.textContent === '請長按代碼複製', '複製失敗要提示長按代碼');
close.onclick(); check(wrap.removed, '按「關閉」要關掉視窗');
console.log(`clipboard test ${fails ? 'FAILED' : 'OK'}`); process.exit(fails ? 1 : 0);
