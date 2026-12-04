const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true }, transports: ['websocket', 'polling'], pingInterval: 20000, pingTimeout: 30000 });
const rooms = new Map();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', service: 'snowrush' }));
app.get('/api/room', async (req, res) => {
  let code;
  do { code = crypto.randomBytes(3).toString('hex').toUpperCase(); } while (rooms.has(code));
  const room = { code, host: null, controller: null, createdAt: Date.now() };
  rooms.set(code, room);
  const base = `${req.protocol}://${req.get('host')}`;
  const controllerUrl = `${base}/controller.html?room=${code}`;
  try {
    const qr = await QRCode.toDataURL(controllerUrl, { width: 300, margin: 1, color: { dark: '#10212a', light: '#ffffff' } });
    res.json({ code, controllerUrl, qr });
  } catch { rooms.delete(code); res.status(500).json({ error: 'Could not create pairing code' }); }
});
app.get('/api/room/:code', (req, res) => {
  const room = rooms.get(String(req.params.code).toUpperCase());
  if (!room) return res.status(404).json({ error: 'Room not found' });
  res.json({ code: room.code, connected: Boolean(room.controller) });
});
io.on('connection', socket => {
  socket.on('host:join', ({ code } = {}) => {
    const room = rooms.get(String(code || '').toUpperCase());
    if (!room) return socket.emit('room:error', 'Room not found. Create a new room.');
    if (room.host && room.host !== socket.id) io.sockets.sockets.get(room.host)?.disconnect(true);
    room.host = socket.id; socket.data.room = room.code; socket.data.role = 'host'; socket.join(room.code);
    socket.emit('room:joined', { code: room.code, controllerConnected: Boolean(room.controller) });
    if (room.controller) { io.to(room.host).emit('controller:status', { connected: true }); io.to(room.controller).emit('controller:host-restored'); }
  });
  socket.on('controller:join', ({ code } = {}) => {
    const room = rooms.get(String(code || '').toUpperCase());
    if (!room) return socket.emit('room:error', 'Room not found. Ask the game screen for a new code.');
    if (room.controller && room.controller !== socket.id) io.sockets.sockets.get(room.controller)?.disconnect(true);
    room.controller = socket.id; socket.data.room = room.code; socket.data.role = 'controller'; socket.join(room.code);
    socket.emit('controller:joined', { code: room.code });
    if (room.host) io.to(room.host).emit('controller:status', { connected: true });
  });
  socket.on('controller:input', data => {
    const room = rooms.get(socket.data.room);
    if (!room || socket.data.role !== 'controller' || room.controller !== socket.id) return;
    const safe = { stamp: Date.now() };
    if (data && Object.prototype.hasOwnProperty.call(data, 'steer')) safe.steer = clamp(data.steer);
    if (data && Object.prototype.hasOwnProperty.call(data, 'lean')) safe.lean = clamp(data.lean);
    for (const key of ['jump', 'boost', 'trick']) {
      if (data && Object.prototype.hasOwnProperty.call(data, key)) safe[key] = Boolean(data[key]);
    }
    if (room.host) io.to(room.host).emit('game:input', safe);
  });
  socket.on('disconnect', () => {
    const room = rooms.get(socket.data.room); if (!room) return;
    if (socket.data.role === 'controller' && room.controller === socket.id) { room.controller = null; if (room.host) io.to(room.host).emit('controller:status', { connected: false }); }
    if (socket.data.role === 'host' && room.host === socket.id) { room.host = null; if (room.controller) io.to(room.controller).emit('controller:host-lost'); }
    if (!room.host && !room.controller && Date.now() - room.createdAt > 60000) rooms.delete(room.code);
  });
});
setInterval(() => { for (const [code, room] of rooms) if (!room.host && !room.controller && Date.now() - room.createdAt > 10 * 60 * 1000) rooms.delete(code); }, 60000).unref();
function clamp(v) { return Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0; }
// Build the browser bundle on boot as a safe fallback for platforms that skip build.
const bundlePath = path.join(__dirname, 'public', 'app.bundle.js');
if (!fs.existsSync(bundlePath)) {
  try {
    execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['esbuild', 'public/src/main.js', '--bundle', '--format=esm',
       '--outfile=public/app.bundle.js', '--minify'],
      { cwd: __dirname, stdio: 'ignore' });
  } catch (e) { console.error('Frontend bundle build failed:', e.message); }
}
if (!fs.existsSync(bundlePath)) {
  console.error('FATAL: app.bundle.js missing — run npm run build');
  process.exit(1);
}
server.listen(PORT, '0.0.0.0', () => console.log(`SNOWRUSH listening on ${PORT}`));
