const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

test('server exposes health and creates a QR room', async t => {
  const port = 3400 + Math.floor(Math.random()*1000);
  const child = spawn(process.execPath, ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  t.after(() => child.kill('SIGTERM'));
  const get = p => new Promise((resolve, reject) => { const req=http.get(`http://127.0.0.1:${port}${p}`,res=>{let data='';res.on('data',c=>data+=c);res.on('end',()=>resolve({status:res.statusCode,body:data}));});req.on('error',reject); });
  let health;
  for(let i=0;i<40;i++){try{health=await get('/health');break;}catch{await new Promise(r=>setTimeout(r,150));}}
  assert.equal(health.status,200);assert.equal(JSON.parse(health.body).status,'ok');
  const room=await get('/api/room');assert.equal(room.status,200);const data=JSON.parse(room.body);assert.match(data.code,/^[A-F0-9]{6}$/);assert.match(data.qr,/^data:image\/png;base64,/);assert.ok(data.controllerUrl.includes(data.code));
});


const fs = require('node:fs');
const vm = require('node:vm');

function withTimeout(promise, ms = 3000, label = 'operation') {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms); })]).finally(() => clearTimeout(timer));
}

function controllerHarness() {
  class Element {
    constructor() {
      this.textContent = '';
      this.value = '';
      this.disabled = false;
      this.handlers = {};
      this.hidden = true;
      this.classList = {
        toggle: (name, force) => { if (force === undefined) this.hidden = !this.hidden; else this.hidden = force; },
        add: () => { this.hidden = true; },
        remove: () => { this.hidden = false; },
        contains: name => name === 'hidden' && this.hidden
      };
    }
    addEventListener(name, fn) { (this.handlers[name] ||= []).push(fn); }
    click() { return this.onclick?.({ preventDefault() {} }); }
  }
  const ids = ['status','connect','calibration','controls','roomInput','joinRoom','permission','calibrate','buttonsOnly','tilt','steerValue','recalibrate','invert','left','right','jump','boost','trick'];
  const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
  const windowHandlers = {};
  const fakeWindow = { addEventListener: (name, fn) => { (windowHandlers[name] ||= []).push(fn); } };
  const fakeSocket = {
    connected: true,
    handlers: {},
    sent: [],
    on(name, fn) { (this.handlers[name] ||= []).push(fn); return this; },
    emit(name, data) { this.sent.push([name, data]); },
    disconnect() { this.connected = false; this.trigger('disconnect'); },
    trigger(name, data) { for (const fn of this.handlers[name] || []) fn(data); }
  };
  const document = { visibilityState: 'visible', getElementById: id => elements[id], addEventListener() {} };
  const context = {
    document, window: fakeWindow, screen: { orientation: { angle: 0, addEventListener() {} } },
    navigator: {}, location: { search: '?room=ABC123' }, URLSearchParams,
    performance: { now: () => Date.now() }, setTimeout: () => 0,
    sessionStorage: { getItem: () => null, setItem() {} },
    io: () => fakeSocket
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public/controller.js'), 'utf8'), context);
  return { elements, socket: fakeSocket, windowHandlers, context };
}

test('controller stays on its current screen after socket reconnect', async () => {
  const riding = controllerHarness();
  riding.socket.trigger('connect');
  riding.socket.trigger('controller:joined');
  assert.equal(riding.elements.calibration.hidden, false);
  await withTimeout(riding.elements.permission.click(), 3000, 'motion permission handler');
  for (const fn of riding.windowHandlers.deviceorientation || []) fn({ alpha: 0, beta: 0, gamma: 0 });
  riding.elements.calibrate.click();
  assert.equal(riding.elements.controls.hidden, false);
  assert.equal(riding.elements.calibration.hidden, true);
  riding.socket.trigger('disconnect');
  riding.socket.connected = true;
  riding.socket.trigger('connect');
  riding.socket.trigger('controller:joined');
  assert.equal(riding.elements.controls.hidden, false);
  assert.equal(riding.elements.calibration.hidden, true);

  const calibrating = controllerHarness();
  calibrating.socket.trigger('connect');
  calibrating.socket.trigger('controller:joined');
  calibrating.socket.trigger('disconnect');
  calibrating.socket.connected = true;
  calibrating.socket.trigger('connect');
  calibrating.socket.trigger('controller:joined');
  assert.equal(calibrating.elements.calibration.hidden, false);
  assert.equal(calibrating.elements.controls.hidden, true);
});

test('socket integration pairs, clamps controller input and restores host', async t => {
  const { io: clientIo } = require('socket.io-client');
  const port = 20000 + Math.floor(Math.random() * 40000);
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  const sockets = [];
  t.after(() => {
    for (const socket of sockets) socket.disconnect();
    child.kill('SIGTERM');
  });
  const waitEvent = (socket, event) => withTimeout(new Promise(resolve => socket.once(event, (...args) => resolve(args.length > 1 ? args : args[0]))), 3000, event);
  let health;
  const deadline = Date.now() + 3000;
  while (!health && Date.now() < deadline) {
    try {
      health = await withTimeout(fetch(`${origin}/health`), 3000, 'health request');
    } catch {
      await withTimeout(new Promise(resolve => setTimeout(resolve, 100)), 3000, 'server startup retry');
    }
  }
  assert.ok(health, 'server did not start within 3 seconds');
  const roomResponse = await withTimeout(fetch(`${origin}/api/room`), 3000, 'room request');
  assert.equal(roomResponse.status, 200);
  const { code } = await withTimeout(roomResponse.json(), 3000, 'room JSON');

  const host = clientIo(origin, { transports: ['websocket'], reconnection: false, timeout: 3000 });
  sockets.push(host);
  await waitEvent(host, 'connect');
  const hostJoined = waitEvent(host, 'room:joined');
  host.emit('host:join', { code });
  await hostJoined;

  const controller = clientIo(origin, { transports: ['websocket'], reconnection: false, timeout: 3000 });
  sockets.push(controller);
  await waitEvent(controller, 'connect');
  const controllerJoined = waitEvent(controller, 'controller:joined');
  controller.emit('controller:join', { code });
  await controllerJoined;

  const inputReceived = waitEvent(host, 'game:input');
  controller.emit('controller:input', { steer: 5, lean: -9, jump: 1, boost: 0, trick: 'x' });
  const safe = await inputReceived;
  assert.equal(safe.steer, 1);
  assert.equal(safe.lean, -1);
  assert.equal(safe.jump, true);
  assert.equal(safe.boost, false);
  assert.equal(safe.trick, true);
  assert.equal(typeof safe.stamp, 'number');

  const boostHeld = waitEvent(host, 'game:input');
  controller.emit('controller:input', { boost: true });
  assert.equal((await boostHeld).boost, true);
  const steerOnly = waitEvent(host, 'game:input');
  controller.emit('controller:input', { steer: 0.25 });
  const partial = await steerOnly;
  assert.equal(partial.steer, 0.25);
  assert.equal(Object.prototype.hasOwnProperty.call(partial, 'boost'), false);

  const hostLost = waitEvent(controller, 'controller:host-lost');
  host.disconnect();
  await hostLost;
  const restoredHost = clientIo(origin, { transports: ['websocket'], reconnection: false, timeout: 3000 });
  sockets.push(restoredHost);
  await waitEvent(restoredHost, 'connect');
  const hostRestored = waitEvent(controller, 'controller:host-restored');
  const restoredJoined = waitEvent(restoredHost, 'room:joined');
  restoredHost.emit('host:join', { code });
  await restoredJoined;
  await hostRestored;

  const roomError = waitEvent(controller, 'room:error');
  controller.emit('controller:join', { code: 'ZZZZZZ' });
  assert.match(await roomError, /Room not found/);
});
