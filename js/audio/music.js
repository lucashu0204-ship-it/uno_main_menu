// 配樂引擎：Karplus-Strong 古箏、尺八風長笛、柔和底襯、鐘聲，加上殘響。
// 用音訊時鐘預排音符（不靠 setTimeout），所以節奏穩定，分頁卡頓也不會亂掉。
import { GAME_SECTIONS, MENU_TRACKS, SECTIONS, buildSection, hz, midi } from './score.js';

const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 合成殘響用的脈衝響應（約 2.6 秒、偏暗）
function makeIR(ctx, dur = 2.6) {
  const sr = ctx.sampleRate, len = Math.floor(sr * dur), buf = ctx.createBuffer(2, len, sr), r = mulberry(7), pre = Math.floor(sr * 0.022);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let y = 0;
    for (let i = pre; i < len; i++) { y = y * 0.55 + (r() * 2 - 1) * 0.45; d[i] = y * Math.pow(1 - (i - pre) / (len - pre), 2.8); }
  }
  return buf;
}

// Karplus-Strong 撥弦：一條延遲線 + 平均濾波，音高由播放速度精準校正
function makeKoto(ctx, m, r) {
  // 就地更新的平均濾波等於延遲 N - 0.5 個取樣，所以實際音高是 sr / (N - 0.5)（再用播放速度精準校正）
  const sr = ctx.sampleRate, f = hz(m), N = Math.max(3, Math.round(sr / f + 0.5)), fGen = sr / (N - 0.5);
  const tau = f < 150 ? 1.15 : f < 420 ? 0.8 : 0.5;               // 低音餘韻長、高音短
  const len = Math.floor(sr * Math.min(3.4, tau * 5)), buf = ctx.createBuffer(1, len, sr), out = buf.getChannelData(0), line = new Float32Array(N);
  let prev = 0, mean = 0;
  for (let i = 0; i < N; i++) { prev = prev * 0.66 + (r() * 2 - 1) * 0.34; line[i] = prev; mean += prev; }
  mean /= N; for (let i = 0; i < N; i++) line[i] -= mean;          // 去直流
  const rho = Math.exp(-1 / (fGen * tau)); let idx = 0, peak = 0;
  for (let i = 0; i < len; i++) { const cur = line[idx], nxt = line[(idx + 1) % N]; out[i] = cur; line[idx] = (cur + nxt) * 0.5 * rho; idx = (idx + 1) % N; peak = Math.max(peak, Math.abs(cur)); }
  const k = peak > 0 ? 0.9 / peak : 1, fadeIn = Math.floor(sr * 0.006), fadeOut = Math.floor(sr * 0.12);
  for (let i = 0; i < len; i++) { let g = k; if (i < fadeIn) g *= i / fadeIn; if (i > len - fadeOut) g *= (len - i) / fadeOut; out[i] *= g; }
  return { buf, f: fGen };
}

export class Music {
  constructor(ctx, dest) {
    const c = (this.ctx = ctx);
    this.input = c.createGain();
    const master = c.createGain(); master.gain.value = 0.74;
    const dry = c.createGain(); dry.gain.value = 0.78;
    const pre = c.createBiquadFilter(); pre.type = 'lowpass'; pre.frequency.value = 3200;
    const verb = c.createConvolver(); verb.buffer = makeIR(c);
    const wet = c.createGain(); wet.gain.value = 0.4;
    const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 4600;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = 0.012; comp.release.value = 0.35;
    this.out = c.createGain(); this.out.gain.value = 0;
    this.input.connect(dry); dry.connect(master); this.input.connect(pre); pre.connect(verb); verb.connect(wet); wet.connect(master);
    master.connect(tone); tone.connect(comp); comp.connect(this.out); this.out.connect(dest);
    this.cache = new Map(); this.r = mulberry(20260); this.rnd = Math.random;
    this.tracks = Object.fromEntries([...SECTIONS, ...GAME_SECTIONS].map((s) => [s.name, buildSection(s)]));
    this.list = MENU_TRACKS; this.shuffle = false; this.pos = 0; this.programKey = '';
    this.bar = 0; this.nextT = 0; this.timer = null;
  }

