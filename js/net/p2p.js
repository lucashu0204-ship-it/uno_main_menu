// 無伺服器多人：房主的瀏覽器執行房間邏輯（Room），朋友透過 WebRTC 直連房主。
// 只有「配對」會用到 PeerJS 的免費公用服務（交換連線資訊），對戰資料不經過任何伺服器。
// 介面與 NetClient 相同：connect() / send(obj) / close()
import { createHub } from '../../server/protocol.js';

const PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX = 'uno-washi-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const randomCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
const asText = (d) => (typeof d === 'string' ? d : JSON.stringify(d));

function loadPeerJS() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = PEERJS_URL; s.async = true;
    s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('連線元件載入失敗')));
    s.onerror = () => reject(new Error('無法載入連線元件，請確認網路'));
    document.head.appendChild(s);
  });
}

export class P2PClient {
  constructor(onMessage, onClose, { host = false, code = '' } = {}) {
    this.onMessage = onMessage; this.onClose = onClose;
    this.host = host; this.code = String(code).toUpperCase();
    this.peer = null; this.dc = null; this.local = null; this.closed = false;
  }

  async connect() {
    if (!this.host && !/^[A-Z]{4}$/.test(this.code)) throw new Error('房間代碼格式錯誤（4 個英文字母）');
    const Peer = await loadPeerJS();
    return this.host ? this.startHost(Peer) : this.startGuest(Peer);
  }

  startHost(Peer) {
    return new Promise((resolve, reject) => {
      let tries = 0, opened = false;
      const timer = setTimeout(() => { reject(new Error('配對服務連線逾時')); this.close(); }, 20000);
      const attempt = () => {
        const code = randomCode();
        const peer = (this.peer = new Peer(PREFIX + code));
        peer.on('open', () => { opened = true; clearTimeout(timer); this.hostReady(peer, code); resolve(); });
        peer.on('error', (e) => {
          if (opened) return;                                        // 開房後的零星錯誤不影響已建立的連線
          if (e.type === 'unavailable-id' && ++tries < 6) { peer.destroy(); return attempt(); }
          clearTimeout(timer); reject(new Error('無法連上配對服務')); peer.destroy();
        });
      };
      attempt();
    });
  }

  hostReady(peer, code) {
    const hub = (this.hub = createHub(window.__UNO_ROOM_OPTS || {}, { codeFn: () => code }));   // this.hub 供測試檢查伺服器端狀態
    this.local = hub.connect((s) => setTimeout(() => { try { this.onMessage(JSON.parse(s)); } catch { /* 忽略 */ } }, 0));
    peer.on('connection', (dc) => {
      let conn = null;
      dc.on('open', () => { conn = hub.connect((s) => { try { dc.send(s); } catch { /* 已斷線 */ } }); });
      dc.on('data', (d) => { if (conn) conn.message(asText(d)); });
      dc.on('close', () => { if (conn) conn.close(); conn = null; });
      dc.on('error', () => { if (conn) conn.close(); conn = null; });
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* 忽略 */ } });
  }

  startGuest(Peer) {
    return new Promise((resolve, reject) => {
      let opened = false;
      const peer = (this.peer = new Peer());
      const fail = (msg) => { clearTimeout(timer); reject(new Error(msg)); this.close(); };
      const timer = setTimeout(() => fail('連線逾時，請確認房間代碼與網路'), 20000);
      peer.on('error', (e) => {
        if (e.type === 'peer-unavailable') fail('找不到房間');
        else if (!opened) fail('無法連上配對服務');
      });
      peer.on('open', () => {
        const dc = (this.dc = peer.connect(PREFIX + this.code, { reliable: true }));
        dc.on('open', () => { opened = true; clearTimeout(timer); resolve(); });
        dc.on('data', (d) => { try { this.onMessage(JSON.parse(asText(d))); } catch { /* 忽略 */ } });
        dc.on('close', () => { if (!this.closed) this.onClose(); });
      });
    });
  }

  isOpen() { return this.host ? !!this.local : !!(this.dc && this.dc.open); }

  send(obj) {
    const s = JSON.stringify(obj);
    if (this.host) { if (this.local) this.local.message(s); }
    else if (this.dc) { try { this.dc.send(s); } catch { /* 尚未連線 */ } }
  }

  close() {
    this.closed = true;
    if (this.local) { this.local.close(); this.local = null; }
    if (this.peer) { try { this.peer.destroy(); } catch { /* 忽略 */ } this.peer = null; }
  }
}
