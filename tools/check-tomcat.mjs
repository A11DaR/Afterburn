import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {DYNAMICS} from '../dist/airframe-dynamics.js';
import {RECON_AIRFRAMES} from '../dist/recon.js';
import {advanceWingSweep,cycleWingSweep,scheduledSweep,sweepDegrees} from '../dist/patrol-airframes.js';
import {wingtip,planform} from '../dist/intercept-art.js';
import {sortieAltitude} from '../dist/interceptor-physics.js';

const dt=1/120,v=viewFor(960,540);
function aircraft(id='f14',altitude=3000){
  const p=new Flight(()=>{},()=>.5);
  p.selectReconAircraft(id);p.setReconSettings({altitude});p.start('night');
  return p;
}
function fly(p,seconds,...keys){
  const input=new Set(keys);
  for(let i=0;i<Math.round(seconds/dt);i++){
    p.step(dt,input,v);
    assert.equal(p.mode,'live',p.modelId);
    assert.ok([p.speed,p.gLoad,p.aoa,p.bank,p.pitch,p.flapAngle,p.slatAngle,p.wingSweep].every(Number.isFinite));
  }
  return p;
}
function width(s){
  const xy=planform('f14',s);
  for(const [x,z] of xy)assert.ok(xy.some(([u,w])=>u===-x&&w===z));
  return Math.max(...xy.map(([x])=>x))*2;
}
let last=Infinity;
for(let i=0;i<=48;i++){
  const wingSweep=i/48,span=width(wingSweep);
  const [x,,z]=wingtip('f14',{wingSweep});
  assert.equal(sweepDegrees(wingSweep),20+i);
  assert.ok(span<last,'wing must not reverse or disappear');
  assert.ok(Math.abs(Math.hypot(x-.452,z-.066)-Math.hypot(1.602-.452,-.304-.066))<1e-6);
  last=span;
}
assert.ok(Math.abs(width(1)/width(0)-11.58/19.51)<.01);

const p=aircraft();
const low=scheduledSweep(p),high=scheduledSweep(aircraft('f14',10000));
assert.ok(high>low);
assert.ok(cycleWingSweep(p));assert.equal(p.sweepMode,45);
fly(p,6);assert.equal(sweepDegrees(p.wingSweep),45);
assert.ok(cycleWingSweep(p));assert.equal(p.sweepMode,68);
fly(p,6);assert.equal(sweepDegrees(p.wingSweep),68);
p.gearDown=true;p.speed=226;
assert.equal(cycleWingSweep(p),false);
let previous=p.wingSweep;
for(let i=0;i<1200;i++){
  advanceWingSweep(p,dt);
  assert.ok(previous>=p.wingSweep&&previous-p.wingSweep<=.17*dt+1e-8);
  previous=p.wingSweep;
}
assert.equal(p.sweepMode,0);assert.equal(sweepDegrees(p.wingSweep),20);
const fast=fly(aircraft(),15,'ShiftLeft');
assert.equal(sweepDegrees(fast.wingSweep),68);
assert.ok(cycleWingSweep(fast));fly(fast,.75,'ShiftLeft');
assert.equal(sweepDegrees(fast.wingSweep),68,'a slower manual setting cannot defeat the Mach limit');
const slow=aircraft();Object.assign(slow,{speed:225,gearDown:true,gearPose:1,wingSweep:0});
fly(slow,.7);
assert.ok(slow.slatAngle>6&&slow.flapAngle>12);
const open=aircraft(),closed=aircraft();
for(const q of [open,closed])Object.assign(q,{aoa:9,speed:370});
Object.assign(open,{wingSweep:0});Object.assign(closed,{sweepMode:68,wingSweep:1});
fly(open,dt);fly(closed,dt);
assert.ok(open.gLoad>closed.gLoad*1.25,'sweep must change lift, not just the drawing');

const bank={},speed={};
assert.deepEqual(Object.keys(DYNAMICS).sort(),Object.keys(RECON_AIRFRAMES).sort());
for(const id of Object.keys(DYNAMICS)){
  const level=fly(aircraft(id),10);
  assert.ok(Math.abs(sortieAltitude(level)-3000)<5,id);
  const turn=fly(aircraft(id),.5,'KeyD');
  bank[id]=turn.bank;
  const run=fly(aircraft(id),16,'ShiftLeft');
  speed[id]=run.speed;
  if(id!=='f14')assert.ok(!cycleWingSweep(run)&&!run.wingSweep);
  if(id==='bomber')assert.ok(run.mach<1&&run.burner===0);
}
assert.ok(bank.f16>bank.f14&&bank.f14>bank.bomber&&bank.f15c>bank.mig25&&bank.su25>bank.a10);
assert.ok(speed.su25>speed.a10&&speed.f22>speed.f35&&speed.f14>speed.f18);
console.log('Verified 49 planforms, wing interlocks, lift, actuators and',Object.keys(bank).length,'flight profiles.');
