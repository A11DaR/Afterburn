import {land} from './sortie-pilot.mjs';
import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {advanceAirframe} from '../dist/aerodynamics.js';
import {advanceGroundRaid} from '../dist/ground-raid.js';
import {advanceWing} from '../dist/ground-wing.js';
import {angleDiff,relativeTo} from '../dist/geometry.js';
import {desertHeight} from '../dist/desert-map.js';

const dt=1/60,view=viewFor(916,565);
function sortie(id,emit=()=>{}){
  const p=new Flight(emit,()=>.5);
  assert.ok(p.selectStrikeAircraft(id));
  p.start('desert');
  assert.equal(p.modelId,id);
  assert.equal(p.rockets,id==='a10'?6:4);
  assert.equal(p.alt-p.clearance,desertHeight(p.x,p.z));
  assert.equal(p.goal,21);
  assert.equal(p.ground.wing.length,2);
  assert.deepEqual(new Set(p.ground.targets.map(t=>t.kind)),new Set(['rifle','tank','sam']));
  return p;
}

const recoil={},level={};
for(const id of ['a10','su25']){
  const p=sortie(id);
  const initial=p.speed;
  p.gun(view);
  recoil[id]=initial-p.speed;
  assert.equal(p.rounds,p.strikeFrame.rounds-1);
  p.boost=true;
  for(let i=0;i<2600;i++)advanceAirframe(p,dt,0,0);
  level[id]=p.speed;
  assert.ok(Math.abs(p.speed/p.strikeFrame.maxKnots-1)<.05);
}
assert.ok(recoil.a10>.25&&recoil.a10>recoil.su25*4);
assert.ok(level.su25>level.a10+130);

const alerts=[];
const p=sortie('a10',(type,data)=>alerts.push([type,data]));
p.ground.wing.length=0;
p.z=246;p.alt=48;p.pathPitch=0;
for(const t of p.ground.targets)t.wait=0;
const still={x:p.x,z:p.z,alt:p.alt};
advanceGroundRaid(p,dt,still);
assert.ok(p.ground.shots.some(s=>s.kind==='tracer'));
const shell=p.ground.shots.find(s=>s.kind==='shell');
assert.ok(shell&&alerts.some(([type])=>type==='groundShell'));
// Heavy contacts are staggered. Wait out the first shell's cooldown.
assert.equal(p.threats.length,0);
p.time=p.ground.nextHeavyAt;
advanceGroundRaid(p,dt,still);
const sam=p.threats.find(t=>t.kind==='sam');
assert.ok(sam&&!sam.free);
const velocity=[shell.dx,shell.dy,shell.dz];
assert.ok(p.deployFlares());
assert.ok(sam.free);
assert.ok(p.ground.shots.includes(shell));
assert.deepEqual([shell.dx,shell.dy,shell.dz],velocity);
assert.equal(alerts.filter(([type])=>type==='flares').at(-1)[1],1);

// The same unguided shot can hit or miss. A fresh flare screen leaves both outcomes unchanged.
const exactShot=()=>({kind:'shell',x:p.x-40,z:p.z,alt:p.alt,dx:126,dz:0,dy:0,ttl:2,age:0});
for(const t of p.ground.targets)t.wait=100;
p.ground.shots=[exactShot()];
const withoutDamage=p.hull,moved={...still,z:still.z+16};
p.z=moved.z;advanceGroundRaid(p,.4,moved);
assert.equal(p.hull,withoutDamage);
p.z=still.z;p.ground.shots=[exactShot()];advanceGroundRaid(p,.4,still);
assert.ok(p.hull<withoutDamage);
assert.equal(alerts.filter(([type])=>type==='damage').at(-1)[1].cause,'shell');

// Separate attacks, SAM priority, and a target reserved by the player.
{
  const p=sortie('a10');p.heightAt=()=>0;p.x=500;p.z=160;p.alt=38;
  const [sam,rifle,tank]=['sam','rifle','tank'].map((kind,i)=>({
    id:101+i,kind,x:500,z:[327,281,330][i],alt:3,hp:100
  }));
  p.ground.targets=[sam,rifle,tank];
  const [left,right]=p.ground.wing;
  for(const w of [left,right])Object.assign(w,{x:p.x+w.side*30,z:p.z+43,alt:41,wait:0});
  const attacks=[];
  advanceWing(p,dt,target=>attacks.push(target));
  assert.equal(left.target,sam);
  assert.notEqual(left.target,right.target);
  assert.equal(attacks.length,2);
  p.lockId=sam.id;
  advanceWing(p,dt,()=>{});
  assert.ok(p.ground.wing.every(w=>w.target!==sam));
}

