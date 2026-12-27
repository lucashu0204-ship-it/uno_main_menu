// Render 入口：同一個服務同時提供靜態網頁（/）與 WebSocket（/ws）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createHub } from './protocol.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.PORT || 3000;
const MIME = { '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const PUBLIC = [/^\/server\/(Room|protocol)\.js$/, /^\/assets\/[\w.-]+\.jpg$/, /^\/sw\.js$/, /^\/manifest\.json$/, /^\/icons\/[\w.-]+\.png$/, /^\/$/, /^\/index\.html$/, /^\/css\/[\w.-]+$/, /^\/js\/[\w./-]+\.js$/, /^\/audio\/[^/]+\.mp3$/];

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/healthz') { res.writeHead(200); return res.end('ok'); }
  if (!PUBLIC.some((re) => re.test(url)) || url.includes('..')) { res.writeHead(404); return res.end('not found'); }
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.png' ? 'public, max-age=86400' : 'no-cache' });
    res.end(buf);
  });
});

const hub = createHub();
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  const conn = hub.connect((s) => { if (ws.readyState === 1) ws.send(s); });
  ws.on('message', (raw) => conn.message(raw));
  ws.on('close', () => conn.close());
});

// Render 的代理會斷開閒置連線，定期 ping 保持連線並清掉死連線
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); }
}, 25000);

server.listen(PORT, () => console.log(`UNO server on :${PORT}`));
