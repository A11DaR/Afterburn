import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
const v=viewFor(800,450),idle=new Set();
function flight(id){
  const g=new Flight(()=>{},()=>.5);
  g.selectDuelAircraft(id);g.selectRival('su30');g.start('dogfight');
  return g;
}
function hit(g,side,n){
  g.receiveHit({x:g.x+side*5*Math.cos(g.yaw),z:g.z-side*5*Math.sin(g.yaw)},n,'airGun');
}
for(const side of [-1,1]){
  const g=flight('su57');
  hit(g,side,30);assert.equal(g.systems.bus,1);
  hit(g,side,31);assert.equal(g.systems.bus,2);
  assert.deepEqual(g.systems.engines,side<0?[0,100]:[100,0]);
  assert.ok(g.enginePowered&&g.systems.fin&&g.powerFactor<1);
  assert.ok(g.emergencyReturn());assert.ok(g.toggleApproach());
  if(side<0){g.toggleGear();g.toggleGear();}
  for(let i=0;i<120*280&&g.mode==='live';i++)g.step(1/120,idle,v);
  console.log(side,g.mode,g.deathCause,g.systems.fuel,g.recovery.touchdown?.gearUp);
  assert.equal(g.mode,'won');assert.equal(g.recovery.touchdown.gearUp,side<0);
  assert.ok(g.systems.fuel<100);
}
const g=flight('f16');hit(g,1,45);assert.ok(g.singleMotor&&g.enginePowered);
g.advanceEngine(500);assert.equal(g.systems.fuel,0);assert.ok(!g.enginePowered);
g.start('dogfight');assert.equal(g.systems.fuel,100);
