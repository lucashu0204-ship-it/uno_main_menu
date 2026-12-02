// Canvas 取得與依螢幕比例縮放
import { H } from '../config/constants.js';
import { setW } from '../config/layout.js';

export const canvas = document.getElementById("gameCanvas");
export const ctx = canvas.getContext("2d");

export function resizeCanvas() {
  const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
  const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  const aspect = vw / Math.max(vh, 1);
  const w = Math.round(Math.max(1160, Math.min(1680, H * aspect)));
  setW(w);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
