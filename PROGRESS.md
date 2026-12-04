# SNOWRUSH — Phase 1 Progress

## Phase 1: downhill physics integrated into the real game

- [x] **1.1 Terrain direction:** forward travel is `-z`; terrain height falls along the travel direction. Kicker moved to the downhill path. Grade is deterministic and clamped to the downhill range.
- [x] **1.2 Grade:** `slope()` returns positive downhill grade; low-frequency variation is included. `surfaceAt()` retains POWDER, PACKED, and ICE.
- [x] **1.3 Terrain verification:** 5,000-point mesh interpolation check remains below 0.05 m.
- [x] **2.1 Speed:** gravity/slope acceleration, quadratic drag, surface friction, boost thrust, and 80 m/s cap drive the rider speed.
- [x] **2.2 Speed verification:** multi-frame-rate speed curves, boost peak, speed cap, and POWDER-vs-PACKED friction tests pass.
- [x] **3.1 Jump/tricks:** cruise jump airtime, eased SPIN/FLIP rotation, GRAB without rotation, early-release bail, landing alignment and score multipliers implemented.
- [x] **3.2 Trick verification:** SPIN, FLIP, GRAB and bail tests pass; 50/50 scripted success for each intended trick type.
- [x] **4.1 Crash/wipeout:** GRAZE stumble and speed loss; typed crashes, severity, decaying slide, tumble angle, and 1.2 s wipeout state implemented.
- [x] **4.2 Crash verification:** graze, cause tags, severity ordering, and decaying wipeout tests pass.
- [x] **5.1 Course limits:** rider is clamped to ±7.2 m; edge snowbank scrub is active beyond ±6.8 m.
- [x] **5.2 Hazard feed:** dependency-free seeded circle hazard feed added with a wide passable line.
- [x] **5.3 Bot verification:** hold-left, hold-right, and center bots hit hazards; look-ahead dodger survives 60 simulated seconds.
- [x] **6.1 Session module:** pure `session.js` owns rider physics and returns events plus a frozen view.
- [x] **6.2 Main integration:** `main.js` imports and steps the session; legacy speed ramp, boost cooldown, jump/trick/landing and collision loop removed. Existing HUD fields and input shape retained.
- [x] **6.3 World treadmill:** existing chunks, obstacles and coins are converted to rider-relative hazards; chunk scroll uses the 1:1 speed factor.
- [x] **6.4 Downhill presentation:** chunk world pitch is damped from terrain grade; board pitch and rider relief use the shared terrain height.
- [x] **6.5 Timing:** session uses a 120 Hz accumulator, max five substeps, and one render per frame.
- [x] **6.6 Existing effects:** existing beep calls retained; wipeout tumble and impact spray use the existing rider mesh and snow-particle buffer.
- [x] **6.7 Static integration:** imports resolve; client `.mjs` syntax checks pass; scripted 30-second session agrees across three frame rates.

## Verification summary

- Pure terrain/physics/session tests: **PASS (18/18)**.
- Server, controller, and test syntax checks: **PASS**.
- `.mjs` syntax checks for all `public/src/*.js` client modules: **PASS**.
- Static import/export and legacy-loop review: **PASS**.
- Phase 0 controller reconnect harness: **PASS**.
- Phase 0 server and Socket.IO integration tests: **NOT RUN (no network/dependencies)**.
- `npm install`: **NOT RUN (no network; not attempted)**.
- `npm run build`: **NOT RUN (no network/dependencies; esbuild is not installed)**.
- `render.yaml`, `server.js`, `controller.js`, `package.json`, and `test/server.test.js`: unchanged from the supplied Phase 1 foundation.

## Remaining / limitations

- The actual browser bundle and Three.js rendering were not executed here because esbuild/Three.js dependencies are unavailable. Build locally before deployment.
- Existing procedural chunk generation remains the live source of hazards; the new seeded hazard feed is used by the dependency-free bot tests, not substituted for the existing chunk generator.
- Phone sensor behavior, GPU frame rate, and visual downhill feel require physical-device testing.

## Surgical integration patch set

- [x] Guarded unavailable Socket.IO and retained the manual-control route.
- [x] Rider altitude and grade snapshot now sample simulated world z; landing yaw uses wrapped travel-relative alignment.
- [x] Controller buttons temporarily own steer/lean until release; dead boost-pad event plumbing removed.
- [x] Chunk vertical presentation offset, safer shadow toggle, and existing server integration tests retained.
- [x] Added wipeout visual time dilation, severity flash/toast, in-place snow bursts, and synthesized landing/crash audio.
- [x] Added a preallocated world-space snow ribbon with a 256-segment low-quality cap; reset/end-run clear it.
- [x] Added a session snapshot-grade regression test.

### Patch verification

- Pure physics/session tests: **PASS (19/19)**.
- Full `npm test`: **20 passed, 2 server tests could not start** because `express`/`socket.io-client` were unavailable after `npm install` timed out.
- `npm run build`: **BLOCKED** — `esbuild: not found` for the same dependency-install limitation; build is not claimed as passed.
- Visual/device checks (shadow reallocation warnings, camera/terrain alignment, trail appearance, audio playback, and offline browser boot): require a real browser/GPU/device.
