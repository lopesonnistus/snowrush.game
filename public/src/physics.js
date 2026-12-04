import {height,normal,slope,surfaceAt} from './terrain.js';
export const FIXED_DT=1/120,MAX_SUBSTEPS=5,GRAVITY=22,MAX_SPEED=80;
export function seededRandom(seed=1){let s=(Number(seed)>>>0)||1;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function createHazardFeed(seed=1,sections=30,lane='center'){const rnd=seededRandom(seed),out=[];for(let i=0;i<sections;i++){const x=lane==='center'?0:lane==='right'?7.0:lane==='left'?-7.0:(Math.floor(rnd()*3)-1)*6.4;out.push({x,z:-35-i*55,radius:1.25,y:0,height:2,type:'rock'});}return out;}
export function createRider(seed=1){return{seed:seed>>>0,x:0,z:0,y:0,vx:0,vy:0,speed:13,yaw:0,grounded:true,boost:0,combo:1,score:0,airborne:0,trick:null,trickAngle:0,trickDone:false,trickReleased:false,dead:false,deathCause:null,severity:0,wipeoutT:0,tumble:0,tumbleAngle:0,spray:false,stumble:false,stumbleT:0,quality:'OK',nearMisses:0,coins:0,accumulator:0,distance:0,lateralAccel:0,airStart:0,wasBoost:false};}
export function classifyLanding(impact,yawError){const deg=Math.abs(yawError)*180/Math.PI;if(deg>55||impact>13)return'CRASH';if(deg<=12&&impact<5.5)return'PERFECT';if(deg<=30&&impact<8.5)return'OK';return'SKETCHY';}
export function circleCapsuleCollision(o,r,cap=.48,half=.9){const dx=Math.abs(o.x-r.x),dz=Math.max(0,Math.abs(o.z-r.z)-half),overlap=cap+(o.radius||.5)-Math.hypot(dx,dz);if(overlap<=0||Math.abs((o.y||0)-(r.y||0))>(o.height||1.8))return'NONE';return overlap<.25?'GRAZE':'CRASH';}
function crash(r,cause,impact){if(r.dead)return;r.dead=true;r.deathCause=cause;r.severity=Math.max(0,Math.min(1,impact/24));r.wipeoutT=0;r.tumble=4+8*r.severity;r.spray=true;}
function fixed(r,input,dt,hazards){if(r.dead){r.wipeoutT+=dt;const f=Math.exp(-dt/0.8);r.z-=r.speed*dt;r.distance+=r.speed*dt;r.x+=r.vx*dt;r.speed*=f;r.vx*=f;r.tumbleAngle+=r.tumble*dt*f;if(r.wipeoutT>=1.2)r.wipeoutDone=true;return;}
 const steer=Math.max(-1,Math.min(1,Number(input.steer)||0)),surf=input.surfaceOverride||surfaceAt(r.x,r.z),grade=slope(r.x,r.z),powder=surf==='POWDER',ice=surf==='ICE';
 const boosting=!!input.boost&&r.boost>0;if(boosting)r.boost=Math.max(0,r.boost-35*dt);
 const gradeAccel=9.81*Math.sin(grade),drag=.00052*r.speed*r.speed,friction=(powder?.0168:ice?.007:.014)*Math.max(0,r.speed-7),boostAccel=boosting?3.2:0;
 r.speed=Math.max(0,Math.min(MAX_SPEED,r.speed+(gradeAccel+boostAccel-drag-friction)*dt));
 const target=steer*r.speed*(Math.abs(steer)>.82&&r.speed>30?.52:.34),old=r.vx;r.vx+=(target-r.vx)*Math.min(1,(ice?2.2:7.5)*dt);r.lateralAccel=Math.abs(r.vx-old)/dt;const drift=Math.abs(steer)>.88&&r.speed>30;r.spray=drift||r.lateralAccel>5;
 r.speed=Math.max(0,r.speed-Math.max(0,r.lateralAccel-2)*.0018*dt-(drift?.9:0)*dt-(Math.abs(r.x)>6.8?.25*r.speed:0)*dt);
 r.x=Math.max(-7.2,Math.min(7.2,r.x+r.vx*dt));r.z-=r.speed*dt;r.distance+=r.speed*dt;r.yaw+=(steer*(drift?.45:.8)-r.yaw)*Math.min(1,5*dt);
 if(input.coin){r.coins++;r.boost=Math.min(100,r.boost+12);r.score+=100;}
 if(input.nearMiss){r.nearMisses++;r.boost=Math.min(100,r.boost+8);}
 if(r.grounded&&input.jump){r.grounded=false;r.vy=Math.max(9.8,r.speed*Math.sin(grade)*.3+8.5);r.airborne=0;r.airStart=r.speed;r.trick=null;r.trickAngle=0;r.trickDone=false;r.trickReleased=false;}
 if(!r.grounded){r.airborne+=dt;r.vy-=GRAVITY*dt;r.y+=r.vy*dt;r.vx+=steer*.35*dt;
  if(input.trick){if(!r.trick){r.trick=Math.abs(steer)>.15?'SPIN':input.jump?'FLIP':'GRAB';}if((r.trick==='SPIN'||r.trick==='FLIP')&&!r.trickDone){r.trickAngle+=11*dt*Math.min(1,r.airborne/.15);if(r.trickAngle>=Math.PI*2){r.trickAngle=Math.PI*2;r.trickDone=true;}}}
  else if(r.trick&&!r.trickDone)r.trickReleased=true;
  if(r.y<=0){const impact=Math.max(0,-r.vy),yawErr=Math.atan2(Math.sin(r.yaw),Math.cos(r.yaw)),quality=classifyLanding(impact,yawErr);r.quality=quality;const completed=(r.trick==='GRAB'&&!r.trickReleased)||(r.trickDone&&!r.trickReleased),angleErr=Math.abs(((r.trickAngle+Math.PI)%(Math.PI*2))-Math.PI);
   if(quality==='CRASH'||(completed&&angleErr>40*Math.PI/180))crash(r,'LANDING',impact);
   else{if(completed&&r.quality==='SKETCHY')r.quality='OK';if(quality==='PERFECT'){r.boost=Math.min(100,r.boost+15);r.combo=Math.min(8,r.combo+1);}else if(quality==='SKETCHY')r.speed*=.82;
    if(completed){if(r.trick==='SPIN')r.score+=250*r.combo;else if(r.trick==='FLIP')r.score+=350*r.combo;else if(r.trick==='GRAB')r.score+=150*r.combo;}
   }r.y=0;r.vy=0;r.grounded=true;r.trick=null;
  }
 }
 for(const o of hazards||[]){const dx=Math.abs(o.x-r.x),dz=Math.max(0,Math.abs(o.z-r.z)-.9),gap=Math.hypot(dx,dz)-(.48+(o.radius||.5));if(!o._nearMissed&&gap>0&&gap<=.6&&Math.abs((o.y||0)-r.y)<(o.height||1.8)){r.nearMisses++;r.boost=Math.min(100,r.boost+8);o._nearMissed=true;}const hit=circleCapsuleCollision(o,r);if(hit==='GRAZE'){r.speed*=.92;r.stumble=true;r.stumbleT=.4;}else if(hit==='CRASH'){crash(r,o.type==='rock'?'ROCK':o.type==='tree'?'TREE':o.type==='log'?'LOG':o.type==='crevasse'?'CREVASSE':'ROCK',r.speed);break;}}
 if(r.stumbleT>0){r.stumbleT=Math.max(0,r.stumbleT-dt);r.stumble=r.stumbleT>0;}
 r.speed=Math.min(MAX_SPEED,Math.max(0,r.speed));r.surfaceHeight=height(r.x,r.z);r.surfaceNormal=normal(r.x,r.z);
 if(![r.x,r.z,r.y,r.vx,r.vy,r.speed,r.distance].every(Number.isFinite))crash(r,'LANDING',r.speed);
}
export function stepPhysics(r,input={},frameDt=FIXED_DT,hazards=[]){r.accumulator+=Math.max(0,Math.min(.1,frameDt));let n=0;while(r.accumulator>=FIXED_DT&&n<MAX_SUBSTEPS){fixed(r,input,FIXED_DT,hazards);r.accumulator-=FIXED_DT;n++;}if(n===MAX_SUBSTEPS&&r.accumulator>=FIXED_DT)r.accumulator%=FIXED_DT;return r;}
export function simulate(seed,seconds,dt,inputFn=()=>({}),hazardFn=()=>[]){const r=createRider(seed),frames=Math.ceil(seconds/dt);for(let i=0;i<frames&&!r.wipeoutDone;i++)stepPhysics(r,inputFn(i*dt,r),dt,hazardFn(i*dt,r));return r;}
