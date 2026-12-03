// 文字輸入對話框（HTML 覆蓋層）。不用 window.prompt：iOS 的預覽視窗、App 內建瀏覽器常常不支援，會直接回傳 null
export function askText({ title, placeholder = '', initial = '', maxLength = 12, uppercase = false, okText = '確定' }) {
  if (window.__askText) return window.__askText({ title, placeholder, initial, maxLength, uppercase }); // 測試用掛鉤
  return new Promise((resolve) => {
    const el = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; };
    const wrap = el('div', 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.68);padding:12px;box-sizing:border-box;touch-action:auto;-webkit-user-select:text;user-select:text;');
    const box = el('div', 'width:min(420px,92vw);background:#2b2018;border:2px solid #d4af37;border-radius:14px;padding:18px;color:#f3ead8;box-sizing:border-box;font-family:inherit;');
    const head = el('div', 'font-size:20px;color:#e8c872;text-align:center;margin-bottom:12px;', title);
    const input = el('input', 'width:100%;box-sizing:border-box;padding:12px;font-size:18px;border-radius:8px;border:1px solid #b08d2a;background:#14100c;color:#f3ead8;text-align:center;outline:none;-webkit-user-select:text;user-select:text;font-family:inherit;');
    input.value = initial; input.placeholder = placeholder; input.maxLength = maxLength;
    input.autocapitalize = uppercase ? 'characters' : 'off'; input.autocomplete = 'off'; input.spellcheck = false;
    const row = el('div', 'display:flex;gap:10px;margin-top:14px;');
    const btn = (label, bg, border) => {
      const b = el('button', `flex:1;padding:12px;font-size:17px;border-radius:8px;border:1px solid ${border};background:${bg};color:#f3ead8;font-family:inherit;`, label);
      b.type = 'button'; return b;
    };
    const cancel = btn('取消', '#14100c', '#b08d2a'), ok = btn(okText, '#b3261e', '#d4af37');
    const done = (v) => { wrap.remove(); resolve(v); };
    cancel.onclick = () => done(null);
    ok.onclick = () => done(uppercase ? input.value.toUpperCase() : input.value);
    input.onkeydown = (e) => { if (e.key === 'Enter') ok.onclick(); else if (e.key === 'Escape') cancel.onclick(); };
    row.append(cancel, ok); box.append(head, input, row); wrap.append(box); document.body.append(wrap);
    input.focus(); input.select();
  });
}
