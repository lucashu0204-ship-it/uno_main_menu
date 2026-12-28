// 訊息分派：與傳輸層（ws）無關，index.js 與測試都透過它操作房間
import { Room } from './Room.js';

export function createHub(roomOpts = {}, { codeFn = null } = {}) {   // codeFn：P2P 房主指定房間代碼
  const rooms = new Map();    // code -> Room
  const clients = new Map();  // clientId -> { sendRaw, room }
  const send = (id, msg) => { const c = clients.get(id); if (c) c.sendRaw(JSON.stringify(msg)); };
  const newCode = codeFn || (() => {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    for (;;) {
      const c = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('');
      if (!rooms.has(c)) return c;
    }
  });

  function connect(sendRaw) {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
    const me = { sendRaw, room: null };
    clients.set(id, me);
    return {
      message(raw) {
        let m; try { m = JSON.parse(raw); } catch { return; }
        if (!m || typeof m.t !== 'string') return;
        const room = me.room;
        switch (m.t) {
          case 'create': case 'join': {
            if (room) return;
            let r;
            if (m.t === 'create') {
              const code = newCode(); r = new Room(code, send, roomOpts);
              r.onClose = () => rooms.delete(code); rooms.set(code, r);
            } else {
              r = rooms.get(String(m.code || '').toUpperCase());
              if (!r) return send(id, { t: 'error', msg: '找不到房間' });
            }
            me.room = r; r.join(id, m.name, m.title, m.avatar, m.frame);
            if (r.seatOf(id) < 0) me.room = null;
            break;
          }
          case 'rejoin': {                       // 斷線重連：用 join 時拿到的 token 取回原座位
            if (room) return;
            const r = rooms.get(String(m.code || '').toUpperCase());
            if (!r) return send(id, { t: 'error', code: 'rejoin', msg: '無法重連：房間已關閉' });
            me.room = r; r.rejoin(id, String(m.token || ''));
            if (r.seatOf(id) < 0) me.room = null;
            break;
          }
          case 'next': room?.skipWait(id); break;       // 連續對戰：房主跳過場間倒數
          case 'start': room?.start(id); break;
          case 'play': if (Number.isInteger(m.idx)) room?.play(id, m.idx, m.color, m.target); break;
          case 'jump': if (Number.isInteger(m.idx)) room?.jump(id, m.idx, m.target); break;   // 搶出
          case 'draw': room?.draw(id); break;
          case 'uno': room?.uno(id); break;
          case 'emote': room?.emote(id, m.id); break;
          case 'throw': room?.throwItem(id, m.to, m.item); break;
          case 'ping': send(id, { t: 'pong', at: Number(m.at) || 0 }); break;
          case 'back': room?.back(id); break;
          case 'settings': room?.setSettings(id, m); break;
          case 'kick': if (Number.isInteger(m.seat)) room?.kick(id, m.seat); break;
          case 'leave': room?.leave(id); me.room = null; break;
        }
      },
      close() { me.room?.disconnect(id); clients.delete(id); },
    };
  }
  return { connect, rooms, clients };
}
