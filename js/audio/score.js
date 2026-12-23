// 配樂樂譜：四個段落，全部使用五聲音階（沒有半音），所以任何音疊在一起都不會刺耳
// 兩組音高：X = D E G A B（朝靄、月見）、Y = G A C D E（竹林、夜桜），相鄰段落轉換自然
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n);
  if (!m) throw new Error('bad note ' + n);
  return (Number(m[3]) + 1) * 12 + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// 旋律文字：小節以 | 分隔；"D5:1" = D5 持續 1 拍；"r:1" = 休止；音名後加 ~ 表示滑音（押し手）
export function parseMelody(text) {
  return text.split('|').map((bar) => {
    let beat = 0; const notes = [];
    for (const tok of bar.trim().split(/\s+/)) {
      const [name, d] = tok.split(':'), dur = Number(d);
      if (name !== 'r') { const bend = name.endsWith('~'); notes.push({ beat, midi: midi(bend ? name.slice(0, -1) : name), dur, bend }); }
      beat += dur;
    }
    return { notes, beats: beat };
  });
}

export const SECTIONS = [
  { // 朝靄：D 陽音階，明亮舒緩，古箏主奏
    name: '朝靄', bpm: 72, pcs: 'DEGAB', lead: 'koto', level: 1,
    melody: 'D5:1 B4:.5 A4:.5 G4:2 | A4:1 B4:1 D5~:2 | E5:1.5 D5:.5 B4:1 A4:1 | G4:3 r:1 | D5:1 B4:.5 A4:.5 G4:2 | A4:1 B4:1 D5:1 E5~:1 | G5:1.5 E5:.5 D5:1 B4:1 | D5:3 r:1 | E5:1 G5:1 E5:1 D5:1 | B4:1.5 A4:.5 G4:2 | A4:1 B4:.5 D5:.5 E5~:2 | D5:1 B4:1 A4:2 | D5:1 B4:.5 A4:.5 G4:2 | A4:1 B4:1 D5:2 | B4:1 A4:1 G4:1 E4:1 | D4:3 r:1',
    prog: 'D D G A D D G A E G A A D G A D',
    chords: { D: { bass: ['D2', 'A2'], pad: ['D3', 'A3', 'E4'] }, G: { bass: ['G2', 'D3'], pad: ['G3', 'D4', 'A4'] }, A: { bass: ['A2', 'E3'], pad: ['A3', 'E4', 'B4'] }, E: { bass: ['E2', 'B2'], pad: ['E3', 'B3', 'G4'] } },
    bassStyle: 'rf', arp: null, chimes: [[0, 'E6'], [8, 'A5']],
  },
  { // 竹林：G 陽音階，流水般的琶音
    name: '竹林', bpm: 84, pcs: 'GACDE', lead: 'koto', level: 1,
    melody: 'D5:2 E5:1 D5:1 | C5:2 A4:2 | G4:1 A4:1 C5:2 | D5~:3 r:1 | D5:2 E5:1 G5:1 | E5:2 D5:2 | C5:1 A4:1 C5:1 D5:1 | A4:3 r:1 | E5:2 D5:1 C5:1 | D5:2 C5:1 A4:1 | G4:2 A4:1 C5:1 | D5~:3 r:1 | E5:1 G5:1 E5:1 D5:1 | C5:2 D5:2 | E5:2 C5:2 | G4:4',
    prog: 'G C G D G C A D G C G D C A D G',
    chords: {
      G: { bass: ['G2', 'D3'], pad: ['G3', 'D4', 'A4'], arp: ['G3', 'D4', 'A4', 'D5'] },
      C: { bass: ['C3', 'G3'], pad: ['C4', 'G4', 'D5'], arp: ['C4', 'G4', 'D5', 'G4'] },
      A: { bass: ['A2', 'E3'], pad: ['A3', 'E4', 'C5'], arp: ['A3', 'E4', 'C5', 'E4'] },
      D: { bass: ['D3', 'A3'], pad: ['D3', 'A3', 'E4'], arp: ['D4', 'A4', 'E5', 'A4'] },
    },
    bassStyle: 'rf', arp: { step: 0.5, pattern: [0, 1, 2, 3, 2, 1, 2, 1], vel: 0.3 }, chimes: [[0, 'D6']],
  },
  { // 夜桜：A 小調五聲，長笛獨奏
    name: '夜桜', bpm: 60, pcs: 'ACDEG', lead: 'flute', level: 0.68,
    melody: 'A4:3 C5:1 | E5:4 | D5:2 C5:2 | A4:4 | A4:2 C5:1 D5:1 | E5:3 D5:1 | G5:2 E5:2 | D5:4 | C5:2 D5:2 | E5:2 C5:2 | A4:3 G4:1 | A4:4',
    prog: 'Am Am D D Am Am E E D D Am Am',
    chords: {
      Am: { bass: ['A2'], pad: ['A3', 'E4', 'C5'], arp: ['A3', 'E4', 'C5', 'E4'] },
      D: { bass: ['D3'], pad: ['D3', 'A3', 'E4'], arp: ['D4', 'A4', 'D5', 'A4'] },
      E: { bass: ['E2'], pad: ['E3', 'G3', 'D4'], arp: ['E4', 'G4', 'D5', 'G4'] },
    },
    bassStyle: 'r', arp: { step: 1, pattern: [0, 1, 2, 1], vel: 0.36 }, chimes: [[0, 'A5']],
  },
  { // 月見：E 小調五聲，最慢最靜，銜接回朝靄
    name: '月見', bpm: 54, pcs: 'EGABD', lead: 'flute', level: 0.66,
    melody: 'B4:4 | G4:2 A4:2 | B4:2 D5:2 | A4:4 | A4:2 B4:2 | D5:3 B4:1 | G4:2 A4:2 | E4:4',
    prog: 'Em Em A A D D Em Em',
    chords: {
      Em: { bass: ['E2'], pad: ['E3', 'B3', 'G4'], arp: ['E4', 'B4'] },
      A: { bass: ['A2'], pad: ['A3', 'E4', 'B4'], arp: ['E4', 'B4'] },
      D: { bass: ['D3'], pad: ['D3', 'A3', 'E4'], arp: ['A3', 'E4'] },
    },
    bassStyle: 'r', arp: { step: 2, pattern: [0, 1], vel: 0.4 }, chimes: [[0, 'E6'], [4, 'B5']],
  },
];

