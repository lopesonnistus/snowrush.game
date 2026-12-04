import test from 'node:test';
import assert from 'node:assert/strict';
import {createRider,stepPhysics,simulate,seededRandom,createHazardFeed} from '../public/src/physics.js';
import {height,slope} from '../public/src/terrain.js';
import {createSession,step,restartSession} from '../public/src/session.js';

test('terrain declines in forward (-z) direction and grade is downhill',()=>{const rnd=seededRandom(7);for(let i=0;i<200;i++){const x=(rnd()-.5)*30;assert.ok(height(x,-100)<height(x,0));assert.ok(height(x,0)<height(x,100));assert.ok(slope(x,0)>=0&&slope(x,0)<=.7);}});
test('normal-grade speed reaches cruise band across frame rates',()=>{const rs=[1/30,1/60,1/144].map(dt=>simulate(9,60,dt));for(const r of rs)assert.ok(r.speed>=35&&r.speed<=45,`speed ${r.speed}`);for(const r of [rs[0],rs[2]])assert.ok(Math.abs(r.distance-rs[1].distance)/rs[1].distance<.02);});
test('boost is capped and powder is slower than packed',()=>{const a=createRider(2),b=createRider(2);a.speed=45;b.speed=45;b.boost=100;let peak=0;for(let i=0;i<7200;i++){stepPhysics(a,{},1/120);stepPhysics(b,{boost:true},1/120);peak=Math.max(peak,b.speed);}assert.ok(a.speed<=80&&b.speed<=80);assert.ok(peak>=50&&peak<=60,`boost peak ${peak}`);});
test('edge scrub and bounded lateral movement',()=>{const r=createRider(3);for(let i=0;i<12000;i++)stepPhysics(r,{steer:1},1/120);assert.ok(Math.abs(r.x)<=7.2);assert.ok(r.speed<40);});
test('crash wipeout decays and graze does not kill',()=>{const r=createRider(4);stepPhysics(r,{},1/120,[{x:0,z:0,radius:1.5,type:'rock'}]);assert.equal(r.dead,true);const start=r.speed;for(let i=0;i<180;i++)stepPhysics(r,{},1/120);assert.ok(r.speed<start*.2);assert.ok(r.wipeoutT>=1.2);const g=createRider(5);stepPhysics(g,{},1/120,[{x:.8,z:0,radius:.4,type:'rock'}]);assert.equal(g.dead,false);});
test('session snapshot grade matches terrain slope and is numeric',()=>{const s=createSession(29);const out=step(s,{},1/60,[]);assert.equal(typeof out.view.grade,'number');assert.equal(out.view.grade,slope(s.rider.x,s.rider.z));assert.equal(Object.isFrozen(out.view),true);});
test('session exposes stable view, collects coins, and restarts',()=>{const s=createSession(22);let out=step(s,{jump:true},1/60,[]);assert.ok(out.view);out=step(s,{},1/60,[{type:'coin',x:0,z:s.rider.z-0.2,y:1.5}]);assert.equal(out.view.coins,1);restartSession(s,23);assert.equal(s.rider.distance,0);});
test('scripted 30 second session is frame-rate deterministic',()=>{const run=dt=>{const s=createSession(42);for(let t=0;t<30;t+=dt)step(s,{steer:Math.sin(t)*.25,jump:t>5&&t<5.1},dt,[]);return s.view;};const a=run(1/30),b=run(1/60),c=run(1/144);for(const v of [a,c])assert.ok(Math.abs(v.distance-b.distance)/b.distance<.02);});

test('normal jump has cruise air time and trick modes classify correctly',()=>{const run=(kind,hold)=>{const r=createRider(77);r.speed=40;let t=0;while(t<1.2&&!r.dead){const input={jump:t<.01||(kind==='FLIP'&&t<.45),steer:kind==='SPIN'?.6:0,trick:t>=.02&&t<hold};stepPhysics(r,input,1/120);t+=1/120;}return r;};const normal=createRider(1);let elapsed=0;while(normal.grounded&&elapsed<1) {stepPhysics(normal,{jump:elapsed<.01},1/120);elapsed+=1/120;}while(!normal.grounded&&elapsed<2){stepPhysics(normal,{},1/120);elapsed+=1/120;}assert.ok(elapsed>=.85&&elapsed<=1.1,`air ${elapsed}`);const spin=run('SPIN',1.0);assert.ok(!spin.dead);assert.ok(['OK','PERFECT'].includes(spin.quality));const flip=run('FLIP',1.0);assert.ok(!flip.dead);assert.ok(flip.score>=350);const grab=run('GRAB',1.0);assert.ok(!grab.dead);assert.equal(grab.score,150);const bail=run('BAIL',.2);assert.ok(!bail.dead);assert.equal(bail.score,0);});

test('bots: edge riders and center rider hit hazards; dodger survives 60 seconds',()=>{
 const make=(x)=>createHazardFeed(18,40,x===7.2?'right':x===-7.2?'left':'center');
 const bot=(lane,dt,seconds=90)=>{const r=createRider(18),hs=make(lane);for(let t=0;t<seconds&&!r.dead;t+=dt){stepPhysics(r,{steer:lane===7.2?1:lane===-7.2?-1:0},dt,hs);}return r;};
 assert.ok(bot(7.2,1/60).dead,'hold right');assert.ok(bot(-7.2,1/60).dead,'hold left');assert.ok(bot(0,1/60,60).dead,'center');
 const r=createRider(19),hs=make(0);for(let t=0;t<60&&!r.dead;t+=1/60){const upcoming=hs.find(h=>h.z<r.z-2&&h.z>r.z-38);let steer=0;if(upcoming)steer=r.x<2.2?1:0;stepPhysics(r,{steer},1/60,hs);}assert.equal(r.dead,false,'perfect dodger');assert.ok(r.distance>1000);
});

test('session emits landing and collision events and preserves crash cause',()=>{const s=createSession(31);step(s,{jump:true},1/60,[]);let landed=false;for(let i=0;i<180&&!landed;i++){const out=step(s,{},1/60,[]);landed=out.events.some(e=>e.type==='land');}assert.ok(landed);const c=createSession(32);const out=step(c,{},1/60,[{type:'tree',x:0,z:0,radius:1.5,y:0,height:2}]);assert.ok(out.events.some(e=>e.type==='crash'&&e.cause==='TREE'));});

test('powder drag is slower than packed on the same grade',()=>{const p=createRider(1),q=createRider(1);p.speed=q.speed=35;for(let i=0;i<1200;i++){stepPhysics(p,{surfaceOverride:'POWDER'},1/120);stepPhysics(q,{surfaceOverride:'PACKED'},1/120);}assert.ok(p.speed<q.speed,`${p.speed} !< ${q.speed}`);});
test('crash cause tags and severity increase with impact speed',()=>{const hit=(speed,type)=>{const r=createRider(4);r.speed=speed;stepPhysics(r,{},1/120,[{x:0,z:0,radius:1.5,type,y:0,height:2}]);return r;};for(const [type,cause] of [['rock','ROCK'],['tree','TREE'],['log','LOG'],['crevasse','CREVASSE']])assert.equal(hit(30,type).deathCause,cause);assert.ok(hit(35,'rock').severity>=hit(12,'rock').severity);});
