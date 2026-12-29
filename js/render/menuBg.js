// 主畫面等頁面的背景圖；傳說主題有自己的場景（打包時會嵌進單檔版）
import { H } from '../config/constants.js';
import { W } from '../config/layout.js';
import { T } from '../config/theme.js';

const load = (src) => { if (typeof Image === 'undefined') return null; const im = new Image(); im.src = src; return im; };
const BASE_BG = load('assets/menu-bg.jpg');
const LEGEND_BG = { sakura: load('assets/bg-sakura.jpg'), ice: load('assets/bg-ice.jpg'), dragon: load('assets/bg-dragon.jpg') };
const ready = (im) => !!(im && im.complete && im.naturalWidth);

export function drawMenuBg(g) {
  const legend = LEGEND_BG[T.LEGEND], im = ready(legend) ? legend : BASE_BG;
  if (!ready(im)) return false;
  g.drawImage(im, 0, 0, W, Math.max(H, (W * 9) / 16));
  return true;
}
