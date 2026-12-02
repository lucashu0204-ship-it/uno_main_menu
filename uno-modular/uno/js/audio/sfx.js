// 音效與古箏 BGM（Web Audio）

export class SoundEngine {
  constructor() {
    this.ctx = null; this.volume = 12; this.bgmVolume = 8;
    this.bgmEnabled = true; this.bgmTimer = null;
    this.bgmSectionIdx = 0; this.bgmStep = 0;
  }
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    if (this.bgmEnabled && !this.bgmTimer && this.ctx) this.startBGM();
  }
  startBGM() {
    if (this.bgmTimer) return;
    const sections = [
      [ { f: 293.66, d: 1.5, bass: 146.83 }, { f: 311.13, d: 1.0 }, { f: 392.00, d: 1.5, bass: 196.00 }, { f: 440.00, d: 1.0 }, { f: 523.25, d: 1.8, bass: 220.00 }, { f: 440.00, d: 1.0 }, { f: 392.00, d: 1.4, bass: 196.00 }, { f: 0, d: 0.6 }, { f: 311.13, d: 1.2, bass: 155.56 }, { f: 293.66, d: 1.6 }, { f: 261.63, d: 1.2, bass: 130.81 }, { f: 293.66, d: 2.2, bass: 146.83 } ],
      [ { f: 587.33, d: 1.4, bass: 146.83 }, { f: 622.25, d: 1.0 }, { f: 587.33, d: 1.0 }, { f: 440.00, d: 1.6, bass: 220.00 }, { f: 392.00, d: 1.2 }, { f: 440.00, d: 1.2, bass: 196.00 }, { f: 587.33, d: 1.6 }, { f: 783.99, d: 1.8, bass: 196.00 }, { f: 622.25, d: 1.0 }, { f: 587.33, d: 1.4, bass: 146.83 }, { f: 440.00, d: 1.8, bass: 220.00 }, { f: 0, d: 0.8 } ],
      [ { f: 392.00, d: 0.9, bass: 196.00 }, { f: 440.00, d: 0.9 }, { f: 466.16, d: 1.1 }, { f: 587.33, d: 1.2, bass: 146.83 }, { f: 466.16, d: 0.9 }, { f: 440.00, d: 0.9 }, { f: 392.00, d: 1.2, bass: 196.00 }, { f: 311.13, d: 0.9 }, { f: 392.00, d: 0.9 }, { f: 440.00, d: 1.3, bass: 220.00 }, { f: 587.33, d: 1.1 }, { f: 440.00, d: 1.6, bass: 146.83 } ],
      [ { f: 440.00, d: 1.6, bass: 220.00 }, { f: 392.00, d: 1.2 }, { f: 311.13, d: 1.4, bass: 155.56 }, { f: 293.66, d: 1.2 }, { f: 220.00, d: 1.6, bass: 146.83 }, { f: 293.66, d: 1.2 }, { f: 392.00, d: 1.4, bass: 196.00 }, { f: 311.13, d: 1.2 }, { f: 293.66, d: 2.0, bass: 146.83 }, { f: 0, d: 1.2 } ]
    ];
    const scheduleNext = () => {
      if (!this.bgmEnabled) { this.bgmTimer = null; return; }
      const currentSection = sections[this.bgmSectionIdx];
      const note = currentSection[this.bgmStep];
      this.bgmStep++;
      if (this.bgmStep >= currentSection.length) {
        this.bgmStep = 0;
        this.bgmSectionIdx = (this.bgmSectionIdx + 1) % sections.length;
      }
      if (this.ctx && this.ctx.state === "running" && this.bgmVolume > 0) {
        const vol = (this.bgmVolume / 20) * 0.14;
        if (note.f > 0) this.pluckKoto(note.f, note.d * 0.72, vol);
        if (note.bass) this.pluckKoto(note.bass, note.d * 1.05, vol * 0.7);
      }
      this.bgmTimer = setTimeout(scheduleNext, note.d * 460);
    };
    scheduleNext();
  }
  stopBGM() { if (this.bgmTimer) { clearTimeout(this.bgmTimer); this.bgmTimer = null; } }
  toggleBGM() {
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmEnabled) { this.init(); this.startBGM(); } else this.stopBGM();
  }
  pluckKoto(freq, dur, vol) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.996, now + dur);
    harm.type = "sine";
    harm.frequency.setValueAtTime(freq * 2, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(freq * 4.5, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.24, now);
    osc.connect(filter); harm.connect(harmGain); harmGain.connect(filter);
    filter.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); harm.start(now);
    osc.stop(now + dur + 0.05); harm.stop(now + dur + 0.05);
  }
  play(type) {
    this.init();
    if (!this.ctx || this.volume <= 0) return;
    const now = this.ctx.currentTime;
    const vol = (this.volume / 20) * 0.35;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain); gain.connect(this.ctx.destination);
    if (type === "click") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
      gain.gain.setValueAtTime(vol * 0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.start(now); osc.stop(now + 0.055);
    } else if (type === "select") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.05);
      gain.gain.setValueAtTime(vol * 0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now); osc.stop(now + 0.05);
    } else if (type === "play") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now); osc.stop(now + 0.09);
    } else if (type === "draw") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.08);
      gain.gain.setValueAtTime(vol * 0.8, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now); osc.stop(now + 0.08);
    } else if (type === "uno") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.35);
      gain.gain.setValueAtTime(vol * 1.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now); osc.stop(now + 0.35);
    } else if (type === "error") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(100, now + 0.16);
      gain.gain.setValueAtTime(vol * 0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now); osc.stop(now + 0.16);
    } else if (type === "win") {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(freq, now + i * 0.1);
        g.gain.setValueAtTime(vol * 0.8, now + i * 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.8);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(now + i * 0.1); o.stop(now + i * 0.1 + 0.8);
      });
    } else if (type === "emote") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.07);
      gain.gain.setValueAtTime(vol * 0.85, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now); osc.stop(now + 0.07);
    } else if (type === "nailong") {
      [660, 880].forEach((freq, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(freq, now + idx * 0.09);
        g.gain.setValueAtTime(vol * 0.75, now + idx * 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.14);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(now + idx * 0.09); o.stop(now + idx * 0.09 + 0.14);
      });
    } else if (type === "dragon") {
      [880, 1320].forEach((freq, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(freq, now + idx * 0.08);
        g.gain.setValueAtTime(vol * 0.85, now + idx * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.16);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(now + idx * 0.08); o.stop(now + idx * 0.08 + 0.16);
      });
    }
  }
}
export const sfx = new SoundEngine();
