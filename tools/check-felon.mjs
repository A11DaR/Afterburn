import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {missileStations} from '../dist/missile-stores.js';
import {CARDS} from '../dist/arcade-stores.js';
import {sortieAltitude} from '../dist/intercept.js';
import {orbitAt} from '../dist/pilot-art.js';
const v=viewFor(896,430),idle=new Set(),dt=1/120;
const game=()=>new Flight(()=>{},()=>.5);
function fly(g,secs,keys=idle){
  for(let i=0;i<Math.round(secs/dt);i++)g.step(dt,keys,v);
}
function testTurn(id,keys){
  const g=game();g.selectReconAircraft(id);g.setReconSettings({weather:'clear'});g.start('night');
  g.speed=250;fly(g,2,new Set(['ShiftLeft',...keys]));
  assert.equal(g.mode,'live');
  assert.ok(Math.abs(g.baseBank)<Math.PI/2&&Number.isFinite(g.trackYaw));
  return g;
}
for(const keys of [['KeyD'],['KeyD','KeyW'],[]]){
  const a=testTurn('su57',keys),b=testTurn('f22',keys);
  if(keys.length)assert.ok(a.trackYaw>b.trackYaw);
  if(keys.length===2)assert.ok(Object.values(a.vector).every(x=>x>.001));
  assert.ok(b.speed>a.speed&&b.speed<a.speed*1.09);
}
for(const [id,other] of [['f22','su57'],['su57','f22']]){
  const g=game();g.selectDuelAircraft(id);g.duelStyle='rival';g.start('dogfight');
  assert.equal(g.goal,1);assert.deepEqual(g.bots.map(b=>b.model),[other]);
  assert.ok(g.station.internal);assert.equal(g.rack.length,4);
  const name=g.missileName;
  g.lockId=1;g.lock=g.lockSeconds;assert.ok(g.cycleStore());
  assert.equal(g.lockId,null);assert.equal(g.lock,0);assert.notEqual(g.missileName,name);
  assert.ok(g.cycleStore());assert.equal(g.missileName,name);
  if(id==='su57'){assert.ok(g.toggleLimiter());assert.ok(g.startCobra());fly(g,2);}
  assert.ok(g.eject());assert.ok(!g.cycleStore());
  const start=orbitAt(g.escape,false);fly(g,4);
  assert.ok(Math.abs(orbitAt(g.escape,false)-start)>1.5);
  fly(g,2);assert.equal(g.mode,'rescued');
}
const types=new Set(Object.values(missileStations).flat().map(m=>m.type.name));
assert.deepEqual(new Set(Object.keys(CARDS)),types);
assert.equal(new Set([...types].map(n=>CARDS[n].role[0])).size,types.size);
for(const card of Object.values(CARDS)){
  assert.ok([card.lock,card.cooldown,card.life,card.pace,card.agility,card.reach].every(x=>Number.isFinite(x)&&x>0));
}
const tomcat=game();tomcat.selectPatrolAircraft('f14');tomcat.start('patrol');
const names=new Set(),first=tomcat.missileName;
for(let i=0;i<3;i++){names.add(tomcat.missileName);assert.ok(tomcat.cycleStore());}
assert.equal(names.size,3);assert.equal(tomcat.missileName,first);
const free=game();free.selectReconAircraft('su57');free.start('night');
assert.ok(free.missile(v));assert.ok(free.cycleStore());assert.ok(!free.missile(v));
fly(free,1);assert.ok(free.missile(v));assert.equal(free.rack.length,free.rockets);
const duel=game();duel.selectDuelAircraft('f22');duel.start('dogfight');
const target=duel.bots[0];target.claimed=true;
duel.missiles.push({age:1.99,life:2,radarTrack:true,target});
duel.moveShots(.02);assert.equal(duel.missiles.length,0);assert.equal(target.claimed,false);
for(const id of ['mig25','f15c','su57','f22'])for(const profile of ['classic','arcade']){
  const g=game();g.setProfile(profile);g.selectInterceptor(id);g.selectInterceptStart('merge');g.start('intercept');
  const r=g.raid;assert.ok(r.qualified&&r.contact&&sortieAltitude(g)>25000);
  assert.equal(g.exit.remaining/r.bomber.speed,95);
  assert.equal(g.bots.length,3);assert.equal(g.rockets,g.rack.length);
  let windowAt=null;
  for(let i=0;i<11/dt;i++){
    g.step(dt,idle,v);
    if(r.launchWindow)windowAt??=g.time;
    for(const b of g.bots)assert.ok([b.x,b.z,b.alt,b.heading].every(Number.isFinite));
  }
  assert.ok(windowAt>3&&windowAt<10);
  assert.ok(r.legIndex>=2&&g.bots.some(b=>b.defending));
  assert.equal(g.mode,'live');
}
console.log('3D vectoring, dual rivals, orbit, 12 arcade profiles, inventory, time limits and eight fast intercepts passed.');
