import assert from 'node:assert/strict';
import {Flight,viewFor,angleDiff} from '../dist/flight.js';
import {ARCADE_GRAVITY} from '../dist/pilot-load.js';
import {steerBot} from '../dist/bot-flight.js';
import {RIVALS} from '../dist/duel-airframes.js';
import {attackScore} from '../dist/opponents.js';

const v=viewFor(896,430),dt=1/120,idle=new Set();
function duel(model='f16',trial=0,kind){
  let seed=23681+997*trial;
  const g=new Flight(()=>{},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  g.selectDuelAircraft(['f18','su57','f16'][trial]);
  if(model in RIVALS)g.selectRival(model);
  g.start('dogfight',kind);
  if(model==='su35'){g.wave=2;g.spawnWave();}
  g.fireWait=g.nextAirBurst=Infinity;
  assert.equal(g.bots[0].model,model);
  return g;
}

// Reconstruct the acceleration from position angles to catch a turn-rate
// shortcut even if the displayed G happens to be clamped correctly.
function measuredStep(g,keys,jet){
  const {heading,pitch,speed}=jet;
  g.step(dt,keys,v);
  const scale=speed*9/ARCADE_GRAVITY/dt,horizontal=Math.cos(pitch);
  const lateral=scale*horizontal*angleDiff(jet.heading,heading);
  const vertical=horizontal+scale*(jet.pitch-pitch);
  const load=Math.hypot(lateral,vertical);
  assert.ok(Math.abs(load-jet.gLoad)<1e-6&&load<=9.401,[g.time,g.mode,g.deathCause,jet.model,g.modelId,jet.alt,jet.hp,load,jet.gLoad].join(' '));
  return load;
}
const right=new Set(['KeyD']),boost=new Set(['KeyD','ShiftLeft']);
let peak=0,total=0,frames=0,unloaded=0,out=0;
for(const id of ['su27','f16','f22','su57','su30','su35']){
  for(let t=0;t<3;t++){
    const g=duel(id,t),b=g.bots[0];
    // Leave enough altitude for the scripted player to complete the full circle test.
    g.alt+=2400;b.alt+=2400;b.cruiseAlt+=2400;
    let sum=0;
    for(let i=0;i<45*120;i++){
      peak=Math.max(peak,measuredStep(g,g.speed<475?boost:right,b));
      assert.ok(b.speed*9>400&&b.speed*9<=900);
      sum+=b.speed*9;frames++;
      if(b.recovering)unloaded++;
      if(b.blackout>0)out++;
    }
    assert.ok(sum/(45*120)>500);
    total+=sum;
  }
}
assert.ok(peak>8.5&&unloaded>0&&out>0&&out/frames<.1);

// With the same bank a faster jet sweeps a wider arc. A slow jet
// needs time and distance to accelerate out of the low-lift regime.
function pull(speed){
  const b={speed,alt:100,bank:1.3,pitch:0,range:150};
  steerBot(b,RIVALS.f16,2,100,72,1.3,dt);
  return b;
}
const fast=pull(82),cruise=pull(57),slow=pull(31);
assert.ok(fast.lastTurn<cruise.lastTurn&&slow.lastTurn<cruise.lastTurn);
assert.ok(slow.speed>31&&slow.speed<32);
for(let i=0;i<360;i++)steerBot(slow,RIVALS.f16,0,100,72,1.3,dt);
assert.ok(slow.speed>60);

// Force a long uninterrupted pull with no room to recover. Only
// simulation time counts. The pilot must reacquire after waking.
for(const hz of [60,120]){
  const g=duel(),b=g.bots[0],step=1/hz;
  Object.assign(b,{alt:300,range:55,speed:72,pitch:0,bank:1.32,aimTime:.8});
  b.duel.sample={t:0};b.duel.next=10;
  let t=0;
  while(!b.blackout&&t<6){
    steerBot(b,b.pilot,2,b.alt,72,b.pilot.turn,step);
    t+=step;
  }
  assert.ok(t>2&&t<5&&b.blackout>2&&b.visionShade>.6);
  assert.equal(b.aimTime,0);assert.equal(b.duel.sample,null);
  const clock=b.blackout,course=b.heading;
  g.pause();g.step(1,idle,v);assert.equal(b.blackout,clock);g.resume();
  b.reactAt=.01;b.claimed=true;
  for(let i=0;i<2*hz;i++){
    g.step(step,idle,v);
    assert.equal(attackScore(g,b),-Infinity);
    assert.ok(Math.abs(angleDiff(b.heading,course))<1e-9);
    assert.equal(b.reactAt,null);assert.equal(b.duel.sample,null);
  }
  b.claimed=false;
  for(let i=0;i<hz;i++)g.step(step,idle,v);
  assert.ok(!b.blackout&&b.duel.sample.t>2&&b.strain<.5);
  g.start('dogfight');assert.ok(!g.bots[0].blackout&&!g.bots[0].strain);
}
{
  const g=duel(),b=g.bots[0];
  g.heightAt=()=>0;
  Object.assign(b,{alt:.1,pitch:-.48,blackout:1});
  g.step(dt,idle,v);
  assert.ok(!g.bots.includes(b)&&b.hp===0);
}
for(const kind of ['pair','squad']){
  const g=duel('su27',0,kind);
  for(let i=0;i<360;i++){
    measuredStep(g,idle,g.bots[1]);
    for(const a of g.op.allies)assert.ok(a.speed>40&&a.gLoad<=9.401);
  }
}
console.log('18 sustained turns, average '+(total/frames).toFixed(1)+' kt, peak '+peak.toFixed(1)+' G. Recovery, blackout, terrain and teams passed.');
