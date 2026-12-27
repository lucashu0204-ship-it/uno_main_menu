// 進入點：建立 app、綁定縮放與輸入事件
import { UNOApp } from './app/UNOApp.js';
import { canvas, resizeCanvas } from './core/canvas.js';

let app = null;
const handleResize = () => { resizeCanvas(); if (app) app.recalcLayout(); };
window.addEventListener("resize", handleResize);
window.addEventListener("orientationchange", () => setTimeout(handleResize, 150));
if (window.visualViewport) window.visualViewport.addEventListener("resize", handleResize);
handleResize();

app = new UNOApp();
// 從別的 App 切回來：重新排版、解除可能殘留的輸入鎖
if (document.addEventListener) document.addEventListener('visibilitychange', () => { if (!document.hidden) { handleResize(); if (app) app.inputLockUntil = 0; } });
window.__uno = app; // 除錯與測試用

// 安裝為手機 App（PWA）所需：離線快取
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

if (window.PointerEvent) {
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (!e.isPrimary) return;
    app.handlePointer(e.clientX, e.clientY);
    if (app.drag && canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch { /* 不支援 */ } }
  }, { passive: false });
  canvas.addEventListener("pointermove", (e) => { if (e.isPrimary) app.handleMove(e.clientY); });
  canvas.addEventListener("pointerup", (e) => { if (e.isPrimary) app.endDrag(false); });
  canvas.addEventListener("pointercancel", () => app.endDrag(true));
} else {
  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (e.touches && e.touches.length > 0) app.handlePointer(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: false });
  canvas.addEventListener("mousedown", (e) => { e.preventDefault(); app.handlePointer(e.clientX, e.clientY); });
  canvas.addEventListener("touchmove", (e) => { e.preventDefault(); if (e.touches[0]) app.handleMove(e.touches[0].clientY); }, { passive: false });
  canvas.addEventListener("mousemove", (e) => app.handleMove(e.clientY));
  for (const ev of ["touchend", "mouseup"]) canvas.addEventListener(ev, () => app.endDrag(false));
}

canvas.addEventListener('wheel', (e) => { e.preventDefault(); app.handleWheel(e.deltaY); }, { passive: false });

// 複製 / 分享要在「放開」或「點擊」事件裡執行才算有效的使用者操作（任一事件先到就執行，只會執行一次）
for (const ev of ['pointerup', 'touchend', 'mouseup', 'click']) canvas.addEventListener(ev, () => { if (app) app.flushGesture(); });
canvas.addEventListener('pointercancel', () => { if (app) app.gestureCmd = null; });
