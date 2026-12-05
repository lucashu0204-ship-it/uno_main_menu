// 樂譜自動檢查：每小節拍數、所有音都在音階內、段落長度與速度合理
import { SECTIONS, buildSection, midi } from '../js/audio/score.js';
let fails = 0; const check = (ok, m) => { if (!ok) { console.error('FAIL:', m); fails++; } };
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
let total = 0;
for (const sec of SECTIONS) {
  const S = buildSection(sec), set = new Set([...sec.pcs].map((c) => PC[c]));
  check(S.melBeats.length === S.bars.length, `${sec.name}：旋律 ${S.melBeats.length} 小節 ≠ 和弦 ${S.bars.length} 小節`);
  S.melBeats.forEach((b, i) => check(b === 4, `${sec.name} 第 ${i + 1} 小節旋律是 ${b} 拍（應為 4）`));
  const all = [];
  S.bars.forEach((b, i) => {
    b.melody.forEach((n) => all.push(['旋律', i, n.midi])); b.bass.forEach((n) => all.push(['低音', i, n.midi]));
    b.arp.forEach((n) => all.push(['琶音', i, n.midi])); if (b.pad) b.pad.tones.forEach((m) => all.push(['底襯', i, m]));
    b.chimes.forEach((m) => all.push(['鐘', i, m]));
    b.melody.forEach((n) => check(n.beat + n.dur <= 4 + 1e-9, `${sec.name} 第 ${i + 1} 小節音符超出小節`));
  });
  all.forEach(([kind, i, m]) => check(set.has(m % 12), `${sec.name} 第 ${i + 1} 小節的${kind}音 ${m} 不在音階內（${sec.pcs}）`));
  const lo = Math.min(...all.map((a) => a[2])), hi = Math.max(...all.map((a) => a[2]));
  check(lo >= midi('D2') && hi <= midi('E6'), `${sec.name} 音域 ${lo}~${hi} 超出範圍`);
  const secs = (S.bars.length * 4 * 60) / sec.bpm; total += secs;
  check(sec.bpm >= 50 && sec.bpm <= 90, `${sec.name} 速度 ${sec.bpm} 太極端`);
  check(S.bars.some((b) => b.pad), `${sec.name} 沒有底襯`);
  console.log(`${sec.name}：${S.bars.length} 小節、${sec.bpm} BPM、約 ${secs.toFixed(0)} 秒、音域 ${lo}~${hi}`);
}
check(total > 150 && total < 260, `整首長度 ${total.toFixed(0)} 秒不合理`);
console.log(`score test ${fails ? 'FAILED' : 'OK'}（整首約 ${(total / 60).toFixed(1)} 分鐘循環）`);
process.exit(fails ? 1 : 0);
