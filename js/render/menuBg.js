// 主畫面、成就頁、收藏頁的背景圖（打包時會嵌進單檔版）
import { H } from '../config/constants.js';
import { W } from '../config/layout.js';

const bg = typeof Image === 'undefined' ? null : new Image();
if (bg) bg.src = 'assets/menu-bg.jpg';
export function drawMenuBg(g) {
  if (!bg || !bg.complete || !bg.naturalWidth) return false;
  g.drawImage(bg, 0, 0, W, Math.max(H, (W * 9) / 16));
  return true;
}