// Radar threats can be decoyed. An incoming shell keeps its path while the wingman breaks away.
{
  const events=[],p=sortie('su25',type=>events.push(type));p.heightAt=()=>0;
  p.ground.targets=[];
  const [w]=p.ground.wing;
  const shot=(kind,distance)=>({kind,target:w,x:w.x-distance,z:w.z,alt:w.alt,dx:126,dz:0,dy:0,ttl:2,age:0});
  const incoming=shot('wingMissile',60);
  p.ground.shots=[incoming];
  advanceGroundRaid(p,dt,p);
  assert.equal(w.state,'evade');assert.ok(incoming.diversion);assert.equal(w.flares,2);
  assert.ok(events.includes('wingmateFlare'));
  for(let i=0;i<100;i++)advanceGroundRaid(p,dt,p);
  assert.equal(w.hp,100);

  w.alt=p.alt+10;
  const shell=shot('shell',75),alt=w.alt;
  p.ground.shots=[shell];
  advanceGroundRaid(p,dt,p);
  assert.equal(w.state,'evade');assert.equal(w.flares,2);assert.equal(shell.diversion,undefined);
  assert.deepEqual([shell.dx,shell.dz,shell.dy],[126,0,0]);
  for(let i=0;i<48;i++)advanceGroundRaid(p,dt,p);
  assert.ok(w.alt>alt+10);assert.equal(w.hp,100);

  w.hp=70;w.evadeIn=0;
  p.ground.shots=[shot('shell',2)];
  advanceGroundRaid(p,dt,p);
  assert.equal(w.hp,17);assert.equal(w.state,'withdraw');assert.equal(w.target,null);
  assert.ok(events.includes('wingmateHit'));
  p.ground.shots=[shot('shell',2)];
  advanceGroundRaid(p,dt,p);
  assert.equal(w.hp,0);assert.equal(w.state,'lost');
  for(let i=0;i<250;i++)advanceGroundRaid(p,dt,p);
  assert.ok(w.crashed&&events.includes('wingmateLost')&&events.includes('wingmateCrash'));
}

for(const id of ['a10','su25']){
  const p=sortie(id),keys=new Set();
  for(let frame=0;frame<7200&&p.mode==='live'&&!p.recovery;frame++){
    const next=p.ground.targets.filter(t=>!t.claimed).map(target=>({...relativeTo(target,p),target})).sort((a,b)=>a.range-b.range)[0];
    keys.clear();
    if(next){
      const aligned=Math.abs(angleDiff(next.bearing,p.trackYaw))<.72&&next.range>30&&next.range<520&&!p.terrainBetween(p,next.target);
      const pitch=aligned?next.elev:p.clearance<39?.19:p.clearance>77?-.041:.045;
      p.pointerAim={yaw:next.bearing,pitch,range:next.range,edge:0,groundAimId:aligned?next.target.id:null};
      if(aligned&&p.inSight(view,true))keys.add('KeyE');
      if(next.range>190&&p.lock>=p.lockSeconds&&p.rockets)p.missile(view);
    }else p.pointerAim=null;
    const shell=p.ground.shots.find(s=>s.kind==='shell'&&!s.target);
    if(shell&&p.hull<44&&p.clearance>30)keys.add('KeyD');
    if(p.threats.some(t=>!t.free&&t.ttl<1.9)&&p.flares)p.deployFlares();
    p.step(dt,keys,view);
  }
  land(p,view);
  assert.equal(p.mode,'won',id+' must finish with both weapons enabled');
  assert.equal(p.kills,p.goal);
  assert.ok(p.missileHits>0&&p.gunHits>0);
  p.briefing();
  p.start('dogfight');
  assert.equal(p.ground,null);
  assert.equal(p.strikeFrame,null);
  assert.equal(p.modelId,'f18');
}
console.log('Both aircraft cleared 21 targets. Separate wing assignments, evasion, withdrawal, loss, and player weapons passed.');