// 把一個段落展開成逐小節的事件（拍為單位），相同和弦的底襯會合併成一段長音
export function buildSection(sec) {
  const mel = parseMelody(sec.melody), prog = sec.prog.split(/\s+/);
  const bars = prog.map((name, i) => {
    const ch = sec.chords[name], notes = [];
    const bass = [];
    if (sec.bassStyle === 'rf') { bass.push({ beat: 0, midi: midi(ch.bass[0]), dur: 2 }, { beat: 2, midi: midi(ch.bass[1]), dur: 2 }); }
    else bass.push({ beat: 0, midi: midi(ch.bass[0]), dur: 4 });
    const arp = [];
    if (sec.arp && ch.arp) {
      for (let k = 0; k * sec.arp.step < 4; k++) arp.push({ beat: k * sec.arp.step, midi: midi(ch.arp[sec.arp.pattern[k % sec.arp.pattern.length]]), dur: sec.arp.step * 1.6 });
    }
    return { chord: name, melody: mel[i].notes, bass, arp, pad: null, chimes: [] };
  });
  for (let i = 0; i < bars.length; i++) {                         // 底襯：連續相同和弦合併
    if (i > 0 && bars[i].chord === bars[i - 1].chord) continue;
    let n = 1; while (i + n < bars.length && bars[i + n].chord === bars[i].chord) n++;
    bars[i].pad = { tones: sec.chords[bars[i].chord].pad.map(midi), bars: n };
  }
  for (const [b, name] of sec.chimes) bars[b].chimes.push(midi(name));
  return { ...sec, bars, melBeats: mel.map((b) => b.beats) };
}

