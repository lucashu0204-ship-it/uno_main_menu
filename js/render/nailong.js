// 奶龍照片（打包時會嵌進單檔版）：模式卡與頭像共用
const pic = typeof Image === 'undefined' ? null : new Image();
if (pic) pic.src = 'assets/nailong.jpg';

export function drawNailong(g, x, y, r) {
  g.save();
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = '#f0b416'; g.fill(); g.clip();
  if (pic && pic.complete && pic.naturalWidth) g.drawImage(pic, x - r, y - r, r * 2, r * 2);
  g.restore();
}
