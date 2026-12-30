// 音效與配樂：操作音效為木質、紙牌的輕柔聲音；背景音樂見 music.js
import { Music } from './music.js';
import { programFor } from './score.js';

const savedTrack = (k) => { try { return localStorage.getItem(k) || 'loop'; } catch { return 'loop'; } };
import { midi } from './score.js';

// 音量與開關記在這台裝置
const AUDIO_KEY = 'uno_audio_v1';
const savedAudio = () => { try { return JSON.parse(localStorage.getItem(AUDIO_KEY)) || {}; } catch { return {}; } };
const level = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(20, v)) : d);

export class SoundEngine {
  constructor() {
    this.ctx = null; this.music = null; this.sfxOut = null;
    this.voiceOut = null; this.voiceBuffers = new Map(); this.voiceLoad = null;
    const a = savedAudio();
    this._volume = level(a.sfx, 12); this._bgmVolume = level(a.bgm, 10); this.bgmEnabled = a.on !== false;
    this.scene = 'menu'; this.menuTrack = savedTrack('uno_track_menu'); this.gameTrack = savedTrack('uno_track_game');
  }
  get bgmVolume() { return this._bgmVolume; }
  set bgmVolume(v) { this._bgmVolume = v; this.applyMusicVolume(); this.saveAudio(); }
  get volume() { return this._volume; }
  set volume(v) { this._volume = v; this.saveAudio(); }
  saveAudio() { try { localStorage.setItem(AUDIO_KEY, JSON.stringify({ sfx: this._volume, bgm: this._bgmVolume, on: this.bgmEnabled })); } catch { /* 無儲存空間 */ } }
  get bgmTimer() { return this.music && this.music.timer; }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
        this.sfxOut = this.ctx.createGain(); this.sfxOut.connect(lp); lp.connect(this.ctx.destination);
        // 語音音效走獨立輸出，不會改動或中斷背景音樂的音量與播放。
        this.voiceOut = this.ctx.createGain(); this.voiceOut.connect(this.ctx.destination);
        this.music = new Music(this.ctx, this.ctx.destination);
        this.loadVoiceClips();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    if (this.bgmEnabled && this.music && !this.music.timer) this.startBGM();
  }
  applyMusicVolume() { if (this.music) this.music.setVolume(this.bgmEnabled ? Math.pow(this._bgmVolume / 20, 1.6) * 1.6 : 0); }
  startBGM() { if (!this.music) return; this.applyProgram(); this.applyMusicVolume(); this.music.start(); }
  // 主選單和對局用不同的曲子
  applyProgram() { if (this.music) this.music.setProgram(programFor(this.scene, this.menuTrack, this.gameTrack)); }
  setScene(scene) { if (scene !== this.scene) { this.scene = scene; this.applyProgram(); } }
  setTrack(kind, choice) {
    if (kind === 'game') this.gameTrack = choice; else this.menuTrack = choice;
    try { localStorage.setItem(kind === 'game' ? 'uno_track_game' : 'uno_track_menu', choice); } catch { /* 無儲存空間 */ }
    this.applyProgram();
  }
  stopBGM() { if (this.music) { this.music.setVolume(0); this.music.stop(); } }
  toggleBGM() {
    this.bgmEnabled = !this.bgmEnabled;
    this.saveAudio();
    if (this.bgmEnabled) { this.init(); this.startBGM(); } else this.stopBGM();
  }

  loadVoiceClips() {
    if (!this.ctx || this.voiceLoad) return this.voiceLoad;
    const clips = { nailong: 'audio/我是.mp3', reply: 'audio/我才是.mp3', train: 'audio/菜就多練.mp3', liuqi: 'audio/柳琪.mp3', eight: 'audio/總共八坪.mp3' };
    this.voicePaths = clips;
    this.voiceLoad = Promise.all(Object.entries(clips).map(async ([name, path]) => {
      const response = await fetch(new URL(path, document.baseURI));
      if (!response.ok) throw new Error(`音效載入失敗：${path}`);
      const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
      this.voiceBuffers.set(name, buffer);
    })).catch((e) => { console.warn(e); this.voiceLoad = null; });
    return this.voiceLoad;
  }

  async playVoice(name, rate = 1, pan = 0) {
    this.init();
    if (!this.ctx || !this.voiceOut || this.volume <= 0) return;
    if (!this.voiceBuffers.has(name)) await this.loadVoiceClips();
    const buffer = this.voiceBuffers.get(name);
    if (!buffer) { this.playVoiceElement(name); return; }          // 解碼失敗的備用播放方式
    if (this.ctx.state !== 'running') return;
    this.voiceOut.gain.setTargetAtTime(Math.pow(this.volume / 20, 1.3) * 0.9, this.ctx.currentTime, 0.015);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    if (rate !== 1) source.playbackRate.value = rate;
    if (pan !== 0 && this.ctx.createStereoPanner) {                       // 多人一起喊：每個人在左 / 中 / 右不同位置
      const panner = this.ctx.createStereoPanner(); panner.pan.value = pan;
      source.connect(panner); panner.connect(this.voiceOut);
    } else source.connect(this.voiceOut);
    source.start();
  }

  playVoiceElement(name) {
    const path = this.voicePaths && this.voicePaths[name];
    if (!path || typeof Audio === 'undefined') return;
    const el = new Audio(path);
    el.volume = Math.min(1, Math.pow(this.volume / 20, 1.3) * 0.9);
    const p = el.play();
    if (p && p.catch) p.catch((e) => console.warn(e));
  }

  // ---- 操作音效 ----
  tone(type, f0, f1, dur, vol, t = 0) {
    const c = this.ctx, now = c.currentTime + t, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, now); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, now + dur);
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(vol, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(this.sfxOut); o.start(now); o.stop(now + dur + 0.02);
  }
  burst(freq, q, dur, vol, sweepTo = null, t = 0, hp = false) {
    const c = this.ctx, now = c.currentTime + t, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.music.noise(); n.loop = true; f.type = hp ? 'highpass' : 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, now);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(vol, now + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    n.connect(f); f.connect(g); g.connect(this.sfxOut); n.start(now, Math.random()); n.stop(now + dur + 0.02);
  }
  play(type) {
    this.init();
    if (!this.ctx || !this.music || this.volume <= 0) return;
    this.sfxOut.gain.value = Math.pow(this.volume / 20, 1.3) * 0.9;
    const v = 0.5;
    if (type === 'click') { this.burst(1700, 3, 0.03, v * 0.7); this.tone('sine', 700, 420, 0.05, v * 0.4); }
    else if (type === 'select') this.tone('sine', 560, 760, 0.06, v * 0.4);
    else if (type === 'play') { this.burst(1100, 0.8, 0.09, v * 0.6, 500, 0, true); this.tone('sine', 210, 110, 0.09, v * 0.55); }
    else if (type === 'draw') this.burst(700, 1.2, 0.13, v * 0.75, 2400);
    else if (type === 'uno') { this.tone('sine', 140, 58, 0.4, v * 1.1); this.burst(300, 0.7, 0.18, v * 0.5, 120); this.music.koto(midi('D5'), this.ctx.currentTime + 0.05, 0.4, 0.7, { dest: this.sfxOut }); }
    else if (type === 'error') { this.tone('sine', 330, 300, 0.1, v * 0.5); this.tone('sine', 262, 236, 0.14, v * 0.5, 0.1); }
    else if (type === 'win') {
      const t0 = this.ctx.currentTime + 0.02;
      ['D5', 'E5', 'G5', 'A5', 'B5', 'D6'].forEach((n, i) => this.music.koto(midi(n), t0 + i * 0.09, 0.5, 0.75, { dest: this.sfxOut }));
      this.music.chime(midi('D6'), t0 + 0.6, 0.9, this.sfxOut);
    }
    else if (type === 'emote') { this.tone('sine', 660, 880, 0.07, v * 0.4); this.tone('sine', 880, 990, 0.06, v * 0.3, 0.06); }
    else if (type === 'nailong') { this.tone('sine', 660, 660, 0.12, v * 0.45); this.tone('sine', 880, 880, 0.14, v * 0.45, 0.09); }
    else if (type === 'rev') { this.burst(400, 1, 0.38, v * 0.5, 2600); this.tone('triangle', 330, 660, 0.2, v * 0.45, 0.05); this.tone('triangle', 495, 990, 0.22, v * 0.4, 0.17); }   // 迴轉：掃過桌面
    else if (type === 'wild') { [392, 494, 587, 784].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.24, v * 0.42, i * 0.07)); this.burst(2400, 2, 0.12, v * 0.25, 5000, 0.2, true); }   // 變色：往上的琴音
    else if (type === 'heart') { this.tone('sine', 72, 46, 0.16, v * 1.0); this.tone('sine', 62, 40, 0.2, v * 0.9, 0.17); }   // 有人剩 1～2 張：心跳
    else if (type === 'atk2') { this.burst(900, 1, 0.2, v * 0.45, 320); this.tone('sine', 170, 90, 0.18, v * 0.6, 0.06); }      // 打出 +2：揮出去的氣勢
    else if (type === 'atk4') { this.burst(1300, 1, 0.3, v * 0.55, 220); this.tone('sine', 130, 60, 0.28, v * 0.75, 0.05); this.tone('triangle', 220, 90, 0.2, v * 0.4, 0.05); }
    else if (type === 'hit2') {          // 吃下 +2：兩下重擊（對應抽牌動畫 260ms 飛行 + 90ms 間隔）
      [0.26, 0.35].forEach((t, i) => { this.tone('sine', 150, 55, 0.2, v * (1 + 0.1 * i), t); this.burst(260, 0.8, 0.1, v * 0.6, 110, t); });
    }
    else if (type === 'hit4') {          // 吃下 +4（或疊加後 4 張以上）：太鼓般的連續重擊，最後加上低頻轟鳴
      [0.26, 0.35, 0.44, 0.53].forEach((t, i) => { this.tone('sine', 120 - i * 8, 40, 0.3, v * (1.1 + 0.1 * i), t); this.tone('triangle', 200, 70, 0.18, v * 0.5, t); this.burst(200, 0.7, 0.14, v * 0.7, 80, t); });
      this.burst(1800, 0.6, 0.25, v * 0.6, 300, 0.53, true); this.tone('sawtooth', 70, 35, 0.7, v * 0.35, 0.53);
    }
    else if (type === 'turn') { this.tone('sine', 784, 784, 0.14, v * 0.6); this.tone('sine', 1175, 1175, 0.22, v * 0.6, 0.13); }   // 輪到你
    else if (type === 'dragon') { this.tone('triangle', 880, 880, 0.14, v * 0.45); this.tone('triangle', 1320, 1320, 0.16, v * 0.45, 0.08); }
  }
}
export const sfx = new SoundEngine();
