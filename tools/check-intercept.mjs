import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Flight,viewFor,relativeTo,LOCK_SECONDS} from '../dist/flight.js';
import {FIELD,levelAirfield,sortieAltitude,localContact} from '../dist/intercept.js';

const view=viewFor(896,430),terrain=new Uint8Array(1024**2);
if(process.argv[2])terrain.set(readFileSync(process.argv[2]));
levelAirfield(terrain);
const at=(x,z)=>terrain[((Math.floor(z)&1023)<<10)+(Math.floor(x)&1023)];
const idle=new Set(),power=new Set(['ShiftLeft']),takeoff=new Set(['ShiftLeft','KeyW']);
const game=(id,profile,emit)=>{
  const p=new Flight(emit,()=>.32);p.heightAt=at;p.setProfile(profile);p.selectInterceptor(id);p.start('intercept');return p;
};
function fly(p,seconds,keys=idle,hz=60){
  for(let i=0;i<Math.round(seconds*hz)&&p.mode==='live';i++)p.step(1/hz,keys,view);
}
for(const id of ['mig25','f15c'])for(const profile of ['arcade','classic']){
  const events=[];const p=game(id,profile,(key,data)=>events.push([key,data])),r=p.raid,b=r.bomber;
  assert.equal(p.speed,0);assert.equal(p.airframe.name,id==='mig25'?'МиГ-25':'F-15C');
  assert.equal(p.rockets,id==='mig25'?4:6);assert.equal(p.bots.filter(j=>j.role==='escort').length,2);
  assert.equal(p.missile(view),false);assert.equal(p.startRoll(),false);assert.equal(p.toggleClimb(),false);
  assert.ok(!localContact(p,b)&&b.decoys===2);
  const z=p.z;fly(p,1.5);assert.equal(p.z,z);assert.equal(r.bomber.z,p.exit.z-p.exit.remaining);
  p.pause();const clock=p.time,remaining=p.exit.remaining;fly(p,2);assert.equal(p.time,clock);assert.equal(p.exit.remaining,remaining);p.resume();
  for(let i=0;i<6000&&r.onGround;i++)p.step(1/60,takeoff,view);
  assert.equal(r.onGround,false);assert.equal(r.stage,1);assert.ok(p.z<FIELD.z+FIELD.length);
  if(!r.director)assert.ok(p.toggleClimb());
  for(let i=0;i<60000&&!r.qualified&&p.mode==='live';i++)p.step(1/60,power,view);
  assert.equal(r.qualified,true);assert.ok(sortieAltitude(p)>=25000);
  assert.ok(Math.abs(p.time-r.elapsed)<.00001,'world and game clocks must match');
  assert.ok(Number.isFinite(p.speed)&&Number.isFinite(p.gLoad));
  assert.ok(r.elapsed>300&&r.elapsed<550,'25 km climb should take several real minutes');
  console.log(id,profile,'25 km at',r.elapsed.toFixed(1),'real seconds');
  assert.ok(r.transmission>=4);assert.ok(!localContact(p,b));
  // A normal approach from the runway using the available flight controls.
  let passedFlares=0;
  for(let i=0;i<60000&&p.mode==='live';i++){
    const keys=new Set();
    if(p.threats.some(t=>!t.free&&t.ttl<2)&&p.flares)p.deployFlares();
    const aim=relativeTo(b,p);
    if(aim.range<650){
      if(profile==='arcade'){p.pointerAim={yaw:aim.bearing,pitch:aim.elev,edge:0};}
      else{
        const relativeYaw=Math.atan2(Math.sin(aim.bearing-p.yaw),Math.cos(aim.bearing-p.yaw));
        if(Math.abs(relativeYaw)>.025)keys.add(relativeYaw>0?'KeyD':'KeyA');
        if(Math.abs(aim.elev-p.pitch)>.02)keys.add(aim.elev>p.pitch?'KeyW':'KeyS');
      }
      if(p.lockId===b.id&&p.lock===LOCK_SECONDS){p.missile(view);}
      if(p.speed>505&&aim.range<450)keys.add('KeyX');
    }
    p.step(1/60,keys,view);
    passedFlares=Math.max(passedFlares,2-b.decoys);
  }
  assert.ok(events.some(e=>e[0]==='awacs'&&e[1].includes('Су-30СМ')));
  assert.equal(p.mode,'won',id+' '+profile+' '+p.mode+' '+p.deathCause+' '+p.launches+' launches '+passedFlares+' flares');
  assert.ok(passedFlares>=1&&p.launches>=2&&p.missileHits>=1);
  console.log(id,profile,'intercepted at',r.elapsed.toFixed(1),'s;',passedFlares,'decoys;',r.transmission,'AWACS calls');
  p.startTraining();assert.equal(p.airframe,null);assert.equal(p.raid,null);
  p.start('dogfight');assert.equal(p.airframe,null);assert.equal(p.rockets,2);
}
const parked=game('mig25','arcade',()=>{});fly(parked,1000);
assert.equal(parked.deathCause,'escape');assert.equal(parked.raid.qualified,false);
const overrun=game('f15c','arcade',()=>{});fly(overrun,90,power);
assert.equal(overrun.deathCause,'runway');
console.log('Runway overrun, missed border, training and dogfight transitions passed.');