  setVolume(v) { this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08); }

  getKoto(m) { let e = this.cache.get(m); if (!e) { e = makeKoto(this.ctx, m, this.r); this.cache.set(m, e); } return e; }
  noise() {
    if (!this._noise) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0), r = mulberry(99); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; this._noise = b; }
    return this._noise;
  }
  pan(p) { const c = this.ctx; if (!c.createStereoPanner) return null; const n = c.createStereoPanner(); n.pan.value = Math.max(-0.7, Math.min(0.7, p)); return n; }

  // ---- 樂器 ----
  koto(m, t, dur, vel, { bend = false, pan = 0, dest = null } = {}) {
    const c = this.ctx, e = this.getKoto(m), src = c.createBufferSource(), rate = hz(m) / e.f;
    src.buffer = e.buf;
    if (bend) { src.playbackRate.setValueAtTime(rate * 1.0595, t); src.playbackRate.exponentialRampToValueAtTime(rate, t + 0.09); } else src.playbackRate.value = rate;
    const g = c.createGain(), v = vel * 0.45, hold = t + Math.max(dur, 0.35), end = hold + 0.9;
    g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, hold); g.gain.exponentialRampToValueAtTime(0.0008, end);
    const p = this.pan(pan); src.connect(g); if (p) { g.connect(p); p.connect(dest || this.input); } else g.connect(dest || this.input);
    src.start(t); src.stop(end + 0.05);
  }

  flute(m, t, dur, vel) {
    const c = this.ctx, f = hz(m), atk = 0.24, rel = 0.55, end = t + dur, v = vel * 0.14;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + atk);
    g.gain.setValueAtTime(v, Math.max(t + atk + 0.01, end - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(2600, f * 4); lp.Q.value = 0.5;
    const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; const g2 = c.createGain(); g2.gain.value = 0.16;
    const lfo = c.createOscillator(); lfo.frequency.value = 5.1; const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(7, t + 0.7);
    lfo.connect(lg); lg.connect(o1.detune); lg.connect(o2.detune);
    const n = c.createBufferSource(); n.buffer = this.noise(); n.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 1.4; const ng = c.createGain(); ng.gain.value = 0.1;
    o1.connect(lp); o2.connect(g2); g2.connect(lp); n.connect(bp); bp.connect(ng); ng.connect(lp); lp.connect(g);
    const p = this.pan(-0.12); if (p) { g.connect(p); p.connect(this.input); } else g.connect(this.input);
    const stop = end + rel + 0.1; o1.start(t); o2.start(t); lfo.start(t); n.start(t);
    o1.stop(stop); o2.stop(stop); lfo.stop(stop); n.stop(stop);
  }

  pad(tones, t, dur, vel) {
    const c = this.ctx, atk = 1.4, rel = 1.8, end = t + dur;
    for (const m of tones) {
      const f = hz(m), g = c.createGain(), v = vel * 0.044;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.setValueAtTime(v, Math.max(t + atk + 0.01, end)); g.gain.linearRampToValueAtTime(0.0001, end + rel);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      const a = c.createOscillator(); a.type = 'sine'; a.frequency.value = f;
      const b = c.createOscillator(); b.type = 'triangle'; b.frequency.value = f; b.detune.value = 5; const gb = c.createGain(); gb.gain.value = 0.35;
      a.connect(lp); b.connect(gb); gb.connect(lp); lp.connect(g); g.connect(this.input);
      a.start(t); b.start(t); a.stop(end + rel + 0.1); b.stop(end + rel + 0.1);
    }
  }

  chime(m, t, vel, dest = null) {
    const c = this.ctx, f = hz(m), pan = this.pan((this.rnd() - 0.5) * 0.8);
    [[1, 1, 3.2], [2.756, 0.32, 2.0], [5.404, 0.1, 1.1]].forEach(([ratio, amp, dec]) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * ratio;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * amp * 0.04, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g); if (pan) { g.connect(pan); } else g.connect(dest || this.input); o.start(t); o.stop(t + dec + 0.05);
    });
    if (pan) pan.connect(dest || this.input);
  }

  // ---- 排程 ----
  // 換播放清單：已排好的小節照播完，下一個小節起接新曲
  setProgram({ list, shuffle }) {
    const key = `${list.join(',')}|${shuffle}`;
    if (key === this.programKey) return;
    this.programKey = key; this.list = list; this.shuffle = shuffle; this.bar = 0;
    this.pos = shuffle ? Math.floor(this.rnd() * list.length) : 0;
  }
  currentTrack() { return this.list[this.pos]; }

  scheduleBar(S, bi, t0) {
    const B = S.bars[bi], spb = 60 / S.bpm, j = () => this.rnd() * 0.012, vj = () => (0.92 + this.rnd() * 0.16) * S.level;   // level：各段落音量拉齊
    for (const n of B.melody) {
      const t = t0 + n.beat * spb + j();
      if (S.lead === 'flute') this.flute(n.midi, t, n.dur * spb * 0.98, 0.9 * vj());
      else this.koto(n.midi, t, n.dur * spb, 0.85 * vj(), { bend: n.bend, pan: (n.midi - 70) * 0.02 });
    }
    for (const n of B.bass) this.koto(n.midi, t0 + n.beat * spb, n.dur * spb, 0.6 * vj(), { pan: -0.15 });
    B.arp.forEach((n, i) => this.koto(n.midi, t0 + n.beat * spb + j(), n.dur * spb, S.arp.vel * vj(), { pan: i % 2 ? 0.2 : -0.2 }));
    if (B.pad) this.pad(B.pad.tones, t0, B.pad.bars * 4 * spb, 0.9 * S.level);
    for (const m of B.chimes) this.chime(m, t0 + 0.02, 0.9 * S.level);
  }

  pump() {
    const c = this.ctx; if (c.state !== 'running') return;
    if (this.nextT < c.currentTime - 0.1) this.nextT = c.currentTime + 0.1;       // 分頁被凍結後回來，不要一次補放
    while (this.nextT < c.currentTime + 0.9) {
      const S = this.tracks[this.list[this.pos]];
      this.scheduleBar(S, this.bar, this.nextT);
      this.nextT += (4 * 60) / S.bpm;
      if (++this.bar >= S.bars.length) {                       // 換下一首：隨機時不連播同一首
        this.bar = 0;
        const n = this.list.length;
        this.pos = this.shuffle && n > 1 ? (this.pos + 1 + Math.floor(this.rnd() * (n - 1))) % n : (this.pos + 1) % n;
      }
    }
  }
  start() { if (this.timer) return; this.nextT = this.ctx.currentTime + 0.3; this.timer = setInterval(() => this.pump(), 160); this.pump(); }
  stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
}
export { midi, hz };
