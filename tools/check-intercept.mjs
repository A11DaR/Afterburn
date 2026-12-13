import {land} from './sortie-pilot.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Flight,viewFor,relativeTo} from '../dist/flight.js';
import {FIELD,BORDER_SECONDS,levelAirfield,sortieAltitude,sortieClimbRate,localContact,availableTarget} from '../dist/intercept.js';

import {KNOT,densityRatio} from '../dist/interceptor-physics.js';

const view=viewFor(896,430),terrain=new Uint8Array(1024**2);
if(process.argv[2])terrain.set(readFileSync(process.argv[2]));
levelAirfield(terrain);
const at=(x,z)=>terrain[((Math.floor(z)&1023)<<10)+(Math.floor(x)&1023)];
const idle=new Set(),power=new Set(['ShiftLeft']),takeoff=new Set(['ShiftLeft','KeyW']);
const game=(id,profile,emit)=>{
  const p=new Flight(emit,()=>.73);p.heightAt=at;p.setProfile(profile);p.selectInterceptor(id);p.start('intercept');return p;
};
function fly(p,seconds,keys=idle,hz=60){
  for(let i=0;i<Math.round(seconds*hz)&&p.mode==='live';i++)p.step(1/hz,keys,view);
}
const step=1/60;
function liftOff(p){
  const start=p.time;
  while(p.raid.onGround&&p.mode==='live'&&p.time-start<55)p.step(step,takeoff,view);
  assert.ok(!p.raid.onGround&&p.mode==='live'&&p.time-start>20);
  assert.ok(p.z<FIELD.z+FIELD.length);
}
assert.ok(densityRatio(25000)<densityRatio(10000)&&densityRatio(10000)<densityRatio(0));
function engage(p,profile){
  const b=p.raid.bomber;let passedFlares=0,contactAt=null,windowAt=null,firstLaunch=null;
  for(let i=0;i<175*60&&p.mode==='live'&&!p.recovery;i++){
    const keys=new Set();
    if(p.threats.some(t=>!t.free&&t.ttl<2)&&p.flares)p.deployFlares();
    const aim=relativeTo(b,p);
    if(contactAt===null&&localContact(p,b))contactAt=p.time;
    if(windowAt===null&&availableTarget(p,b))windowAt=p.time;
    if(b.z<=p.z||aim.range<p.airframe.radar){
      if(profile==='arcade'){p.pointerAim={yaw:aim.bearing,pitch:aim.elev,edge:0};}
      else{
        const relativeYaw=Math.atan2(Math.sin(aim.bearing-p.yaw),Math.cos(aim.bearing-p.yaw));
        if(Math.abs(relativeYaw)>.025)keys.add(relativeYaw>0?'KeyD':'KeyA');
        if(Math.abs(aim.elev-p.pitch)>.02)keys.add(aim.elev>p.pitch?'KeyW':'KeyS');
      }
      if(p.lockId===b.id&&p.lock===p.lockSeconds&&p.missile(view))firstLaunch??=aim.range;
      if(p.speed>730&&aim.range<600)keys.add('KeyX');
    }
    p.step(1/60,keys,view);
    passedFlares=Math.max(passedFlares,2-b.decoys);
  }
  assert.ok(contactAt!==null&&windowAt-contactAt>5,'contacts must appear before the firing window');
  assert.ok(firstLaunch>1250,'the first launch should be possible before close range');
  return passedFlares;
}
const times={};
for(const id of ['mig25','f15c'])for(const profile of ['arcade','classic']){
  const events=[];const p=game(id,profile,(key,data)=>events.push([key,data])),r=p.raid,b=r.bomber;
  assert.equal(p.speed,0);assert.equal(p.airframe.name,id==='mig25'?'МиГ-25':'F-15C');
  assert.equal(p.rockets,id==='mig25'?4:6);assert.equal(p.bots.filter(j=>j.role==='escort').length,2);
  assert.equal(p.missile(view),false);assert.equal(p.startRoll(),false);assert.equal(p.toggleClimb(),false);
  assert.ok(!localContact(p,b)&&b.decoys===2);
  const z=p.z;fly(p,1.5);assert.equal(p.z,z);assert.equal(r.bomber.z,p.exit.z-p.exit.remaining);
  p.pause();const clock=p.time,remaining=p.exit.remaining;fly(p,2);assert.equal(p.time,clock);assert.equal(p.exit.remaining,remaining);p.resume();
  const start=p.time;liftOff(p);assert.equal(r.stage,1);
  if(!r.director)assert.ok(p.toggleClimb());
  const marks=[];
  while(!r.qualified&&p.mode==='live'&&p.time-start<650){
    const previous=sortieAltitude(p);
    p.step(step,power,view);
    const altitude=sortieAltitude(p),vertical=sortieClimbRate(p);
    assert.ok(Math.abs((altitude-previous)/step-vertical)<1e-5,'altimeter and variometer must agree');
    assert.ok(Math.abs(vertical)<=p.speed*KNOT+1e-6,'vertical speed exceeds true airspeed');
    if(altitude>=(marks.length+1)*5000)marks.push(p.time-start);
  }
  assert.ok(r.qualified&&sortieAltitude(p)>=25000);assert.equal(marks.length,5);
  assert.ok(marks[4]>360&&marks[4]<600);
  assert.ok(marks[4]-marks[3]>(marks[1]-marks[0])*1.8,'last 5 km must take longer');
  assert.ok(p.exit.remaining/b.speed>240&&b.z>p.z);
  times[id]=marks[4];
  assert.ok(r.transmission>=4);assert.ok(!localContact(p,b));
  assert.equal(r.routeIndex,3);
  assert.ok(events.some(([key,msg])=>key==='awacs'&&msg.includes('меняет курс')));
  const passedFlares=engage(p,profile);
  assert.ok(events.some(e=>e[0]==='awacs'&&e[1].includes('Группа на радаре')));
  assert.ok(events.some(e=>e[0]==='awacs'&&e[1].includes('Цель в зоне пуска')));
  const missionTime=p.time;land(p,view);
  assert.equal(p.mode,'won',id+' '+profile+' '+p.mode+' '+p.deathCause+' '+p.launches+' launches '+passedFlares+' flares');
  assert.ok(passedFlares>=1&&p.launches>=(id==='mig25'?2:1)&&p.missileHits>=1);
  assert.ok(missionTime-start>=marks[4]+25&&missionTime<BORDER_SECONDS);
  console.log(id,profile,'25 km at',marks[4].toFixed(1),'s, completed at',(p.time-start).toFixed(1),'s');
  p.startTraining();assert.equal(p.airframe,null);assert.equal(p.raid,null);
  p.start('dogfight');assert.equal(p.airframe,null);assert.equal(p.rockets,2);
}
assert.ok(times.f15c>times.mig25+20);
for(const id of ['mig25','f15c']){
  const p=game(id,'arcade',()=>{});liftOff(p);
  while(sortieAltitude(p)<10000&&p.mode==='live')p.step(step,idle,view);
  const height=sortieAltitude(p),speed=p.speed;
  assert.ok(p.cutThrust());
  fly(p,100);
  assert.ok(p.mode==='live'&&sortieAltitude(p)<height-700&&p.speed<speed-150&&sortieClimbRate(p)<0);
  assert.equal(p.raid.qualified,false);

  const pull=game(id,'arcade',()=>{});liftOff(pull);
  while(sortieAltitude(pull)<800&&pull.mode==='live')pull.step(step,idle,view);
  const initial=pull.speed;let minimum=initial,descended=false;
  for(let i=0;i<30*60&&pull.mode==='live';i++){
    pull.step(step,takeoff,view);
    minimum=Math.min(minimum,pull.speed);
    descended||=sortieClimbRate(pull)<-5;
  }
  assert.ok(initial-minimum>75&&descended&&!pull.raid.qualified,'full-stick climb must run out of energy or turn back down');
}
for(const id of ['mig25','f15c','f22','su57'])for(const profile of ['arcade','classic']){
  const p=new Flight(()=>{},()=>.32);p.heightAt=at;p.setProfile(profile);p.selectInterceptor(id);
  assert.ok(p.selectInterceptStart('air'));p.start('intercept');
  const r=p.raid;
  assert.ok(!r.onGround&&r.airborneAt<0);
  assert.ok(Math.abs(sortieAltitude(p)-21000)<1e-6);
  assert.equal(p.exit.remaining/r.bomber.speed,300);
  if(!r.director)assert.ok(p.toggleClimb());
  while(!r.qualified&&p.mode==='live'&&p.time<150)p.step(step,power,view);
  assert.ok(r.qualified&&r.routeIndex===3);
  assert.ok(engage(p,profile)>=1);
  assert.ok(p.time<220);land(p,view);assert.equal(p.mode,'won');
  console.log(id,profile,'airborne start completed at',p.time.toFixed(1),'s');
}
for(const id of ['mig25','f15c'])for(const profile of ['arcade','classic']){
  const p=new Flight(()=>{},()=>.32);p.heightAt=at;p.setProfile(profile);p.selectInterceptor(id);
  p.selectInterceptStart('air');p.start('intercept');
  const initialPitch=p.pitch,initialHeight=sortieAltitude(p);
  fly(p,.16,new Set(['KeyW']));
  assert.ok(p.pitch>initialPitch&&p.pitch-initialPitch<(profile==='arcade'?.055:.12));
  assert.equal(p.raid.director,false);
  fly(p,8);
  assert.ok(p.levelAltitude!==null&&Math.abs(sortieClimbRate(p))<2);
  const settledHeight=sortieAltitude(p);
  assert.ok(Math.abs(settledHeight-initialHeight)<115);
  fly(p,20);
  assert.equal(p.mode,'live');
  assert.ok(Math.abs(sortieAltitude(p)-settledHeight)<3);
}
console.log('Soft pitch taps and hands-off altitude hold at 21 km passed on both interceptors.');
const measuring=game('mig25','arcade',()=>{});liftOff(measuring);
let releaseAt=null;
const track=measuring.raid.bomber;
while(measuring.mode==='live'&&measuring.z<track.z&&measuring.time<600){
  measuring.step(step,measuring.raid.qualified?idle:power,view);
  if(releaseAt===null&&availableTarget(measuring,track))releaseAt=measuring.time;
  if(measuring.threats.some(t=>!t.free))measuring.deployFlares();
}
assert.ok(releaseAt!==null&&measuring.time-releaseAt>=17,'unbraked approach should give at least 17 seconds');
const parked=game('mig25','arcade',()=>{});fly(parked,BORDER_SECONDS-2);
assert.equal(parked.mode,'live');fly(parked,4);
assert.equal(parked.deathCause,'escape');assert.equal(parked.raid.qualified,false);
const overrun=game('f15c','arcade',()=>{});fly(overrun,62,power);
assert.equal(overrun.deathCause,'runway');
console.log('Runway overrun, missed border, training and dogfight transitions passed.');
