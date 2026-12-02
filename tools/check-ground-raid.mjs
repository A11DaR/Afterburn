import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {advanceAirframe} from '../dist/aerodynamics.js';
import {advanceGroundRaid} from '../dist/ground-raid.js';
import {angleDiff,relativeTo} from '../dist/geometry.js';
import {desertHeight} from '../dist/desert-map.js';

const dt=1/60,view=viewFor(916,565),noKeys=new Set();
function sortie(id,emit=()=>{}){
  const p=new Flight(emit,()=>.5);
  assert.ok(p.selectStrikeAircraft(id));
  p.start('desert');
  assert.equal(p.modelId,id);
  assert.equal(p.rockets,0);
  assert.equal(p.alt-p.clearance,desertHeight(p.x,p.z));
  assert.equal(p.goal,9);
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
p.z=246;p.alt=48;p.pathPitch=0;
for(const t of p.ground.targets)t.wait=0;
const still={x:p.x,z:p.z,alt:p.alt};
advanceGroundRaid(p,dt,still);
assert.ok(p.ground.shots.some(s=>s.kind==='tracer'));
const shell=p.ground.shots.find(s=>s.kind==='shell');
assert.ok(shell&&alerts.some(([type])=>type==='groundShell'));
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

for(const id of ['a10','su25']){
  const p=sortie(id),fire=new Set(['KeyE']);
  for(let frame=0;frame<7200&&p.mode==='live';frame++){
    const next=p.ground.targets.map(target=>({...relativeTo(target,p),target})).sort((a,b)=>a.range-b.range)[0];
    let shoot=false;
    if(next){
      const aligned=Math.abs(angleDiff(next.bearing,p.trackYaw))<.72&&next.range>30&&next.range<386&&!p.terrainBetween(p,next.target);
      const pitch=aligned?next.elev:p.clearance<37?.18:p.clearance>74?-.047:.034;
      p.pointerAim={yaw:next.bearing,pitch,range:next.range,edge:0,groundAimId:aligned?next.target.id:null};
      shoot=aligned&&Boolean(p.inSight(view,true));
    }else p.pointerAim=null;
    if(p.threats.some(t=>!t.free&&t.ttl<2)&&p.flares)p.deployFlares();
    p.step(dt,shoot?fire:noKeys,view);
  }
  assert.equal(p.mode,'won',id+' must finish the assault using flight and cannon inputs');
  assert.equal(p.kills,9);
  p.briefing();
  p.start('dogfight');
  assert.equal(p.ground,null);
  assert.equal(p.strikeFrame,null);
  assert.equal(p.modelId,'f18');
}
console.log('Both attack aircraft cleared all three sectors. Recoil, opposing fire, shell collision and flare diversion passed.');
