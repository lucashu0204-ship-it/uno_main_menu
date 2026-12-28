// 最近 100 局的紀錄，給數據圖表用
const KEY = 'uno_history_v1';
export function loadHistory() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter((r) => r && Array.isArray(r.c)) : []; } catch { return []; }
}
export function addHistory(row) {
  try { localStorage.setItem(KEY, JSON.stringify([...loadHistory(), row].slice(-100))); } catch { /* 無儲存空間 */ }
}
