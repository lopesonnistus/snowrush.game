import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, stepPhysics, simulate, classifyLanding, seededRandom, circleCapsuleCollision } from '../public/src/physics.js';
import { height, sampleGrid, surfaceAt, normal, slope } from '../public/src/terrain.js';

test('terrain is finite, deterministic and grid interpolation tracks height', () => {
  const rnd=seededRandom(8128); let worst=0;
  for(let i=0;i<5000;i++){const x=(rnd()-.5)*80,z=rnd()*1800;const err=Math.abs(height(x,z)-sampleGrid(x,z,.2));worst=Math.max(worst,err);assert.ok(Number.isFinite(slope(x,z)));assert.ok(Number.isFinite(normal(x,z).y));assert.ok(['POWDER','PACKED','ICE'].includes(surfaceAt(x,z)));}
  assert.ok(worst < .05, `grid interpolation error ${worst}`);
});
test('physics is deterministic and bounded across render frame rates', () => {
  const results=[1/30,1/60,1/144].map(dt=>simulate(42,30,dt,(t)=>({steer:Math.sin(t*.7)*.35,boost:t>8&&t<10} )));
  for(const r of results){assert.ok(r.speed<=80);assert.ok(Number.isFinite(r.distance));}
  const base=results[1]; for(const r of [results[0],results[2]]) { assert.ok(Math.abs(r.distance-base.distance)/Math.max(1,base.distance)<.02); assert.equal(r.dead,base.dead); }
});
test('speed never becomes NaN or exceeds cap',()=>{const r=createRider(1);for(let i=0;i<30000&&!r.dead;i++)stepPhysics(r,{steer:Math.sin(i)*1,boost:true,jump:i%400<5,trick:i%400<80},1/60);assert.ok(r.speed<=80);assert.ok(Number.isFinite(r.speed));});
test('landing classes are table driven',()=>{for(const [impact,yaw,want] of [[2,0,'PERFECT'],[6,.2,'OK'],[10,.2,'SKETCHY'],[2,1.1,'CRASH'],[14,0,'CRASH']])assert.equal(classifyLanding(impact,yaw),want);});
test('circle/capsule collisions distinguish graze and crash',()=>{const rider={x:0,z:0,y:0};assert.equal(circleCapsuleCollision({x:.75,z:0,radius:.4},rider),'GRAZE');assert.equal(circleCapsuleCollision({x:.5,z:0,radius:.5},rider),'CRASH');});
test('same seed yields same PRNG sequence',()=>{const a=seededRandom(99),b=seededRandom(99);for(let i=0;i<100;i++)assert.equal(a(),b());});
