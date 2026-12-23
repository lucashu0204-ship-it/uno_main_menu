// 無障礙設定：色盲輔助（牌上加註形狀符號）。A 為共用物件，讀取時永遠是最新值；設定會記在瀏覽器裡
export const A = { colorblind: false, bigHand: false };
try { A.colorblind = localStorage.getItem('uno_cb') === '1'; } catch { /* 無儲存空間 */ }
export function setColorblind(v) {
  A.colorblind = !!v;
  try { localStorage.setItem('uno_cb', v ? '1' : '0'); } catch { /* 無儲存空間 */ }
}

// 手牌大小：正常 / 大（手機橫向玩比較好點）
try { A.bigHand = localStorage.getItem('uno_bighand') === '1'; } catch { /* 無儲存空間 */ }
export const HAND_SCALE = 1.3;
export function setBigHand(v) {
  A.bigHand = !!v;
  try { localStorage.setItem('uno_bighand', v ? '1' : '0'); } catch { /* 無儲存空間 */ }
}
