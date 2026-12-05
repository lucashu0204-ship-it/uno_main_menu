// 版面：畫布寬度 W 會隨螢幕比例變動（用 setW 更新），以及牌桌座標

export let W = 1360;
export function setW(v) { W = v; }

export function getOppPos() { return { 1: [148, 330], 2: [W / 2, 134], 3: [W - 148, 330] }; }
export function getDrawC() { return [W / 2 - 102, 335]; }
export function getDiscC() { return [W / 2 + 102, 335]; }

// 語錄選單：靠右（拇指好按），格子夠大
export function emoteMenuGeom() {
  const cols = 3, cw = 188, ch = 64, gap = 8, mw = cols * cw + (cols + 1) * gap, mh = 4 * ch + 5 * gap + 40;
  return { cols, cw, ch, gap, mw, mh, mx1: W - 24 - mw, my1: 482 - mh };
}
