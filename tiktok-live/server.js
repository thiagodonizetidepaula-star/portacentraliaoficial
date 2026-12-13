// Ponte TikTok LIVE -> escritório do Jarvis.
// Escuta a live de um usuário do TikTok e repassa os eventos (presente, curtida,
// entrada, seguir, compartilhar) para a página do escritório via Server-Sent Events.
import http from 'node:http';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';

const PORT = process.env.PORT || 10000;
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://jarvis-executive-office.onrender.com').split(',').map(s => s.trim()).filter(Boolean);
const rooms = new Map();

const cleanUser = u => String(u || '').trim().replace(/^https?:\/\/(www\.)?tiktok\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0].toLowerCase();
const validUser = u => /^[a-z0-9._]{2,24}$/.test(u);
const who = d => ({ id: d?.user?.uniqueId || '', name: (d?.user?.nickname || d?.user?.uniqueId || '').slice(0, 40) });

function send(room, type, payload) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of room.clients) res.write(msg);
}
function setStatus(room, status) { room.status = status; send(room, 'status', { status }); console.log(`[${room.user}] ${status}`); }

function start(room) {
  const conn = new TikTokLiveConnection(room.user, { signApiKey: process.env.SIGN_API_KEY || undefined, enableExtendedGiftInfo: false });
  room.conn = conn;
  conn.on(WebcastEvent.MEMBER, d => send(room, 'member', who(d)));
  conn.on(WebcastEvent.GIFT, d => {
    if (d?.giftDetails?.giftType === 1 && !d?.repeatEnd) return; // sequência de rosas ainda em andamento
    send(room, 'gift', { ...who(d), gift: d?.giftDetails?.giftName || 'presente', count: d?.repeatCount || 1 });
  });
  conn.on(WebcastEvent.LIKE, d => send(room, 'like', { ...who(d), count: d?.likeCount || 1, total: d?.totalLikeCount || 0 }));
  conn.on(WebcastEvent.FOLLOW, d => send(room, 'follow', who(d)));
  conn.on(WebcastEvent.SHARE, d => send(room, 'share', who(d)));
  conn.on(WebcastEvent.STREAM_END, () => { setStatus(room, 'live encerrada'); retry(room); });
  conn.on(ControlEvent.DISCONNECTED, () => { setStatus(room, 'desconectado'); retry(room); });
  setStatus(room, 'conectando');
  conn.connect()
    .then(st => setStatus(room, 'conectado'))
    .catch(e => { setStatus(room, 'aguardando a live começar'); console.log(`[${room.user}] ${String(e?.message || e).slice(0, 200)}`); retry(room); });
}
function retry(room) {
  clearTimeout(room.timer);
  room.timer = setTimeout(() => {
    if (!room.clients.size) return stop(room);
    try { room.conn?.disconnect(); } catch {}
    start(room);
  }, 45000); // espera antes de reconectar para não ser limitado
}
function stop(room) { clearTimeout(room.timer); clearTimeout(room.idle); try { room.conn?.disconnect(); } catch {} rooms.delete(room.user); console.log(`[${room.user}] parado`); }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
  if (url.pathname === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (url.pathname !== '/events') { res.writeHead(404); return res.end(); }
  if (origin && !ORIGINS.includes(origin)) { res.writeHead(403); return res.end('origem não permitida'); }
  const user = cleanUser(url.searchParams.get('user'));
  if (!validUser(user)) { res.writeHead(400); return res.end('usuário inválido'); }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 5000\n\n');
  let room = rooms.get(user);
  if (!room) { room = { user, clients: new Set(), status: 'conectando', conn: null, timer: null, idle: null }; rooms.set(user, room); start(room); }
  clearTimeout(room.idle);
  room.clients.add(res);
  res.write(`event: status\ndata: ${JSON.stringify({ status: room.status })}\n\n`);
  const beat = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => {
    clearInterval(beat); room.clients.delete(res);
    if (!room.clients.size) room.idle = setTimeout(() => { if (!room.clients.size) stop(room); }, 60000);
  });
});
server.listen(PORT, () => console.log(`Ponte TikTok do Jarvis na porta ${PORT}`));
