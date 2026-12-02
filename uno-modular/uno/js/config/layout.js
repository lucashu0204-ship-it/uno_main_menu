// 版面：畫布寬度 W 會隨螢幕比例變動（用 setW 更新），以及牌桌座標

export let W = 1360;
export function setW(v) { W = v; }

export function getOppPos() { return { 1: [148, 330], 2: [W / 2, 134], 3: [W - 148, 330] }; }
export function getDrawC() { return [W / 2 - 102, 335]; }
export function getDiscC() { return [W / 2 + 102, 335]; }