// ---- 對局專用曲目（和主選單分開）：節奏平穩、琶音輕，打牌時不搶戲 ----
export const GAME_SECTIONS = [
  { // 對弈：D 陽音階，古箏，穩穩地走
    name: '對弈', bpm: 80, pcs: 'DEGAB', lead: 'koto', level: 0.9,
    melody: 'A4:1 D5:1 E5:1 D5:1 | B4:2 A4:2 | G4:1 A4:1 B4:1 D5:1 | E5:3 r:1 | G5:1 E5:1 D5:1 B4:1 | D5:2 E5:2 | B4:1 A4:1 G4:1 A4:1 | D4:3 r:1 | D5:1 E5:1 G5:2 | A5:1 G5:1 E5:2 | D5:1 B4:1 D5:1 E5:1 | B4:3 r:1 | A4:1 B4:1 D5:2 | E5:1 D5:1 B4:2 | A4:1 G4:1 E4:1 G4:1 | D4:3 r:1',
    prog: 'D D G A G D E D D A D E A G E D',
    chords: {
      D: { bass: ['D2', 'A2'], pad: ['D3', 'A3', 'E4'], arp: ['D4', 'A4', 'E5', 'A4'] }, G: { bass: ['G2', 'D3'], pad: ['G3', 'D4', 'A4'], arp: ['G4', 'D5', 'A4', 'D5'] },
      A: { bass: ['A2', 'E3'], pad: ['A3', 'E4', 'B4'], arp: ['A3', 'E4', 'B4', 'E4'] }, E: { bass: ['E2', 'B2'], pad: ['E3', 'B3', 'G4'], arp: ['E4', 'B4', 'G4', 'B4'] },
    },
    bassStyle: 'rf', arp: { step: 1, pattern: [0, 1, 2, 1], vel: 0.22 }, chimes: [[0, 'D6']],
  },
  { // 流水：G 陽音階，細細的琶音
    name: '流水', bpm: 74, pcs: 'GACDE', lead: 'koto', level: 0.9,
    melody: 'G4:2 A4:2 | C5:1 D5:1 E5:2 | D5:2 C5:2 | A4:4 | C5:2 D5:2 | E5:1 G5:1 E5:2 | D5:1 C5:1 A4:2 | G4:4 | E5:2 G5:2 | D5:2 E5:1 D5:1 | C5:2 A4:2 | G4:3 r:1',
    prog: 'G C D A C G A G C D A G',
    chords: {
      G: { bass: ['G2', 'D3'], pad: ['G3', 'D4', 'A4'], arp: ['G3', 'D4', 'A4', 'D5'] }, C: { bass: ['C3', 'G3'], pad: ['C4', 'G4', 'D5'], arp: ['C4', 'G4', 'D5', 'G4'] },
      A: { bass: ['A2', 'E3'], pad: ['A3', 'E4', 'C5'], arp: ['A3', 'E4', 'C5', 'E4'] }, D: { bass: ['D3', 'A3'], pad: ['D3', 'A3', 'E4'], arp: ['D4', 'A4', 'E5', 'A4'] },
    },
    bassStyle: 'rf', arp: { step: 0.5, pattern: [0, 1, 2, 3, 2, 1, 2, 1], vel: 0.18 }, chimes: [[0, 'G5']],
  },
  { // 燈影：A 小調五聲，輕柔的長笛
    name: '燈影', bpm: 66, pcs: 'ACDEG', lead: 'flute', level: 0.6,
    melody: 'E5:2 D5:2 | C5:3 A4:1 | D5:2 E5:2 | A4:4 | C5:2 E5:2 | G5:2 E5:2 | D5:2 C5:2 | A4:4',
    prog: 'Am Am D Am Am E D Am',
    chords: {
      Am: { bass: ['A2'], pad: ['A3', 'E4', 'C5'], arp: ['A3', 'E4', 'C5', 'E4'] }, D: { bass: ['D3'], pad: ['D3', 'A3', 'E4'], arp: ['D4', 'A4', 'D5', 'A4'] },
      E: { bass: ['E2'], pad: ['E3', 'G3', 'D4'], arp: ['E4', 'G4', 'D5', 'G4'] },
    },
    bassStyle: 'r', arp: { step: 1, pattern: [0, 1, 2, 1], vel: 0.26 }, chimes: [[0, 'E6']],
  },
];

export const MENU_TRACKS = SECTIONS.map((s) => s.name);
export const GAME_TRACKS = GAME_SECTIONS.map((s) => s.name);

// 依目前場景與玩家的選曲，決定播哪幾首。choice：'loop'（循環）/ 'random'（隨機）/ 曲名（單曲循環）
export function programFor(scene, menuChoice, gameChoice) {
  const choice = scene === 'game' ? gameChoice : menuChoice, group = scene === 'game' ? GAME_TRACKS : MENU_TRACKS;
  if (choice === 'random') return { list: group, shuffle: true };
  if (MENU_TRACKS.includes(choice) || GAME_TRACKS.includes(choice)) return { list: [choice], shuffle: false };
  return { list: group, shuffle: false };
}
