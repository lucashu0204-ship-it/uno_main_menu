// WebSocket 連線封裝：同源 /ws（Render 上網頁與伺服器同一個網址），可用 window.UNO_SERVER 覆寫
export class NetClient {
  constructor(onMessage, onClose, _opts) { this.onMessage = onMessage; this.onClose = onClose; this.ws = null; }

  connect() {
    return new Promise((resolve, reject) => {
      if (location.protocol === 'file:' && !window.UNO_SERVER) return reject(new Error('多人模式需從伺服器網址開啟遊戲'));
      const url = window.UNO_SERVER || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
      const ws = (this.ws = new WebSocket(url));
      const timer = setTimeout(() => { reject(new Error('連線逾時，請稍後再試')); ws.close(); }, 70000); // 免費方案休眠喚醒約需 1 分鐘
      ws.onopen = () => { clearTimeout(timer); resolve(); };
      ws.onerror = () => { clearTimeout(timer); reject(new Error('無法連線到伺服器')); };
      ws.onmessage = (e) => { try { this.onMessage(JSON.parse(e.data)); } catch { /* 忽略壞訊息 */ } };
      ws.onclose = () => this.onClose();
    });
  }

  isOpen() { return !!this.ws && this.ws.readyState === 1; }
  send(obj) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj)); }
  close() { if (this.ws) { this.ws.onclose = null; this.ws.close(); } }
}
