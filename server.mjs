// node server.mjs يوزر_صاحب_البث
import http from 'http';
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';

const dir = path.dirname(fileURLToPath(import.meta.url));
const user = (process.argv[2] || process.env.TIKTOK_USER || '').replace(/^@/, '');
if (!user) { console.log('اكتب يوزر البث: node server.mjs username'); process.exit(1); }

const PORT = process.env.PORT || 3000;
const clients = new Set();
let status = 'connecting';
const send = o => { const d = 'data: ' + JSON.stringify(o) + '\n\n'; clients.forEach(c => c.write(d)); };

http.createServer((q, r) => {
  if (q.url === '/events') {
    r.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    r.write('data: ' + JSON.stringify({ type: 'status', s: status }) + '\n\n');
    clients.add(r); q.on('close', () => clients.delete(r)); return;
  }
  r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  r.end(fs.readFileSync(path.join(dir, 'index.html')));
}).listen(PORT, () => console.log('افتح: http://localhost:' + PORT));

let conn = null, waiting = false;
function retry() {
  if (waiting) return;
  waiting = true; status = 'connecting'; send({ type: 'status', s: status });
  setTimeout(() => { waiting = false; start(); }, 5000);
}
async function start() {
  try {
    conn = new TikTokLiveConnection(user, process.env.SIGN_API_KEY ? { signApiKey: process.env.SIGN_API_KEY } : {});
    conn.on(WebcastEvent.CHAT ?? 'chat', d => send({ type: 'chat', u: d.user?.uniqueId ?? d.uniqueId, t: d.comment }));
    conn.on(ControlEvent.DISCONNECTED ?? 'disconnected', retry);
    await conn.connect();
    status = 'connected'; send({ type: 'status', s: status });
    console.log('اتصل بالبث: @' + user);
  } catch (e) {
    console.log('تعذر الاتصال (هل البث شغال؟):', e.message || e);
    retry();
  }
}
start();
