# SNOWRUSH

A browser-based endless arcade snowboarding game with a Three.js mountain scene, custom arcade movement, obstacle/coin gameplay, and an optional smartphone motion controller paired through QR code and Socket.IO.

## Requirements
- Node.js 18 or newer
- npm

## Run locally
```bash
npm install
npm start
```
Open `http://localhost:3000`. For phone motion testing, use an HTTPS deployment (or a secure localhost context supported by the phone browser). The phone and game display must both be able to reach the deployed URL.

## Deploy to Render
1. Extract this ZIP on your computer.
2. Create a new GitHub repository.
3. Upload the **contents** of the `SNOWRUSH` folder, including `server.js`, `package.json`, `render.yaml`, and the complete `public` folder. Do not upload only the ZIP file.
4. In Render, choose **New + → Web Service**, connect the repository, and select the included `render.yaml` settings (or use Build Command `npm install && npm run build` and Start Command `npm start`).
5. Deploy. Render supplies the port automatically; the server listens on `0.0.0.0` and exposes `GET /health`.
6. Open the HTTPS Render URL on a computer/TV. Select Start Riding and scan the QR code with the phone.

## Controls
- Keyboard: A/D or ←/→ to steer, Space to jump, Shift to boost, X for an aerial trick, Esc to pause.
- Touchscreen: drag left/right on the game canvas to steer.
- Phone: scan the QR code, enable motion access, hold the phone in your preferred riding position, calibrate, and tilt left/right. Use the on-screen jump, boost, and trick buttons.

## Notes and honest limitations
- The game uses procedural Three.js geometry and a custom arcade movement/collision model; it is not a photorealistic commercial simulator and does not include licensed third-party character/audio asset packs.
- The snowboarder is a stylised procedural character assembled from articulated meshes rather than a motion-captured production character.
- Trick scoring is awarded on landing after an aerial trick; this is an arcade implementation, not a full trick-recognition system.
- The generated sound cues are synthesized locally with Web Audio. There is no licensed background music track.
- Smartphone motion permission and sensor availability vary by browser/device. iOS requires an explicit permission gesture; motion control requires HTTPS. Keyboard and touch controls remain available as backups.
- The server uses in-memory room state. A Render restart clears active pairing rooms; create a fresh room after a restart. This single-instance design is intended for casual sessions, not a multi-instance production cluster.
- Free Render services may spin down when idle, so the first visit after inactivity can take longer to load.
